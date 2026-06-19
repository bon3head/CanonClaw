# SP1 Phase 2 — Agentic Fact Sheet: Neural + Tamper-Evidence Layers (E·F·G·H) — Design Spec

> **Goal:** Extend the Phase-1 deterministic gate with the four remaining layers so that
> "@implemented can't *silently* lie" becomes literally complete: **E** round-trip/self-consistency,
> **F** confidence/abstention, **G** judge + mutation, **H** tamper-evidence. Realizes DOD-2 ("the
> system knows when it doesn't know") and DOD-3 (every fact's test is mutation-proven).
>
> **Builds on:** [Phase-1 design](2026-06-18-agentic-fact-sheet-design.md) (same `LayerVerifier`
> port, same fail-closed aggregation, same Clean-Architecture purity). Phase 1 is complete + APPROVED;
> see [baseline report](../../SP1-AGENTIC-FACT-SHEET-BASELINE-REPORT.md). All Phase-1 invariants hold.
>
> **Tech stack:** TypeScript + `bun:test`, the `@ash/factsheet` module, injected adapters. NEW
> infra: `LlmClient` port (any OpenAI-compatible endpoint; SP2 proxy later) and `MutationRunner`
> port (Stryker for TS). Same tdd-guard-strict, fail-closed discipline.
>
> **Research basis:** 3-call Perplexity council + Gentleman book (see ADRs). Findings recorded in
> [alignment & novelty ledger](../../claw-research/2026-06-18-FACT-SHEET-ALIGNMENT-AND-NOVELTY.md).

---

## 1. Locked decisions (council + book arbitrated)

### ADR-2 — Layer E (round-trip/self-consistency) is **ADVISORY** (`required: false`)
Perplexity (Call 1): a hard self-consistency gate "adds cost and latency with diminishing returns…
make it advisory rather than mandatory unless strong empirical evidence." Round-trip (IdentityChain
NL↔code) is noisy. **Decision:** E is an OPTIONAL layer — it annotates a `consistency_score` and
returns `needs-human-review` below threshold, but its `fail`/low-score does NOT gate the overall
verdict (the Phase-1 aggregation already excludes optional layers from gating). It surfaces a signal
for the orchestrator/human, fail-closed in spirit (never upgrades to pass), without blocking velocity.

### ADR-3 — Layer F (confidence) uses **ensemble disagreement over N samples**, not logprobs
Perplexity (Call 2): for FREE executors that may not expose token logprobs, **ensemble disagreement
across N independent samples** is the most robust uncertainty signal; Ensemble Semantic Entropy
(arXiv:2603.27098) catches "confident but incorrect" that single-model self-consistency misses.
**Decision:** F samples the executor N times (or N diverse models) for the same bounded task,
computes a disagreement/semantic-entropy score, and abstains (`needs-human-review`) above the
disagreement threshold τ. τ is calibrated on a held-out set via a risk-coverage sweep; default
conservative. If NO sampling signal is available → abstain (never silent pass). F is `required: true`
but **graceful** (degrades to abstain, never to pass).

### ADR-4 — Layer G = **deterministic mutation-kill (hard, required) + advisory LLM-judge jury**
Perplexity (Call 3): LLM judges are attackable (fake-reasoning/empty/combined attacks,
arXiv:2603.06594; 2506.09443) and even strong models miss semantic mutants (SWE-Mutation
arXiv:2605.22175). **Mutation-kill must be the hard gate; the judge is advisory and can NEVER
override it.** **Decision:** split G into two units:
- **G1 `mutationLayer` (required, deterministic):** the fact's test must **kill ≥1 injected mutant**
  (Stryker). Survives ⇒ `fail` (the test is weak/over-fit — DOD-3). This is the non-negotiable core.
- **G2 `judgeLayer` (optional, advisory):** a cross-model jury annotates "is the test meaningful? does
  the impl satisfy the requirement?" — records a verdict + rationale but **does not gate** (optional).
  Fail-closed: an incomplete/suspect judge response ⇒ `needs-human-review`, never `pass`.

### Book basis
*"Testing AI systems is difficult because they're non-deterministic… but that doesn't mean you can't
test"* — inject a fake LLM client, assert decision logic, never call a real model in unit tests
(matches Perplexity Call-1 testing guidance). *"LLM-as-judge… DeepEval/Giskard."* *"Observability is
not optional… error handling… fallback LLMs."* The Sacred Principle still governs: the neural layers
*advise*; the deterministic layers + mutation *gate*.

---

## 2. New ports (infrastructure boundary)

```ts
// added to VerifyCtx (all injected; fakes in tests, thin real adapters later)
interface VerifyCtx {
  // …Phase-1: now, fs, cmd, typeChecker
  llm?: LlmClient;            // E, G2 (optional layers tolerate absence → abstain)
  sampler?: Sampler;          // F (absence → abstain)
  mutation?: MutationRunner;  // G1 (absence on a required layer → needs-human-review, fail-closed)
  git?: GitProvenance;        // H
}

interface LlmClient { complete(prompt: string, opts?: { model?: string }): Promise<string>; }
interface Sampler  { sample(task: string, n: number): Promise<string[]>; }            // N independent gens
interface MutationRunner { run(testCmd: string, target: string): Promise<MutationResult>; }
interface MutationResult { mutantsTotal: number; mutantsKilled: number; }
interface GitProvenance {
  implHashAt(commit: string): string; testHashAt(commit: string): string;
  promotedByIdentity(factId: string): string;   // "facts-bot[bot]" | "local-promote"
}
```
Per ADR-1 (Phase 1), `verify()` stays async; the LLM/sampler/mutation adapters are async and awaited
*inside* `verify()`. Deterministic leaves stay sync.

## 3. The four layers (contracts)

| Layer | required | Verdict logic (fail-closed) | Adapter | Score on `LayerResult` |
|---|---|---|---|---|
| **E roundTrip** | **false** (ADR-2) | LLM summarizes impl → compare to spec (Test-Output-Match). `score ≥ τ_E` ⇒ `pass`; below ⇒ `needs-human-review`; no `llm` ⇒ `needs-human-review`. Never `fail`-gates (optional). | `ctx.llm` | `consistency_score` |
| **F confidence** | true, graceful (ADR-3) | ensemble disagreement over `sampler.sample(task,N)`. `disagreement ≤ τ_F` ⇒ `pass`; above ⇒ `needs-human-review`; no `sampler` ⇒ `needs-human-review`. Never `pass` on absent signal. | `ctx.sampler` | `confidence_score` |
| **G1 mutation** | **true, deterministic** (ADR-4) | `mutation.run(testCmd, target)`: `mutantsKilled ≥ 1` (and ≥ τ_G of total) ⇒ `pass`; zero killed ⇒ `fail` (weak/over-fit test); no `mutation` ⇒ `needs-human-review`. | `ctx.mutation` (Stryker) | `mutation_score` |
| **G2 judge** | **false, advisory** (ADR-4) | cross-model jury rubric (meaningful test? satisfies requirement? over-fit?). Majority `pass` ⇒ `pass`; disagreement/incomplete ⇒ `needs-human-review`. Never gates (optional); never overrides G1. | `ctx.llm` ×K | judge rationale in `evidence` |
| **H tamperEvidence** | true | bind `implHash`+`testHash` at the claimed commit; the promotion identity MUST be the CI bot on protected branch (`promotedByIdentity === "facts-bot[bot]"`); local-promote ⇒ `needs-human-review` (not trusted by merge gate, but allowed locally). Hash mismatch ⇒ `fail`. | `ctx.git` | hashes in `evidence` |

**Full gate composition:** `ALL_LAYERS = [A, B, C, D, E, F, G1, G2, H]` (deterministic A–D + mutation
G1 + tamper H gate; E, G2 advisory). `runFullGate(fact, diff, ctx) = verifyFact(…, ALL_LAYERS)`.
The Phase-1 aggregation rule is unchanged and already correct for this set.

## 4. DOD realized

- **DOD-2** (knows it hallucinated): an executor with high ensemble disagreement (F) or low
  consistency (E) yields overall `needs-human-review`, never a silent `pass`. E2E test required.
- **DOD-3** (mutation-proven tests): a trivially-passing test that kills no mutant ⇒ G1 `fail` ⇒
  overall `fail`. E2E test required (with a fake MutationRunner returning `mutantsKilled: 0`).
- **DOD-1** (already proven in Phase 1) remains green in the full gate.

## 5. Testing strategy (non-deterministic layers, done right)

Per Perplexity Call-1 + the book: **never call a real model/runner in unit tests.** Each neural layer
is unit-tested with an **injected fake** (`llm`/`sampler`/`mutation`) returning canned outputs; assert
the layer's decision logic across pass/fail/needs-human-review branches. Real adapters (`LlmClient`
→ OpenAI-compatible; `MutationRunner` → Stryker) are thin and tested against fixtures (like the
Phase-1 tsc adapter). Determinism preserved: domain logic is pure; non-determinism lives only in the
(faked) adapter. Add the fail-closed regression for each: absent adapter ⇒ abstain (never pass).

## 6. Scope & external dependencies (honest)

- **Buildable now with injected fakes** (same pattern as Phase 1): all layer *logic* + the fake-based
  tests + the full-gate composition + DOD-2/DOD-3 e2e. This is the bulk and should be done first.
- **External deps for the REAL adapters** (thin glue, can land incrementally): `MutationRunner` needs
  **Stryker** installed (`@stryker-mutator/core`); `LlmClient`/`Sampler` need an OpenAI-compatible
  endpoint (**SP2's LiteLLM proxy** or any key) — until then the fakes + a stub real-adapter suffice;
  **H**'s `facts-bot[bot]` identity is the **Tier-5 CI bot** (substrate exists; `promote-facts.yml`).
- **Standing caveat (rubric item, keep enforced):** G2 judge stays advisory + jury; never sole
  authority; tool-failure (G1 runner crash, llm error) ⇒ abstain (rubric item 6).

## 7. Open questions (resolve during Phase-2 FS-0)
- **Q1:** N for F's ensemble (default 3–5) and τ_F calibration set — start with N=3, conservative τ_F.
- **Q2:** Stryker scoping — run mutation only on the *target file(s)* a fact's `command` touches, not
  the whole repo (cost). Use Stryker's `--mutate` glob from the fact's changed files.
- **Q3:** G1 threshold — "≥1 mutant killed" (minimal, DOD-3) vs a mutation-score floor (e.g. ≥60%).
  Start with ≥1 (the un-fakeable minimum), make the floor configurable.
