# KAME-Rotor ↔ Orchestrator Integration — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development (here: the A0
> free-implementer loop) to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax.

**Goal:** An orchestrator queries one Bun health/recommend service for free-first preset
recommendations, then dispatches free A0 implementer agents across multiple presets so all 20+ keys are
used via KAME — with hallucinated code blocked at the host gate.

**Architecture:** New TS libs on the `a0/impl` worktree reuse `scripts/check-api-keys.ts`
(`PROVIDERS`, `recommendModel`, `CODING_PRIORITY`, `freeModelsOf`, `getHeaders`) and the existing
dispatch/fleet core (`runDispatch`, `runFleet`, `buildDispatchBody`). Docs live on
`feature/tier5-agent-integration`; code on `a0/impl`.

**Tech Stack:** Bun 1.3.x, `bun:test`, TypeScript, `Bun.serve`. No new deps. No Python.

**Build location:** `/home/justin/agent-zero/agent-zero/usr/projects/canonclaw` (worktree, branch `a0/impl`).

**Per-task loop (anti-hallucination spine):** Claude writes the failing test → commit (red) → dispatch
the impl to a FREE A0 agent as a NEW single file → host gate (`docker exec agent-zero chown -R
1000:1000 …`; `bun test <scoped>`; dup-count == 1; `tsc --noEmit` on the file) → Claude reviews the
GREEN diff → commit. Bounded repair ≤ clamped(5). Never edit the test to pass. Never multi-function edit.

---

## File structure

- `scripts/lib/genProbe.ts` (new) — generation smoke + classifier + TTL cache (pure + injectable I/O)
- `scripts/lib/presets.ts` (new) — Preset model, live+generating filter, free-first ranking, fleet order
- `scripts/lib/healthReport.ts` (new) — compose the served JSON report
- `scripts/a0-health-server.ts` (new) — `Bun.serve` routes (thin glue)
- `scripts/a0-fleet-cli.ts` (new) — `a0:fleet` entrypoint (thin glue)
- `tests/scripts/genProbe.test.ts`, `presets.test.ts`, `healthReport.test.ts`, `a0-fleet-cli.test.ts` (new)
- `package.json` — add `a0:health` and `a0:fleet` scripts
- A0 config (gitignored): `usr/projects/canonclaw-{openr,cerebras,balance}/.a0proj/...`

---

## Phase 0 — Foundation & unknowns

- [x] Clone `kame-api-engine` → `~/projects/kame-api-engine` (reference only).
- [x] Write the design spec (`docs/superpowers/specs/2026-06-17-kame-orchestrator-integration-design.md`).
- [x] Write this impl plan.
- [ ] **Commit** spec + plan on `feature/tier5-agent-integration` (main checkout):
  `git add docs/superpowers/specs/2026-06-17-* docs/superpowers/plans/2026-06-17-* && git commit -m "docs(kame-orchestrator): design spec + impl plan"`
- [ ] **Fire the A0 doc-bot prompt** (resolve preset/model-switch mechanism — §A0-doc-bot below). Record answers in the checkpoint.
- [ ] **Checkpoint** findings to `docs/agent-docs/KAME_ORCHESTRATOR_CHECKPOINT.md` + a memory entry.
- [ ] **Create preset projects** (config, gitignored) once the doc-bot confirms the mechanism — each a
  `.a0proj` context pack + `_model_config` pinned to a FREE model. Verify each pool via `keys:check`.

**Verify Phase 0:** spec+plan committed and readable by the loop; doc-bot answers recorded; each preset's
`provider:model` resolves to ≥1 alive key in `bun run keys:check`.

---

## Phase 1 — `genProbe` (generation smoke + cache)

### Task 1.1: classifier + body builder

**Files:** Create `scripts/lib/genProbe.ts`; Test `tests/scripts/genProbe.test.ts`.

- [ ] **Step 1 — failing test (Claude writes, commit red):**
```ts
import { test, expect } from "bun:test";
import { buildGenBody, classifyGen } from "../../scripts/lib/genProbe";

test("buildGenBody asks for a single token on the given model", () => {
  const b = buildGenBody("openai/gpt-oss-120b:free");
  expect(b.model).toBe("openai/gpt-oss-120b:free");
  expect(b.max_tokens).toBe(1);
  expect(b.messages[0].role).toBe("user");
});

test("classifyGen maps HTTP status to a generation kind", () => {
  expect(classifyGen(200)).toBe("generated");
  expect(classifyGen(401)).toBe("auth");
  expect(classifyGen(403)).toBe("auth");
  expect(classifyGen(429)).toBe("ratelimited");
  expect(classifyGen(503)).toBe("server");
  expect(classifyGen(500)).toBe("server");
  expect(classifyGen(418)).toBe("dead");
});
```
- [ ] **Step 2 — run, verify red** (`bun test tests/scripts/genProbe.test.ts` → FAIL, module/fn missing).
- [ ] **Step 3 — dispatch to A0** (new file `scripts/lib/genProbe.ts`) with this contract:
```ts
export type GenKind = "generated" | "auth" | "ratelimited" | "server" | "dead";
export interface GenBody { model: string; messages: { role: string; content: string }[]; max_tokens: number; }
export function buildGenBody(model: string, maxTokens = 1): GenBody;   // single short user msg "ping"
export function classifyGen(status: number): GenKind;                  // 200→generated;401/403→auth;429→ratelimited;5xx→server;else dead
```
- [ ] **Step 4 — host gate** (chown + `bun test tests/scripts/genProbe.test.ts` GREEN + dup-count 1 + tsc).
- [ ] **Step 5 — Claude reviews diff → commit** `feat(kame-orchestrator): genProbe classifier + body`.

### Task 1.2: TTL cache freshness

**Files:** extend `genProbe.ts`; extend the test.

- [ ] **Step 1 — failing test:**
```ts
import { isFresh, type GenProbe } from "../../scripts/lib/genProbe";
test("isFresh respects the TTL window using an injected clock", () => {
  const p: GenProbe = { ok: true, kind: "generated", status: 200, at: 1_000 };
  expect(isFresh(p, 1_500, 1_000)).toBe(true);   // 500ms old, ttl 1000ms
  expect(isFresh(p, 2_500, 1_000)).toBe(false);  // 1500ms old
  expect(isFresh(undefined, 0, 1000)).toBe(false);
});
```
- [ ] **Step 2-5:** red → dispatch (`interface GenProbe { ok; kind: GenKind; status; at: number }`;
  `isFresh(p, now, ttlMs)`) → gate → review → commit `feat(kame-orchestrator): genProbe TTL freshness`.

### Task 1.3: live smoke runner (I/O, injectable fetch)

**Files:** extend `genProbe.ts`.

- [ ] **Step 1 — failing test** (inject a fake `fetch`):
```ts
import { probeGen } from "../../scripts/lib/genProbe";
test("probeGen posts the gen body and returns the classified result", async () => {
  let url = ""; let auth = "";
  const fakeFetch = async (u: string, init: any) => { url = u; auth = init.headers.Authorization; return { status: 200 } as any; };
  const r = await probeGen(
    { id: "openrouter", chatUrl: "https://openrouter.ai/api/v1/chat/completions" },
    "openrouter/free", "sk-or-v1-FAKE", fakeFetch as any,
  );
  expect(r.kind).toBe("generated");
  expect(url).toContain("/chat/completions");
  expect(auth).toBe("Bearer sk-or-v1-FAKE");
});
```
- [ ] **Step 2-5:** red → dispatch (`probeGen(spec, model, key, fetchFn=globalThis.fetch): Promise<GenProbe>`;
  reuse provider chat-completions URL; `AbortSignal.timeout(15000)`; never log the key) → gate → review →
  commit `feat(kame-orchestrator): genProbe live smoke (quota-safe, injectable fetch)`.

**Verify Phase 1:** `bun test tests/scripts/genProbe.test.ts` all green; no real network in unit tests.

---

## Phase 2 — `presets` (model strategy)

### Task 2.1: Preset model + live+generating filter

**Files:** Create `scripts/lib/presets.ts`; Test `tests/scripts/presets.test.ts`.

- [ ] **Step 1 — failing test:**
```ts
import { test, expect } from "bun:test";
import { isPresetLive, type Preset } from "../../scripts/lib/presets";
import type { GenProbe } from "../../scripts/lib/genProbe";

const openr: Preset = { name: "openr", projectName: "canonclaw-openr", provider: "openrouter",
  mainModel: "openrouter/free", utilModel: "openrouter/free", keyEnv: "API_KEY_OPENROUTER" };

test("isPresetLive needs an alive key AND a fresh generated smoke", () => {
  const live = { openrouter: ["openrouter/free"] };
  const fresh: Record<string, GenProbe> = { "openrouter:openrouter/free": { ok: true, kind: "generated", status: 200, at: 1000 } };
  expect(isPresetLive(openr, live, fresh, 1500, 1000)).toBe(true);
  expect(isPresetLive(openr, {}, fresh, 1500, 1000)).toBe(false);           // no alive model
  expect(isPresetLive(openr, live, {}, 1500, 1000)).toBe(false);            // no smoke
  const stale = { "openrouter:openrouter/free": { ok: true, kind: "generated" as const, status: 200, at: 1000 } };
  expect(isPresetLive(openr, live, stale, 9999, 1000)).toBe(false);        // smoke stale
});
```
- [ ] **Step 2-5:** red → dispatch (`Preset` interface as above; `isPresetLive(preset, liveModelsByProvider,
  genCache, now, ttlMs)`; cache key = `${provider}:${mainModel}`) → gate → review → commit
  `feat(kame-orchestrator): Preset model + live+generating filter`.

### Task 2.2: free-first ranking (reuse recommendModel)

**Files:** extend `presets.ts`.

- [ ] **Step 1 — failing test:**
```ts
import { rankPresets } from "../../scripts/lib/presets";
test("rankPresets returns only live+generating presets, free-coding-strength order", () => {
  const presets = [openr, cerebras, balance];            // defined in-test
  const ranked = rankPresets(presets, liveModels, freeModels, genCache, now, ttl, "coding");
  expect(ranked.every(p => p.name !== "deadpreset")).toBe(true);
  expect(ranked[0].provider).toBeDefined();              // strongest free coder first
});
```
- [ ] **Step 2-5:** red → dispatch (`rankPresets(presets, liveModels, freeModels, genCache, now, ttl,
  profile): Preset[]` — filter via `isPresetLive` + free-only, order by `CODING_PRIORITY`/`recommendModel`
  applied to each preset's `mainModel`) → gate → review → commit `feat(kame-orchestrator): free-first preset ranking`.

### Task 2.3: fleet round-robin order

**Files:** extend `presets.ts`.

- [ ] **Step 1 — failing test:**
```ts
import { fleetOrder } from "../../scripts/lib/presets";
test("fleetOrder spreads N jobs across the top-K healthy presets round-robin", () => {
  const ranked = [openr, cerebras, balance];
  expect(fleetOrder(ranked, 5).map(p => p.name)).toEqual(["openr","cerebras","balance","openr","cerebras"]);
  expect(fleetOrder([], 3)).toEqual([]);
  expect(fleetOrder(ranked, 0)).toEqual([]);
});
```
- [ ] **Step 2-5:** red → dispatch (`fleetOrder(rankedPresets, n): Preset[]` — round-robin, empty-safe) →
  gate → review → commit `feat(kame-orchestrator): fleet round-robin preset spread`.

**Verify Phase 2:** `bun test tests/scripts/presets.test.ts` green; free-only invariant holds (no paid id surfaces).

---

## Phase 3 — `healthReport` + Bun service

### Task 3.1: healthReport merge

**Files:** Create `scripts/lib/healthReport.ts`; Test `tests/scripts/healthReport.test.ts`.

- [ ] **Step 1 — failing test** (inject a probe report + gen cache + presets; assert merged shape):
```ts
import { buildHealthReport } from "../../scripts/lib/healthReport";
test("buildHealthReport merges probe + gen + presets and recommends free-first", () => {
  const rep = buildHealthReport(fakeProbeReport, genCache, presets, 1500, 1000, "coding");
  expect(rep.recommendation?.free).toBe(true);
  expect(Array.isArray(rep.presets)).toBe(true);
  expect(rep.checked_at).toBeDefined();
});
```
- [ ] **Step 2-5:** red → dispatch (`buildHealthReport(probeReport, genCache, presets, now, ttl, profile):
  HealthReport` with `{ checked_at, providers, presets: rankedPreset[], recommendation, fleet }`) → gate →
  review → commit `feat(kame-orchestrator): healthReport merge`.

### Task 3.2: Bun.serve routes (glue; smoke-tested)

**Files:** Create `scripts/a0-health-server.ts`; add `package.json` `"a0:health"`.

- [ ] Dispatch (new file) the `Bun.serve` glue:
  - `GET /healthz` → `200 "ok"` (no provider calls).
  - `GET /health` → full `buildHealthReport(...)` JSON (uses cached genProbe; refresh on TTL miss).
  - `GET /recommend?profile=coding&n=K` → best preset (or top-K `fleetOrder`) as JSON.
  - `GET /presets` → configured presets + live flag.
  - Token from `~/.a0_api_key`; never embed.
- [ ] **Verify (live smoke):** `bun run scripts/a0-health-server.ts &` then `curl -s localhost:$PORT/healthz`
  == `ok`; `curl -s localhost:$PORT/recommend` returns a FREE preset. Add `package.json` `"a0:health"`.
- [ ] Commit `feat(kame-orchestrator): a0:health Bun service (funnel-ready)`.
- [ ] **PHASE GATE:** superpowers:verification-before-completion + independent subagent review.

**Verify Phase 3:** service answers `/healthz` 200 and `/recommend` with a free preset locally; funnel-reachable.

---

## Phase 4 — orchestrator wiring (`a0:fleet`)

### Task 4.1: preset-aware fleet CLI

**Files:** Create `scripts/a0-fleet-cli.ts`; Test `tests/scripts/a0-fleet-cli.test.ts`; `package.json` `"a0:fleet"`.

- [ ] **Step 1 — failing test** (pure job-builder, injected recommend + deps):
```ts
import { buildFleetJobs } from "../../scripts/a0-fleet-cli";
test("buildFleetJobs maps tasks across recommended presets round-robin", () => {
  const presets = [{ projectName: "canonclaw-openr" }, { projectName: "canonclaw-cerebras" }];
  const jobs = buildFleetJobs(["impl A", "impl B", "impl C"], presets as any, makeDeps);
  expect(jobs.map(j => j.task.projectName)).toEqual(["canonclaw-openr","canonclaw-cerebras","canonclaw-openr"]);
  expect(jobs[0].task.message).toBe("impl A");
});
```
- [ ] **Step 2-5:** red → dispatch (`buildFleetJobs(messages, presets, makeDeps): FleetJob[]`; `main()`
  pulls `/recommend?n=K`, builds jobs, runs `runFleet`, prints results; `import.meta.main`-guarded) → gate →
  review → commit `feat(kame-orchestrator): a0:fleet preset-spread CLI`.

**Verify Phase 4:** `bun test tests/scripts/a0-fleet-cli.test.ts` green; `a0:fleet` script present.

---

## Phase 5 — E2E + review

- [ ] Bring up the health service; create ≥2 preset projects (openr + cerebras) with FREE model pins.
- [ ] Run `bun run a0:fleet "<taskA>" "<taskB>"` → it pulls `/recommend?n=2`, dispatches A→openr, B→cerebras.
- [ ] **Capture evidence:** `docker logs agent-zero | grep -E "Chat\\|.* ✅"` shows TWO distinct
  `provider:model` identities (proves all-pools / multi-key utilization). Host gate green for both.
- [ ] **PHASE GATE:** superpowers:verification-before-completion + independent subagent review → APPROVE.
- [ ] Final: full `bun test tests/scripts/` green; `.facts` untouched; no secrets in tracked files; nothing pushed.

---

## §A0-doc-bot (fire in Phase 0)

> *Context: I drive Agent Zero headlessly via `POST /api/api_message` with `project_name`, pinning models
> per project through `_model_config`. Building an orchestrator that picks the optimal model per task.
> Answer with source file/line references:* (1) How does A0 resolve the active chat+utility model for a
> request scoped to a named project — precedence between global `usr/plugins/_model_config/config.json`
> and per-project `.a0proj/plugins/_model_config/config.json` (`determine_plugin_asset_path`)? (2) Are
> the UI "model presets" (openr/cerebras/Balance) stored as settings, `_model_config` assets, or
> elsewhere — what file/key, and can an agent create/select one by writing files only? (3) Given
> `project_name` on the first `/api/api_message`, where is `chat_model`/`utility_model` read, and does
> changing per-project `_model_config` take effect without a container restart? (4) Any built-in API to
> switch the active model per request (vs per project), e.g. via the message body or `agent_profile`?

## Definition of done (the `/goal`)

All phases green; the Bun service answers `/recommend` over the funnel; a fleet run spreads across ≥2
distinct preset pools (two `provider:model` ✅ identities in docker logs); an independent subagent review
APPROVES. No paid models, no Python edits, no secrets committed, nothing pushed.
