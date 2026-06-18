# SP1 — Agentic Fact Sheet — Design Spec (2026-06-18)

> **Goal:** Make an `@implemented` fact impossible to *fake* (already true via Tier-5 layer H)
> AND impossible to *silently mis-implement or hallucinate* — and when an implementer is
> uncertain, make the ledger record that uncertainty instead of a false claim.
>
> **Architecture:** A pure-domain verification pipeline (8 layers A–H) that any fact must pass
> before it can be promoted `@spec → @implemented`. Layers are composable verifiers behind a
> single `LayerVerifier` port; the pipeline is deterministic and infra-agnostic (LLM calls and
> type-system probes are adapters injected at the edge).
>
> **Tech stack:** TypeScript + `bun:test` (in-repo gate), extending the existing CanonClaw
> `.facts` ledger + Tier-5 promotion gate. Type-truth via local `tsc`, `go vet`/`go build`,
> `rust-analyzer`. Doc-truth via context7 / docs-rs / narsil MCP. LLM verifier calls go through
> an injected port (later the SP2 LiteLLM proxy; a stub/real adapter for now).
>
> **Authoritative context:** [`docs/CANONCLAW_MASTER_TIMELINE.md`](../../CANONCLAW_MASTER_TIMELINE.md)
> §3–§5 (the `FS-*`/`DOD-*` checklist this spec implements) +
> [`docs/claw-research/2026-06-18-AGENTIC-HARNESS-RESEARCH-DOSSIER.md`](../../claw-research/2026-06-18-AGENTIC-HARNESS-RESEARCH-DOSSIER.md) §6 (the cited research behind each layer).

---

## 1. Context & accepted decisions

This is SP1 of four sub-projects; it is the DOMAIN (the IP). It has **no dependency on free
inference** — it is built Claude-driven, test-first. The other sub-projects depend on it.

Accepted defaults (from Master Timeline §10, confirmed by user):
- **OD-1:** *Extend* the existing `.facts` Markdown+YAML ledger + Tier-5 evidence blocks. Do
  **not** port to Go/Rust yet; revisit only if profiling shows the gate is too slow.
- **OD-3:** Reuse the `feature/tier5-agent-integration` branch and its promotion gate — the
  Tier-5 CI-bot signing path *is* layer H. SP1 adds layers D/E/F/G on top.
- **OD-2:** Executor selection (OpenCode→proxy vs Codex) is an **SP3** concern; SP1 only defines
  the *gate* that any executor's output must pass.
- **OD-4:** Confidence signals (layer F) depend on the executor exposing logprobs; SP1 designs F
  to **degrade gracefully** — if no logprobs are available, F falls back to ensemble-disagreement
  (2 samples) or marks confidence `unknown` → routes to `needs-human-review` (never a silent pass).

**The Sacred Principle (governing constraint):** the agent's claim is never trusted; only the
pipeline's mechanical verification + bot-signed promotion is. Layers are ordered cheapest/most-
deterministic first so the gate short-circuits on hard failures before spending LLM calls.

---

## 2. Domain model

The unit of work is a **Fact** (existing `.facts` entry). SP1 adds a **VerificationRecord**
attached to a fact at promotion time — an extension of the Tier-5 evidence block.

```ts
// domain/types.ts  (pure, no I/O)
type Lifecycle = "draft" | "spec" | "implemented";
type Verdict   = "pass" | "fail" | "needs-human-review";

interface Fact {
  id: string;            // stable short-hash (av/facts)
  label: string;         // the claim
  command?: string;      // execution-grounding cmd (layer C)
  specRef?: string;      // openspec/specs/** clause (layer A)
  lifecycle: Lifecycle;
  tags: string[];
}

interface LayerResult {
  layer: "A"|"B"|"C"|"D"|"E"|"F"|"G"|"H";
  verdict: Verdict;
  score?: number;        // e.g. consistency_score, mutation_score, confidence_score
  reason: string;        // human-readable, precise (e.g. "symbol foo not found in module bar")
  evidence?: string;     // command output / mutant log / judge transcript ref
}

interface VerificationRecord {
  factId: string;
  implHash: string;      // git blob/commit hash of the impl at claim time (layer H)
  testHash: string;      // hash of the covering test (layer H)
  results: LayerResult[];
  overall: Verdict;      // pass ⟺ all required layers pass; else fail | needs-human-review
  promotedBy?: string;   // "local-promote" | "facts-bot[bot]" (layer H trust boundary)
  at: number;
}
```

**Overall verdict rule:** `pass` iff every *required* layer returns `pass`. If any required
layer returns `fail` → `fail`. If no `fail` but any layer returns `needs-human-review` (e.g.
low confidence, low consistency) → `needs-human-review`. A `needs-human-review` fact is **never**
auto-promoted to `@implemented`; it surfaces to the orchestrator. This is DOD-2 ("knows it
hallucinated") realized as a state, not a hope.

---

## 3. The pipeline & the port

```
verifyFact(fact, diff, ctx) ─┐
                             │  ordered, short-circuit on hard fail
   A specRef resolves? ──────┤  (cheap, deterministic)
   B test-first honored? ────┤
   C command exits 0? ───────┤  ← strongest grounding
   D symbols/APIs real? ─────┤  ← tsc/go/rust + RAG
   E spec↔impl round-trip? ──┤  ← LLM adapter
   F confidence ≥ τ? ────────┤  ← logprobs/ensemble adapter (graceful)
   G test meaningful (mutants killed) + judge jury? ─┤
   H impl/test hashed, bot-signed? ──────────────────┘
                             └─► VerificationRecord{ overall }
```

Each layer implements one port so layers are independently testable and swappable:

```ts
interface LayerVerifier {
  layer: LayerResult["layer"];
  required: boolean;                 // required layers gate the overall verdict
  verify(fact: Fact, diff: Diff, ctx: VerifyCtx): Promise<LayerResult>;
}
```

`VerifyCtx` injects all I/O adapters (type-checkers, LLM client, mutation runner, git) so the
pipeline core is pure and unit-testable with fakes. Adapters live in `infrastructure/`.

---

## 4. The eight layers (component responsibilities)

| Layer | Responsibility | Adapter(s) | Required | Output signal |
|---|---|---|---|---|
| **A** spec-provenance | fact carries a resolvable `specRef` to an `openspec/specs/**` clause; else reject (ReqToCode "orphan code fails") | filesystem | yes | pass/fail |
| **B** test-first | a failing test for this fact existed *before* the impl (git order + tdd-guard signal) | git, tdd-guard state | yes | pass/fail |
| **C** execution-grounding | `fact.command` exists and exits 0; command points at a real file/symbol (no dangling) | shell, fs | yes | pass/fail |
| **D** symbol/API-verify | every changed external symbol resolves in the real type system; imports exist (anti-slopsquat); new API signatures confirmed vs docs before accept | `tsc`/`go vet`/`rust-analyzer`; context7/docs-rs/narsil | yes | pass/fail + reason |
| **E** round-trip | NL(spec) ↔ NL(impl-summary) Test-Output-Match (IdentityChain); declarable metamorphic relations hold | LLM client | yes | `consistency_score`; below τ→needs-review |
| **F** confidence/abstention | uncertainty signal (logprob entropy / ensemble disagreement / semantic-entropy proxy); calibrated `confidence_score`; low→abstain | executor logprobs or LLM client | yes (graceful) | `confidence_score`; below τ→needs-review |
| **G** judge+mutation | test kills ≥1 injected mutant (not trivial/over-fit); cross-model jury rubric: meaningful test? satisfies requirement? over-fit? | mutation runner (Stryker/go-mutesting/cargo-mutants); LLM jury | yes | `mutation_score` + jury verdict |
| **H** tamper-evidence | bind `implHash`+`testHash` at claimed commit; only `facts-bot[bot]` may write canonical `@implemented` on protected branch; hash-chain to prior | git, Tier-5 CI bot | yes | pass/fail (trust boundary) |

**Layer ordering rationale:** A–C are cheap + deterministic and catch the majority of failures
with zero LLM spend (research: execution grounding is the single most reliable signal). D adds
type-truth (also cheap, local tooling). E–G spend LLM/compute only on impls that already passed
the deterministic gate. H is the final signing boundary.

---

## 5. Error handling

Three error classes (per Gentleman book §production):
- **Execution errors** (adapter/timeout/tool down): retry bounded (≤3) w/ backoff; if a required
  layer's adapter is unavailable → `needs-human-review` (never silent pass), surfaced with reason.
- **Semantic errors** (technically valid but wrong): this is exactly what D/E/G exist to catch;
  they return `fail` with a precise reason, not an exception.
- **Verification ambiguity** (low confidence/consistency): → `needs-human-review`, not `fail`.

No layer throws to abort the pipeline; each returns a `LayerResult`. The pipeline aggregates.

---

## 6. Testing strategy (how we TDD the verifier itself)

Layered, per the book's prescription:
- **Domain unit tests (100% deterministic, no AI):** the pipeline aggregation logic (verdict
  rules, short-circuit, required-vs-optional), and each layer's pure logic with **faked adapters**
  (e.g. a fake type-checker that reports symbol X missing → D returns fail with that reason).
- **Adapter contract tests:** the real `tsc`/`go`/`rust-analyzer` adapters against tiny fixtures
  (a file with a known-missing symbol must be reported missing).
- **Layer integration tests:** one real end-to-end per layer on a sample fact.
- **Meta-test (red-green of the gate):** a deliberately-hallucinated diff (calls a non-existent
  fn) MUST be rejected by D; a trivially-passing test MUST be rejected by G; a low-confidence
  generation MUST route to `needs-human-review` by F. These are the DOD-1/2/3 regression tests.

Every layer is built test-first under tdd-guard strict. Build order follows Master Timeline
§4: FS-0 → A → B → C → D → E → F → G → H → SP1.Z.

---

## 7. Ports & adapters (infra-agnostic boundary)

`domain/` (types, pipeline, layer logic — pure) · `application/` (the verify use-case, the
promotion orchestration) · `infrastructure/` adapters: `TypeChecker` (tsc/go/rust),
`DocVerifier` (context7/docs-rs/narsil), `LlmClient` (stub now → SP2 proxy later),
`MutationRunner` (Stryker/go-mutesting/cargo-mutants), `Git`, `FactsLedger` (wraps
`facts:stage/promote/demote` — never hand-edits). This keeps SP1 swappable and matches the
Clean-Architecture mandate.

---

## 8. Scope boundaries (YAGNI for SP1 v1)

**In:** the 8-layer pipeline, the verdict aggregation, the `VerificationRecord` schema, real
adapters for A/B/C/D and at least a stub+1-real path for E/F/G, the meta-tests, wiring into the
existing Tier-5 promotion so the gate runs on `facts:promote`.

**Out (later sub-projects / iterations):** porting the ledger to Go/Rust (OD-1 revisit);
full cross-model jury fleet (G can start with a single judge + mutation, add jury later);
calibration dataset for F's τ (start with a conservative default τ + ensemble fallback); the
TUI visualization of provenance (SP4); driving real free executors (SP3).

---

## 9. Definition of done for SP1

Maps to Master Timeline: all `FS-A.*`…`FS-H.*` green, plus `FS-Z`:
- DOD-1: a faked/hallucinated `@implemented` is impossible (D rejects invented symbols; H rejects
  non-bot signer).
- DOD-2: uncertainty → `needs-human-review` state, never a silent pass (F + the aggregation rule).
- DOD-3: every fact's test is mutation-proven (G kills ≥1 mutant; trivial tests rejected).
- Independent subagent review APPROVE + `verification-before-completion`.

---

## 10. Open questions (resolve during FS-0)

- **Q1:** Does SP1 run as part of `facts:promote` (local gate) AND `ci-promote-facts.ts` (bot
  gate), or only the latter? *Lean:* both — local runs A–G as advisory, the CI bot re-runs A–H
  as the authoritative trust boundary (mirrors Tier-5's local-vs-CI split).
- **Q2:** E/F/G need an `LlmClient`. Before SP2's proxy exists, do we stub (deterministic fake
  for tests) + allow a real adapter pointed at any OpenAI-compatible endpoint? *Lean:* yes —
  inject the client; tests use the fake; a thin real adapter is a few lines.
- **Q3:** Mutation testing per-language tooling install order — start with TS (Stryker) since the
  gate code itself is TS, add Go/Rust runners when SP1 verifies non-TS facts. *Lean:* TS-first.
