# Agentic Fact Sheet — SP1 Phase 2: Neural + Tamper-Evidence Layers (E·F·G·H) — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement task-by-task. Steps use `- [ ]` checkboxes. The Phase-1 module (`src/ash-core/factsheet/`) is your reference for every pattern (injected-fake layer tests, `bun run tdd-guard:report`, commit format).

**Goal:** Add layers E (round-trip), F (confidence/abstention), G1 (mutation), G2 (judge jury), H (tamper-evidence) behind the existing `LayerVerifier` port, and compose the full gate that realizes DOD-2 (knows-it-hallucinated) and DOD-3 (mutation-proven tests).

**Architecture:** Same pure-domain + injected-adapter pattern as Phase 1. Neural layers take an injected `LlmClient`/`Sampler`/`MutationRunner` (faked in tests, thin real adapters later). Fail-closed throughout: absent signal ⇒ abstain, never pass. E and G2 are advisory (`required:false`); F, G1, H are required (F/G1 graceful → abstain on tool failure).

**Tech Stack:** TypeScript strict, `bun:test`, `@ash/factsheet`, tdd-guard strict. NEW dev-deps (Task 7): `@stryker-mutator/core` (mutation).

## Global Constraints
- `bun:test` only; `@ash/*` alias; TS strict, NO `any` in domain; pure domain — all I/O via injected `VerifyCtx` adapters.
- Run tests via `bun run tdd-guard:report <path>` (NOT bare `bun test`) — syncs tdd-guard's RED/GREEN so impl writes are allowed.
- Fail-closed invariant (design spec §1, alignment rubric §1/§5/item-6): no layer returns `pass` on missing/ambiguous evidence; uncertainty ⇒ `needs-human-review`; tool failure ⇒ `needs-human-review`; advisory layers (`required:false`) never gate the overall verdict; the LLM-judge (G2) never overrides mutation (G1).
- One task = one commit, prefix `feat(fact-sheet-<layer>)`/`test(*)`, message ends `Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>`. No `--no-verify`, no `git add -A`, no `git push`, no `.facts` hand-edits, no `*.py`/KAME edits, no paid model pinned.
- Each layer: ground with a Gentleman-book consult + ≥1 Perplexity pass, record the alignment finding + novelty in `docs/claw-research/2026-06-18-FACT-SHEET-ALIGNMENT-AND-NOVELTY.md` §4 (a layer isn't done until recorded). After each layer, dispatch an independent fail-closed review.
- Implements `docs/superpowers/specs/2026-06-18-agentic-fact-sheet-phase2-design.md` (ADR-2/3/4) + master-timeline FS-E/F/G/H.

---

### Task 1: Extend ports & types (LlmClient, Sampler, MutationRunner, GitProvenance)

**Files:** Modify `src/ash-core/factsheet/types.ts`; Test `tests/ash/factsheet/types-phase2.test.ts`

**Interfaces — Produces** (add to `types.ts`, do not change existing):
```ts
export interface LlmClient { complete(prompt: string, opts?: { model?: string }): Promise<string>; }
export interface Sampler { sample(task: string, n: number): Promise<string[]>; }
export interface MutationResult { mutantsTotal: number; mutantsKilled: number; }
export interface MutationRunner { run(testCmd: string, target: string): Promise<MutationResult>; }
export interface GitProvenance {
  implHashAt(commit: string): string;
  testHashAt(commit: string): string;
  promotedByIdentity(factId: string): string;
}
// extend VerifyCtx with OPTIONAL adapters (Phase-1 ctx still valid):
//   llm?: LlmClient; sampler?: Sampler; mutation?: MutationRunner; git?: GitProvenance;
```

- [ ] **Step 1: failing test** — assert a `VerifyCtx` object with the new optional adapters type-checks and that a `MutationResult` shape is constructable:
```ts
import { test, expect } from "bun:test";
import type { VerifyCtx, MutationResult } from "@ash/factsheet/types";
test("phase-2 ports are part of VerifyCtx (optional) and MutationResult is well-formed", () => {
  const r: MutationResult = { mutantsTotal: 3, mutantsKilled: 2 };
  const ctx: VerifyCtx = {
    now: () => 0, fs: { exists: () => true },
    cmd: { run: () => ({ code: 0, stdout: "", stderr: "" }) },
    typeChecker: { check: () => [] },
    mutation: { run: async () => r },
  };
  expect(ctx.mutation).toBeDefined();
  expect(r.mutantsKilled).toBe(2);
});
```
- [ ] **Step 2:** `bun run tdd-guard:report tests/ash/factsheet/types-phase2.test.ts` → RED (new types missing).
- [ ] **Step 3:** add the interfaces + extend `VerifyCtx` with the four optional fields.
- [ ] **Step 4:** reporter → GREEN; `./node_modules/.bin/tsc --noEmit 2>&1 | grep factsheet` → empty.
- [ ] **Step 5:** commit `feat(fact-sheet-core): phase-2 ports (LlmClient, Sampler, MutationRunner, GitProvenance)`.

---

### Task 2: Layer F — confidence/abstention (required, graceful; ADR-3)

**Files:** Create `src/ash-core/factsheet/layers/confidence.ts`; Test `tests/ash/factsheet/layers/confidence.test.ts`

**Produces:** `confidenceLayer: LayerVerifier` (`layer:"F"`, `required:true`). Logic: if no `ctx.sampler` ⇒ `needs-human-review` ("no confidence signal"). Else `samples = await ctx.sampler.sample(task, N=3)`; compute `disagreement = 1 - (count of the modal sample / N)` (normalized exact-match disagreement). `disagreement <= TAU_F (default 0.34)` ⇒ `pass` (`confidence_score = 1 - disagreement`); above ⇒ `needs-human-review`. Never `pass` on absent sampler. `task` derived from `fact.label` (+ command).

- [ ] **Step 1: failing tests** (fake sampler):
```ts
import { test, expect } from "bun:test";
import { confidenceLayer } from "@ash/factsheet/layers/confidence";
import type { Diff, Fact, VerifyCtx } from "@ash/factsheet/types";
const fact: Fact = { id: "f", label: "do x", lifecycle: "spec", tags: [] };
const diff: Diff = { implHash: "i", testHash: "t", changedFiles: [] };
const ctxS = (samples: string[]): VerifyCtx => ({ sampler: { sample: async () => samples } }) as unknown as VerifyCtx;

test("unanimous samples => pass (high confidence)", async () => {
  expect((await confidenceLayer.verify(fact, diff, ctxS(["a","a","a"]))).verdict).toBe("pass");
});
test("high disagreement => needs-human-review (abstain, never silent pass)", async () => {
  expect((await confidenceLayer.verify(fact, diff, ctxS(["a","b","c"]))).verdict).toBe("needs-human-review");
});
test("no sampler => needs-human-review (no confidence signal)", async () => {
  expect((await confidenceLayer.verify(fact, diff, {} as VerifyCtx)).verdict).toBe("needs-human-review");
});
```
- [ ] **Step 2:** reporter → RED (module missing). **Step 3:** implement `confidenceLayer` per the logic above (pure; reads `ctx.sampler`; `required:true`; set `score` = confidence; `reason` names the disagreement). **Step 4:** reporter → GREEN + module green + tsc clean. **Step 5:** commit `feat(fact-sheet-F): confidence/abstention layer (ensemble disagreement)`.

---

### Task 3: Layer G1 — mutation (required, deterministic; ADR-4 hard gate)

**Files:** Create `src/ash-core/factsheet/layers/mutation.ts`; Test `tests/ash/factsheet/layers/mutation.test.ts`

**Produces:** `mutationLayer: LayerVerifier` (`layer:"G"`, `required:true`). Logic: if no `ctx.mutation` ⇒ `needs-human-review` (tool absent, fail-closed). Else `res = await ctx.mutation.run(fact.command, target)` where `target` = first changed file (or derived from command). `res.mutantsKilled >= 1` ⇒ `pass` (`mutation_score = killed/total`); `mutantsKilled === 0` ⇒ `fail` ("test killed 0 mutants — weak/over-fit"). This is DOD-3.

- [ ] **Step 1: failing tests** (fake runner):
```ts
const ctxM = (killed: number, total = 3): VerifyCtx =>
  ({ mutation: { run: async () => ({ mutantsTotal: total, mutantsKilled: killed }) } }) as unknown as VerifyCtx;
test("kills >=1 mutant => pass", async () => { expect((await mutationLayer.verify(fact, diff, ctxM(2))).verdict).toBe("pass"); });
test("kills 0 mutants => fail (weak test, DOD-3)", async () => {
  const r = await mutationLayer.verify(fact, diff, ctxM(0));
  expect(r.verdict).toBe("fail"); expect(r.reason).toMatch(/0 mutants|weak|over-fit/i);
});
test("no mutation runner => needs-human-review (tool absent, fail-closed)", async () => {
  expect((await mutationLayer.verify(fact, diff, {} as VerifyCtx)).verdict).toBe("needs-human-review");
});
```
- [ ] **Steps 2–5:** RED → implement → GREEN → commit `feat(fact-sheet-G): mutation layer (test must kill a mutant — DOD-3)`.

---

### Task 4: Layer E — round-trip/self-consistency (advisory, optional; ADR-2)

**Files:** Create `src/ash-core/factsheet/layers/roundTrip.ts`; Test `tests/ash/factsheet/layers/roundTrip.test.ts`

**Produces:** `roundTripLayer: LayerVerifier` (`layer:"E"`, **`required:false`**). Logic: if no `ctx.llm` ⇒ `needs-human-review`. Else ask the llm to summarize the impl (`diff`) and judge match to `fact.label`/spec, returning a token like `MATCH:0.0..1.0`; parse `consistency_score`; `score >= TAU_E (0.7)` ⇒ `pass`; below ⇒ `needs-human-review`. **Never `fail`** (advisory). Because `required:false`, a non-pass never gates the overall verdict (Phase-1 aggregation) — it only surfaces the signal.

- [ ] **Step 1: failing tests** (fake llm returning a canned `MATCH:` score): unanimous-high ⇒ pass; low ⇒ needs-human-review; no llm ⇒ needs-human-review; assert `required === false`.
- [ ] **Steps 2–5:** RED → implement (parse `MATCH:<float>`, clamp, threshold) → GREEN → commit `feat(fact-sheet-E): round-trip self-consistency layer (advisory)`.

---

### Task 5: Layer G2 — judge jury (advisory, optional; ADR-4 never overrides G1)

**Files:** Create `src/ash-core/factsheet/layers/judge.ts`; Test `tests/ash/factsheet/layers/judge.test.ts`

**Produces:** `judgeLayer: LayerVerifier` (`layer:"G"`, **`required:false`**). Logic: if no `ctx.llm` ⇒ `needs-human-review`. Else call the llm K=2 times (jury) with a rubric prompt; each returns `VERDICT:pass|fail|unsure`; **majority pass** ⇒ `pass`; any `unsure`/disagreement/unparseable ⇒ `needs-human-review` (fail-closed against manipulation). Records each juror's rationale in `evidence`. Advisory: `required:false` ⇒ never gates, never overrides G1.

- [ ] **Step 1: failing tests** (fake llm): both jurors `VERDICT:pass` ⇒ pass; split/`unsure` ⇒ needs-human-review; unparseable ⇒ needs-human-review; no llm ⇒ needs-human-review; assert `required === false`.
- [ ] **Steps 2–5:** RED → implement (call K times, parse `VERDICT:`, majority + disagreement→abstain) → GREEN → commit `feat(fact-sheet-G): advisory LLM-judge jury (never overrides mutation)`.

---

### Task 6: Layer H — tamper-evidence (required)

**Files:** Create `src/ash-core/factsheet/layers/tamperEvidence.ts`; Test `tests/ash/factsheet/layers/tamperEvidence.test.ts`

**Produces:** `tamperEvidenceLayer: LayerVerifier` (`layer:"H"`, `required:true`). Logic (using `ctx.git`): if no `ctx.git` ⇒ `needs-human-review`. Compute `expectedImpl = git.implHashAt(diff.implHash-commit)`; if it mismatches `diff.implHash` ⇒ `fail` ("impl hash mismatch — tamper"). Then `id = git.promotedByIdentity(fact.id)`: `"facts-bot[bot]"` ⇒ `pass` (CI-ratified); `"local-promote"` ⇒ `needs-human-review` (locally promoted, not yet trusted by the merge gate); anything else ⇒ `fail`. Binds hashes into `evidence`.

- [ ] **Step 1: failing tests** (fake git): bot identity + matching hash ⇒ pass; local-promote ⇒ needs-human-review; hash mismatch ⇒ fail; no git ⇒ needs-human-review.
- [ ] **Steps 2–5:** RED → implement → GREEN → commit `feat(fact-sheet-H): tamper-evidence layer (bot-signed, hash-bound)`.

---

### Task 7: Real adapters — Sampler (OpenAI-compatible) + MutationRunner (Stryker)

**Files:** Create `src/ash-core/factsheet/adapters/openAiSampler.ts`, `src/ash-core/factsheet/adapters/strykerMutationRunner.ts`; Tests alongside; add dev-dep `@stryker-mutator/core`.

**Produces:**
- `makeOpenAiSampler(fetchFn, baseUrl, apiKeyEnv): Sampler` — POSTs N completions to an OpenAI-compatible `/chat/completions`; injected `fetchFn` so tests use a fake returning canned JSON. Fail-closed: a non-200/parse-error ⇒ returns fewer samples (caller F abstains) — NEVER fabricates agreement. **No key literal in code** (read from env).
- `makeStrykerMutationRunner(run): MutationRunner` — invokes Stryker scoped to the `target` file (`--mutate`), parses its JSON report into `{mutantsTotal, mutantsKilled}`; injected `run` so tests parse a canned Stryker report. Fail-closed: unparseable/non-zero ⇒ `{mutantsTotal:0, mutantsKilled:0}` (G1 then fails — a broken mutation run is NOT a pass).

- [ ] **Step 1: failing tests** — sampler parses N canned completions into a string[]; on a fake non-200 returns `[]`. Stryker adapter parses a canned report into killed/total; on garbage returns `{0,0}`. (All via injected fakes — NO real network/Stryker in unit tests, per design §5.)
- [ ] **Steps 2–5:** RED → implement (parse + classify, fail-closed) → GREEN + tsc clean → commit `feat(fact-sheet-adapters): OpenAI sampler + Stryker mutation runner (fail-closed parsing)`.

---

### Task 8: Full-gate composition + DOD-2 / DOD-3 end-to-end

**Files:** Create `src/ash-core/factsheet/fullGate.ts`; Modify `src/ash-core/factsheet/index.ts` (export new surface); Test `tests/ash/factsheet/fullGate.test.ts`

**Produces:** `ALL_LAYERS: LayerVerifier[] = [A, B, C, D, roundTripLayer(E), confidenceLayer(F), mutationLayer(G1), judgeLayer(G2), tamperEvidenceLayer(H)]`; `runFullGate(fact, diff, ctx) = verifyFact(fact, diff, ctx, ALL_LAYERS)`. `index.ts` re-exports E/F/G1/G2/H, the adapters, `ALL_LAYERS`, `runFullGate`.

- [ ] **Step 1: failing tests** — (a) layer order = `["A","B","C","D","E","F","G","G","H"]`; (b) **DOD-3:** a fully-grounded fact whose mutation runner returns `mutantsKilled:0` ⇒ overall `fail` (G1 gates); (c) **DOD-2:** a fully-grounded fact whose sampler returns high-disagreement samples ⇒ overall `needs-human-review` (F abstains, never silent pass); (d) optional E/G2 failing while required layers pass ⇒ overall still `pass` (advisory layers don't gate).
- [ ] **Step 2:** reporter → RED. **Step 3:** implement `fullGate.ts` + barrel. **Step 4:** reporter → GREEN; whole module green; full regression `bun test tests/ash tests/scripts tests/tier5/hooks 2>&1 | tail -3` (no NEW failures beyond the known bashParser); tsc clean. **Step 5:** commit `feat(fact-sheet-core): compose full gate (A–H) + DOD-2/DOD-3 e2e`.

---

## Post-plan
- Tick FS-E/F/G/H in the master timeline; record each layer's alignment finding + novelty in the alignment ledger §4.
- Stage + promote the E/F/G/H facts (`facts:stage/promote`) bound to the Phase-2 spec + their tests.
- Wire `runFullGate` into `facts:promote`/`ci-promote-facts.ts` as the authoritative gate (H's `facts-bot[bot]` path).
- Independent opus whole-branch review + `superpowers:verification-before-completion`; mutation spot-check the new fail-closed paths.

## Deferred / external (honest)
- Real `LlmClient`/`Sampler` need an OpenAI-compatible endpoint (SP2 LiteLLM proxy) — fakes + thin adapter suffice until then; F/G2/E degrade to abstain without it (fail-closed, by design).
- Full mutation-score floor (vs ≥1) + τ calibration sets (F, E) — start with the un-fakeable minimums, tune later.
- H's live CI-bot signing is the Tier-5 `promote-facts.yml` substrate.

## Self-Review
- **Spec coverage:** ADR-2 (E optional) → Task 4 + Task 8(d); ADR-3 (F ensemble) → Task 2; ADR-4 (G1 hard / G2 advisory) → Tasks 3+5 + Task 8(b); H → Task 6; ports → Task 1; real adapters → Task 7; DOD-2 → Task 8(c); DOD-3 → Task 8(b). Covered.
- **Placeholder scan:** decision logic + key tests are concrete; boilerplate references the Phase-1 layer pattern (the executor has it in-repo).
- **Type consistency:** `LlmClient`/`Sampler`/`MutationRunner`/`MutationResult`/`GitProvenance` defined in Task 1, consumed verbatim in Tasks 2–8; `confidenceLayer`/`mutationLayer`/`roundTripLayer`/`judgeLayer`/`tamperEvidenceLayer`/`ALL_LAYERS`/`runFullGate` consistent across definition, composition, and barrel.
