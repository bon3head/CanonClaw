# OpenCodeServerAdapter (v2) — Design Spec

> **Status:** DRAFT for operator review (2026-06-21). Branch `feature/tier5-agent-integration`.
> **Supersedes nothing** — the CLI `OpenCodeAdapter` (`openCodeAdapter.ts`, commit `4504931`) stays as
> the fallback executor. This adds a server-backed sibling behind the same `ExecutorAdapter` port.
> Source substrate: `OPENCODE-INTEGRATION-REFERENCE.md` §2/§3/§8/§9 + the live e2e proof (`df85798`).

## 1. Goal

Replace the per-task cold-boot CLI driving (`opencode run …` once per task + git-snapshot diff hack)
with a **persistent `opencode serve` HTTP server** driven via the typed SDK, so that:

1. **No cold boot per task** — a singleton server manager boots once and is reused across tasks.
2. **Clean diff recovery** — `GET /session/:id/diff → FileDiff[]` replaces `git rev-parse + git diff`.
3. **Bounded, abortable runs** — every prompt carries a timeout/AbortSignal; a hung run is aborted, not orphaned.
4. **Deterministic edits (optional)** — `format:{type:"json_schema",schema}` can force the agent's output to parse.
5. **No leaks** — every session is `session.delete`d in a `finally`; the server is `dispose()`d on process exit.

It implements the existing `ExecutorAdapter` contract verbatim:
`run(task: ExecutorTask, proxyBaseUrl: string): Promise<ExecutorResult>` where
`ExecutorResult = { ok: boolean; diff: string; output: string }`. Nothing downstream
(`planExecuteLoop`, `runGatedTask`) changes — they consume the port, not the concrete adapter.

## 2. Architecture — why an INJECTED client port (the load-bearing decision)

Grounding (context7, 2026-06-21) confirmed **two SDK flavors** ship under the OpenCode name:

| Flavor | Shape | Where |
|---|---|---|
| `@opencode-ai/sdk` (bundled w/ `opencode serve`) | `createOpencodeClient({baseUrl})` → `client.session.create / prompt / abort / delete`, `GET /session/:id/diff` | operator-verified §3; pairs with `serve` |
| `opencode-sdk-js` (anomalyco, generated REST) | `new Opencode({baseURL})` → `client.session.chat(id,{modelID,providerID,parts})` | context7 `/anomalyco/opencode-sdk-js` |

The method names and the `model` vs `modelID/providerID` split **differ between flavors and drift between
versions** (same class of churn that bit us on model-ids). Binding the adapter directly to either SDK would
make the whole adapter un-unit-testable (needs a live server) and brittle to SDK upgrades.

**Decision:** the adapter depends on a **narrow injected port** — `OpencodeClientLike` + `ServerManager` —
capturing only the five calls we make. Unit tests inject a fake; one **live smoke test** binds the real
`@opencode-ai/sdk` to that port via a thin `defaultServerManager`. This is the §8 "injected SDK client"
mandate made concrete, and it isolates ALL SDK-flavor/version risk to a single ~30-line adapter shim that
the smoke test exercises against the real server.

## 3. Component map

| File | Responsibility |
|---|---|
| `src/ash-core/executor/opencodeClient.ts` (new) | Port types only: `OpencodeClientLike`, `ServerHandle`, `ServerManager`, `PromptArgs`, `PromptResult`, `FileDiff`. No runtime logic. |
| `src/ash-core/executor/openCodeServerManager.ts` (new) | `defaultServerManager`: singleton that boots/attaches `opencode serve`, health-checks `GET /global/health`, caches the handle, `dispose()` on exit. Binds the real `@opencode-ai/sdk` to `OpencodeClientLike`. **Not unit-tested with a live server** — covered by the smoke test; its pure singleton/health logic is unit-tested with an injected boot fn. |
| `src/ash-core/executor/openCodeServerAdapter.ts` (new) | `OpenCodeServerAdapter implements ExecutorAdapter`. Pure orchestration over the injected `ServerManager`/`OpencodeClientLike`. The whole point of unit coverage. |
| `src/ash-core/executor/writeOpencodeConfig.ts` (new) | `writeServerConfig(projectDir, proxyBaseUrl, model, plugins?, permissions?)` — writes `.opencode/opencode.jsonc` with the proxy provider + optional `plugin[]` + `permission`. Extracted/extended from `openCodeAdapter.ts::defaultWriteConfig`; plugin-tolerant (wrapped so a config-build failure degrades to zero plugins). |
| `tests/ash/executor/openCodeServerAdapter.test.ts` (new) | Unit suite, injected mock client/manager. Enumerated in §8. |
| `tests/ash/executor/openCodeServerManager.test.ts` (new) | Unit suite for the singleton/health/dispose logic with an injected boot fn (no real server). |
| `tests/ash/executor/openCodeServerAdapter.smoke.ts` (new, **not `.test.ts`**) | Live smoke — boots a real `opencode serve`, binds the real SDK, runs one trivial task against the proxy. Run manually (`bun run tests/ash/executor/openCodeServerAdapter.smoke.ts`); excluded from the suite so CI/`bun test` never needs a live server. |

## 4. Port interfaces (`opencodeClient.ts`)

```ts
export interface FileDiff { path: string; patch: string; }

export interface PromptArgs {
  sessionId: string;
  parts: Array<{ type: "text"; text: string }>;
  model: string;                 // free-only; provider/model form
  format?: { type: "json_schema"; schema: unknown };
  signal?: AbortSignal;
}
export interface PromptResult { text: string; structured?: unknown; errorName?: string }

export interface OpencodeClientLike {
  session: {
    create(): Promise<{ id: string }>;
    prompt(args: PromptArgs): Promise<PromptResult>;
    diff(sessionId: string): Promise<FileDiff[]>;   // GET /session/:id/diff
    abort(sessionId: string): Promise<void>;
    delete(sessionId: string): Promise<void>;
  };
}

export interface ServerHandle { baseUrl: string; client: OpencodeClientLike; }
export interface ServerManager {
  ensureServer(): Promise<ServerHandle>;   // boots once, reuses, health-checks on reuse
  dispose(): Promise<void>;
}
```

## 5. `run()` flow (the orchestration under test)

```
run(task, proxyBaseUrl):
  assertFreeOnly([task.modelName])                       // free-only gate, same as LiteLLMAdapter
  writeServerConfig(task.projectDir, proxyBaseUrl, task.modelName, this.plugins)  // try/catch → degrade
  handle  = await serverManager.ensureServer()           // singleton; no cold boot on reuse
  session = await handle.client.session.create()
  try:
    signal = AbortController with timeoutMs (default 180_000)
    parts  = [{type:"text", text: task.prompt}]
    res    = await client.session.prompt({sessionId, parts, model: task.modelName, format?, signal})
    if res.errorName === "StructuredOutputError": ok = false
    else if provider/model error (res.errorName set / throw): → FALLBACK (§6)
    else: ok = true
    diffs  = await client.session.diff(session.id)        // clean diff, NOT git-snapshot
    diff   = renderUnifiedDiff(diffs)                     // join FileDiff[].patch
    output = res.text + (res.structured ? JSON.stringify(res.structured) : "")
    return { ok, diff, output }
  on AbortError (timeout):
    await client.session.abort(session.id)
    return { ok:false, diff:"", output:"timeout after <ms>ms" }
  finally:
    await client.session.delete(session.id).catch(()=>{}) // never leak; swallow cleanup errors
```

## 6. Resiliency rules

- **Timeout/abort:** every prompt is wrapped in an `AbortController`; on timeout the adapter calls
  `session.abort` and returns `{ok:false}`. A hung free model never blocks the loop.
- **Provider error → single fallback:** if `session.prompt` rejects or returns a provider error, the adapter
  retries **once** with the fallback model `openrouter/openrouter/free` (the `free-any` router group; still
  `assertFreeOnly`-clean). A second failure returns `{ok:false}` with the error in `output`. No infinite retry —
  bounded repair is the loop's job, not the adapter's.
- **Plugin tolerance (degradable):** `writeServerConfig`'s plugin block is wrapped; if building it throws, the
  adapter logs and proceeds with **zero plugins**. The adapter MUST run with `plugins:[]`. A plugin is never a
  hard dependency. (Server-side plugin load failures are out of the unit boundary — covered conceptually by the
  "works with zero plugins" + "plugin config failure degrades" tests.)
- **Cleanup always:** `session.delete` in `finally`; `serverManager.dispose()` registered on `process` exit
  signals by the default manager (SIGINT/SIGTERM/`beforeExit`), idempotent.

## 7. Server lifecycle (`defaultServerManager`)

- `ensureServer()`: if a cached healthy handle exists (`GET /global/health` → `{healthy:true}`), return it;
  else boot `opencode serve` (capture `server.url`), bind the real SDK client, cache, return.
- Honors `OPENCODE_DISABLE_AUTOUPDATE` / `OPENCODE_DISABLE_LSP_DOWNLOAD` for clean headless boot; optional
  `OPENCODE_SERVER_PASSWORD` passthrough.
- `dispose()`: closes the server, clears the cache; idempotent; wired to process-exit signals.
- **Unit-tested** via an injected `bootFn` + `healthFn` (no real process): asserts boot-once-then-reuse,
  re-boot when health fails, idempotent dispose.

## 8. Unit test plan (TDD, `openCodeServerAdapter.test.ts`) — injected mock client/manager

1. **happy path:** create→prompt(ok)→diff→delete; returns `{ok:true, diff:<rendered>, output:<text>}`; asserts
   `session.delete` was called.
2. **prompt carries free model + parts + proxy config written:** asserts `writeServerConfig` got
   `(projectDir, proxyBaseUrl, modelName)` and `prompt` got the `task.prompt` as a text part + `task.modelName`.
3. **timeout → abort:** prompt hangs past `timeoutMs` (fake timer / immediate-abort signal) → adapter calls
   `session.abort`, returns `{ok:false}`, still calls `session.delete`.
4. **provider error → single fallback to `free-any`:** first `prompt` rejects; second `prompt` (model
   `openrouter/openrouter/free`) succeeds → `{ok:true}`; asserts exactly two prompt calls.
5. **fallback also fails → `{ok:false}`** with error text in `output`; `session.delete` still called.
6. **session.delete called even when prompt throws** (no-leak guarantee); a throwing `delete` is swallowed.
7. **paid model rejected before any server call:** `run` with `openai/gpt-4o` throws via `assertFreeOnly`;
   `ensureServer`/`session.create` never called.
8. **works with zero plugins** (`new OpenCodeServerAdapter(manager, {plugins:[]})`): full happy path, no throw.
9. **plugin config failure degrades:** inject a `writeServerConfig` that throws when given plugins → adapter
   catches, proceeds with zero plugins, run completes `{ok:true}`.
10. **diff rendering:** `FileDiff[]` of 2 files → `renderUnifiedDiff` concatenates both `.patch` bodies.

`openCodeServerManager.test.ts`: boot-once-reuse; re-boot on unhealthy; idempotent dispose (all via injected fns).

## 9. Free-only & Sacred Principle

- `assertFreeOnly([model])` runs before every server interaction (and on the fallback model). Paid ids never
  reach the server.
- The Fact-Sheet gate stays **EXTERNAL** — the adapter only produces a diff; `runGatedTask`/`planExecuteLoop`
  run the gate. No gate logic is exposed as an OpenCode tool the agent could call or fake.

## 10. Out of scope (this spec)

- Wiring curated plugins (`oh-my-opencode`, `vibeguard`) beyond accepting an optional `plugins:string[]`.
- A custom CanonClaw `facts_context` plugin (separate spec; gate stays external).
- `executorRegistry.ts` (OpenCode-preferred vs A0-legacy selection) — deferred, goose-pattern.
- Replacing the CLI adapter — it remains the proven fallback.

## 11. Verification bar

- `openCodeServerAdapter.test.ts` + `openCodeServerManager.test.ts` green (TDD red-first each), suite still
  140→(140+N)/0, output pristine, tdd-guard strict throughout.
- One **manual** live smoke: real `opencode serve` + real `@opencode-ai/sdk` → trivial task against the LiteLLM
  proxy on a FREE model → `{ok:true}` + non-empty diff. (Documented command; not in the CI suite.)
- Independent whole-branch review (AGENTIC_CONTRACT §5) before "verified".
