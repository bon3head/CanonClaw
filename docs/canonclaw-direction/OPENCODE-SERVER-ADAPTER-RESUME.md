# OpenCodeServerAdapter (v2) — Build Resume Primer — READ FIRST

> Session checkpoint at **90% limit, 2026-06-21**. Branch `feature/tier5-agent-integration`, **NOT pushed**.
> Supersedes `SP3-RESUME-STATE.md` for THIS sub-build only (the v2 adapter). The spec is approved & committed.

## ⏯ TL;DR — exactly where we are
TDD-building **`OpenCodeServerAdapter`** (server-backed executor: `opencode serve` + SDK, behind the existing
`ExecutorAdapter` port; the CLI `OpenCodeAdapter` stays the fallback). **Unit core is 11/11 GREEN and COMMITTED**
(`2be494f`). The scoped suite is **153 pass / 0 fail** (140 baseline + new guard/adapter cases). tdd-guard strict
`{"guardEnabled":true}` throughout. Spec approved with two locked choices (smoke = gated `.skipIf`; plugins =
flat `string[]`).

## ✅ Verification gate (run first on resume)
```bash
git log --oneline -5                       # HEAD = 2be494f
cat .claude/tdd-guard/data/config.json     # {"guardEnabled":true}
bun test tests/ash/inference tests/ash/executor tests/ash/orchestration tests/ash/factsheet 2>&1 | tail -4
# Expect: 153 pass / 0 fail. Do NOT run bare `bun test` (crawls gitignored oss-harness clones).
```

## Commits THIS session (all TDD/strict, not pushed)
- `db473cf` — design spec `docs/superpowers/specs/2026-06-21-opencode-server-adapter-design.md`.
- `5876183` — **fix:** `freeOnlyGuard` now recognizes the OpenRouter free-router ids
  (`openrouter/openrouter/free` + `openrouter/free`) as free; paid Auto Router (`openrouter/auto`) stays rejected;
  fail-closed preserved (exact whole-id allow-set). + regression test. *This also closed a latent bug on the
  `LiteLLMAdapter` path.* Root-caused via Perplexity research + an independent reviewer subagent.
- `2be494f` — **WIP:** adapter unit core. Files: `opencodeClient.ts` (port types), `writeOpencodeConfig.ts`
  (`writeServerConfig`, plugin-tolerant), `openCodeServerAdapter.ts` (the class), `openCodeServerAdapter.test.ts`
  (11 cases). **Working tree is CLEAN** — nothing uncommitted from this build.

## Key findings to carry forward
- **Two SDK flavors exist** (context7-confirmed): `@opencode-ai/sdk` (`createOpencodeClient` + `session.prompt`,
  ships with `opencode serve`) vs anomalyco `opencode-sdk-js` (`new Opencode()` + `session.chat`,
  `modelID/providerID` split). → adapter binds a **narrow injected `OpencodeClientLike` port**; the real SDK is
  bound only in `defaultServerManager` + exercised by the gated smoke test. ALL SDK-flavor risk is quarantined there.
- **OpenRouter routers** (Perplexity-confirmed): **Free Models Router** = `openrouter/free` (zero-cost; via LiteLLM
  the double-prefix `openrouter/openrouter/free` per PROVIDER-MODELS-REFERENCE §B). **Auto Router** = `openrouter/auto`
  (paid-capable → must stay rejected). `:free` is the per-model *variant* suffix.
- **Reviewer findings (banked):** (1) fallback now runs on a **FRESH session** (never re-prompt an errored session) —
  DONE in `2be494f`. (2) the injected client's `prompt` must honor `AbortSignal` for the timeout to truly interrupt
  the in-flight request server-side — **the smoke test must verify this against real `opencode serve`.**

## Adapter shape as built (so the next session doesn't re-derive)
- `class OpenCodeServerAdapter implements ExecutorAdapter` — `name="opencode-server"`;
  `constructor(serverManager: ServerManager, opts?: {plugins?: string[]; timeoutMs?: number;
  writeConfig?: WriteServerConfigFn; fallbackModel?: string})`. Defaults: `plugins=[]`, `timeoutMs=180_000`,
  `writeConfig=writeServerConfig`, `fallbackModel="openrouter/openrouter/free"` (exported `FALLBACK_MODEL`).
- `run()`: `assertFreeOnly([model])` → `writeConfig(dir,base,model,plugins)` → `ensureServer()` →
  `attemptOnce(client, prompt, model)`; on `provider-error` (and model≠fallback) → `assertFreeOnly([fallback])` →
  `attemptOnce(client, prompt, fallback)` → `toResult`.
- `attemptOnce()`: **creates its own session** → `Promise.race([prompt({sessionId,parts,model,signal}), timeout])` →
  classify `{ok|timeout|structured|provider-error}` → on ok `session.diff` + `renderUnifiedDiff` →
  `finally { clearTimeout; session.delete().catch() }`. Timeout → `session.abort` then `{kind:"timeout"}`.
- 11 passing cases: happy, timeout→abort, provider-error→fallback, fallback-also-fails, structured (no fallback),
  fresh-session-on-fallback, config+prompt-args, paid-reject (before any server call), no-leak (delete on throw,
  throwing-delete swallowed), zero-plugins, diff-render.

## ▶ IMMEDIATE NEXT ACTIONS (in order) — resume here
1. **Unit case #9 — plugin-degrade (RED-first).** This was the very next step. Add to
   `tests/ash/executor/openCodeServerAdapter.test.ts`:
   ```ts
   test("plugin config failure degrades to zero plugins (run still succeeds)", async () => {
     const rec = newRec();
     const cfgPlugins: Array<string[] | undefined> = [];
     const adapter = new OpenCodeServerAdapter(makeManager(makeClient(rec), rec), {
       plugins: ["opencode-vibeguard"],
       writeConfig: (_d, _b, _m, p) => { cfgPlugins.push(p); if (p && p.length > 0) throw new Error("plugin install failed"); },
     });
     const r = await adapter.run(TASK, "http://localhost:4000/v1");
     expect(r.ok).toBe(true);
     expect(cfgPlugins).toEqual([["opencode-vibeguard"], []]); // tried plugins, then degraded to []
   });
   ```
   `bun run tdd-guard:report tests/ash/executor/openCodeServerAdapter.test.ts` → RED (run() currently calls
   `this.writeConfig(...)` directly → throws → run rejects). Then impl in `openCodeServerAdapter.ts`: replace the
   direct `this.writeConfig(...)` call in `run()` with a `tryWriteConfig` wrapper:
   ```ts
   private tryWriteConfig(dir: string, base: string, model: string): void {
     try { this.writeConfig(dir, base, model, this.plugins); }
     catch { try { this.writeConfig(dir, base, model, []); } catch { /* degrade to no config */ } }
   }
   ```
   → GREEN (12/12). Commit `feat(sp3-executor): plugin-degradable config (run never fails on plugin load)`.
2. **`openCodeServerManager.ts` + `openCodeServerManager.test.ts` (TDD).** `defaultServerManager` singleton:
   `ensureServer()` returns a cached healthy handle or boots `opencode serve` (env: `OPENCODE_DISABLE_AUTOUPDATE=true`,
   `OPENCODE_DISABLE_LSP_DOWNLOAD=true`, `OPENCODE_DISABLE_CLAUDE_CODE=true`), health-checks `GET /global/health`
   `{healthy:true}`, reuses across tasks; `dispose()` idempotent + wired to process exit signals. Unit-test with an
   **injected `bootFn` + `healthFn`** (no real process): boot-once-then-reuse, re-boot when health fails, idempotent
   dispose. Binds the real `@opencode-ai/sdk` to `OpencodeClientLike` (the one SDK-coupled shim).
3. **`openCodeServerAdapter.smoke.test.ts` (GATED).** `test.skipIf(!process.env.OPENCODE_SMOKE)(...)` — boots a real
   `opencode serve` via `defaultServerManager`, runs one trivial task against the LiteLLM proxy on a FREE model →
   `{ok:true}` + non-empty diff. **Must also assert the AbortSignal/timeout truly interrupts** (reviewer finding #2).
4. **`package.json`** add: `"test:smoke": "OPENCODE_SMOKE=1 bun test tests/ash/executor/openCodeServerAdapter.smoke.test.ts"`.
5. **FINAL REVIEW PASS** (the four-stage gate from the `/goal` below) before declaring complete.

## Constraints (unchanged, hard)
tdd-guard strict; red-first via `bun run tdd-guard:report <path>`; scoped suite only; `assertFreeOnly` at start of
`run()` + on fallback; free-models-only; secrets parsed at runtime from `/mnt/c/_DEVELOPMENT/.secret/` (never logged/
committed); `.facts` only via `facts:stage/promote/demote`; **no `git push` without explicit auth**; no `git add -A`;
no `--no-verify`; one task = one commit; **Co-Authored-By: Claude Opus 4.8**.

---

## The paired `/goal` and `/loop` to set on resume (operator's, verbatim)

### `/goal` (one-shot completion contract — set once)
```
/goal Complete the SP3 OpenCodeServerAdapter (v2) build to the FINAL REVIEW PASS bar — done only when a research-grounded, evidence-backed completion gate returns VERDICT: COMPLETE.

SCOPE (per docs/superpowers/specs/2026-06-21-opencode-server-adapter-design.md):
- src/ash-core/executor/opencodeClient.ts (port types)
- src/ash-core/executor/writeOpencodeConfig.ts (writeServerConfig, plugin-tolerant)
- src/ash-core/executor/openCodeServerManager.ts (defaultServerManager singleton: ensureServer/health/dispose)
- src/ash-core/executor/openCodeServerAdapter.ts (OpenCodeServerAdapter; CLI adapter stays fallback)
- tests/ash/executor/openCodeServerAdapter.test.ts + openCodeServerManager.test.ts (unit, injected mocks)
- tests/ash/executor/openCodeServerAdapter.smoke.test.ts (gated: test.skipIf(!process.env.OPENCODE_SMOKE))
- package.json "test:smoke": "OPENCODE_SMOKE=1 bun test tests/ash/executor/openCodeServerAdapter.smoke.test.ts"

HOW: strict red-first TDD (write failing test → bun run tdd-guard:report <path> shows RED → minimal impl → GREEN), one unit case at a time, tdd-guard guardEnabled:true the whole way. Scoped suite only: bun test tests/ash/inference tests/ash/executor tests/ash/orchestration tests/ash/factsheet.

HARD CONSTRAINTS: assertFreeOnly([model]) at the start of run() and on the fallback model — paid ids never reach the proxy/OpenCode. Never commit or log raw keys; secrets parsed at runtime from /mnt/c/_DEVELOPMENT/.secret/. Spawn opencode serve with OPENCODE_DISABLE_AUTOUPDATE=true, OPENCODE_DISABLE_LSP_DOWNLOAD=true, OPENCODE_DISABLE_CLAUDE_CODE=true. Fresh session per attempt; session.delete in finally (no leaks). .facts only via facts:stage/promote/demote. No git push without explicit auth. No git add -A. No --no-verify. One task = one commit. Co-Authored-By: Claude Opus 4.8.

DONE = the FINAL REVIEW PASS gate returns VERDICT: COMPLETE:
1. Stage 1 (Perplexity): every external contract (OpenCode server HTTP API paths, OpenRouter free-router slug, model ids) confirmed against a live source — no contradicted assumption.
2. Stage 2 (context7): every @opencode-ai/sdk + @ai-sdk/openai-compatible call matches current docs; correct SDK flavor bound.
3. Stage 3 (gentleman-book): list_chapters FIRST, then map each new file to a real named chapter principle (Ports&Adapters/DIP, SRP, TDD, fail-closed guards) — no violations.
4. Stage 4 (subagent code review): zero Critical/Important findings; every claim (tests green, free-only enforced, no session leaks, timeout/abort correct) backed by fresh line-ref evidence.
5. Full scoped suite GREEN with output shown.
Do not declare complete on tests alone — the four-stage gate must pass.
```

### `/loop` (15m record-only enforcer — re-fires every 15m, paired to the goal's 4-stage gate)
```
/loop 15m You are the FINAL-REVIEW-PASS enforcer for the SP3 OpenCodeServerAdapter build. AUDIT & RECORD ONLY — never implement code. Every fire, work in /home/justin/projects/CanonClaw:

1. STATE: git log --oneline -6; determine the active file/test from the spec (docs/superpowers/specs/2026-06-21-opencode-server-adapter-design.md) and which of the 10 unit cases + manager tests + smoke are done.

2. GATE CHECKS (table: Check | Expected | Actual | ✅/⚠️/🔴):
   A. bun test tests/ash/inference tests/ash/executor tests/ash/orchestration tests/ash/factsheet — GREEN, no regression off the 140 baseline.
   B. cat .claude/tdd-guard/data/config.json = {"guardEnabled":true}.
   C. git log: one-task-one-commit, feat()/fix()/docs() prefix, Co-Authored-By: Claude Opus 4.8, no --no-verify, no [skip-tdd] abuse.
   D. git diff --cached --name-only — nothing improper staged; no git add -A.
   E. .facts/.facts.staging touched only via facts:stage/promote/demote.

3. SECURITY (hard, fail loudly): git grep -nI for "sk-or-v1-", "AQ.Ab8RN6", "NUExHoPUWIyMszC_", any X-API-KEY literal, in tracked files (exclude docs/**) = CRITICAL: instruct removal + treat as compromised. No paid model id pinned anywhere (free-only). No KAME/Python edits.

4. ANTI-HALLUCINATION spot-check of the latest change, IN ORDER: (1) a failing test was recorded RED via tdd-guard:report BEFORE the impl; (2) it then passed scoped bun test; (3) the green diff was reviewed before commit; (4) fallback/repair bounded then escalates (no infinite retry). Any step missing → instruct rollback + redo red-first.

5. FINAL-REVIEW-PASS readiness (only when the build claims "complete"): confirm all four stages ran for the increment —
   Stage 1 (Perplexity): external contracts (OpenCode HTTP paths, OpenRouter free-router slug, model ids) live-confirmed.
   Stage 2 (context7): @opencode-ai/sdk + @ai-sdk/openai-compatible calls match current docs; right SDK flavor.
   Stage 3 (gentleman-book): list_chapters CALLED (not memory), each file mapped to a real chapter principle, no violation.
   Stage 4 (subagent review): zero Critical/Important findings; every claim has line-ref evidence.
   If any stage is unrun or returns a finding → VERDICT: NOT COMPLETE; emit corrective actions only.

6. DRIFT: does the latest commit map to a specific spec section / unit case? Flag orphan/scope-creep work. Is the fresh-session + timeout/abort + plugin-degrade design intact?

7. OUT OF SCOPE (never): implement code; git push; edit .facts directly; commit any key/token; skip red-first; edit KAME Python; pin a paid model; declare complete on tests-alone without the 4-stage gate.

8. OUTPUT:
═══ FINAL-REVIEW-PASS ENFORCEMENT — [timestamp] ═══
Active: [file/case]   Suite: [N/0]   tdd-guard: [strict|🔴]   Security: [clean|🔴]   Red-first: [ok|🔴]   Gate: [stages run x/4 | n/a-still-building]   Verdict: [COMPLETE|NOT COMPLETE|in-progress]   Action: [NONE|corrective]   Next: [what before next fire]
═══════════════════════════════════════════
```

### Wiring notes (operator)
- `/goal` is a **one-shot** completion contract (set once); `/loop` re-fires every 15m as the **record-only** auditor —
  keep them paired so the loop enforces the goal's four-stage gate, NOT a tests-only "done."
- **Stage 3 (gentleman-book):** the book's **semantic index is OFFLINE** (no `OPENAI_API_KEY` → `semantic_search`
  errors). Use **`list_chapters` first with `locale:"en"`** (fall back to `"es"` if sparse), then `read_chapter`/
  `search_book` (keyword) for citations. The loop is deliberately worded to FAIL the gate if chapters are cited from
  memory instead of from a real `list_chapters` call.
