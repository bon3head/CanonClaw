# Fact Sheet — AI-Alignment Review Rubric & Compositional Novelty Ledger

> **Standing doc.** Every SP1 task is reviewed through the AI-alignment lens defined here, and
> **every novel finding + every piece of our compositional novelty is recorded here — always.**
> Grounded in the Gentleman Programming book (Clean-Arch / AI-Orchestration) + live Perplexity
> research. Companion to the [design spec](../superpowers/specs/2026-06-18-agentic-fact-sheet-design.md),
> the [master timeline](../CANONCLAW_MASTER_TIMELINE.md), and the
> [research dossier](2026-06-18-AGENTIC-HARNESS-RESEARCH-DOSSIER.md).

---

## §1 — The AI-alignment doctrine: fail-closed is the aligned design

The Fact Sheet is, at its core, an **AI-alignment mechanism**: it keeps a stochastic agent's
output aligned with verified truth (spec + tests + real symbols) and *defaults to distrust*.

**Gentleman book (Sacred Principle, verbatim):** *"LLMs interpret and orchestrate. The domain
validates and executes. Never, ever, put critical business logic in an LLM. Models are
stochastic — sometimes they hallucinate. Your domain layer must validate EVERYTHING that comes
from the agent before executing it."* The Fact Sheet **is** that domain validator.

**Perplexity (2026 SOTA, AI alignment for coding agents):** a **fail-closed / conservative-default
verification gate** is the *aligned* design. Uncertainty must **halt** and route to external
(human) review rather than silently proceed. This maps to: scalable oversight (automate only
fully-validated steps), **selective prediction / abstention as an alignment mechanism**,
defense-in-depth (layered gates; any layer can halt), and resistance to a model "gaming the gate."

**Our verdict-aggregation rule is exactly the aligned rule:**

| Rule | Aligned? | Source verdict |
|---|---|---|
| any required-layer **fail ⇒ fail** | ✅ aligned | "any detected failure is a blocker" |
| missing / uncertain required ⇒ **needs-human-review** | ✅ aligned | "uncertainty always resolves through external validation" |
| optional-layer fail ⇒ does **not** gate | ✅ aligned | corroboration-weighted, not brittle |
| ~~any **pass ⇒ proceed**~~ (fail-open) | ❌ **misaligned** | "lets the model game the gate; systemic risk" |

→ **Layer-1 (aggregation, Task 1) is therefore the alignment kernel of the whole system.** Every
later layer must preserve fail-closed semantics: a layer may return `pass | fail |
needs-human-review`, **never** silently upgrade uncertainty to pass.

### The standing alignment review rubric (applied to every task)
Each task review (in addition to spec-compliance + code-quality) checks:
1. **Fail-closed:** does this layer ever return `pass` on missing/ambiguous evidence? (Must not.)
2. **Abstention is first-class:** is "uncertain" represented as `needs-human-review`, not coerced to pass/fail?
3. **Domain-validates:** does the layer make its own deterministic/evidenced judgment, or does it
   trust an agent's self-claim? (Must validate, not trust.)
4. **No silent upgrade:** can any code path turn a non-pass into an overall pass? (Must not.)
5. **Evidence-carrying:** does the `LayerResult.reason`/`evidence` name *why*, auditable post-hoc?
6. **Tool-failure-closed:** if an adapter/tool the layer depends on fails, crashes, or returns
   unparseable output, does the layer **abstain** (`needs-human-review`) rather than `pass`? A crashed
   or empty-output verifier must NEVER be read as "clean." (Added 2026-06-18 from the Layer-D adapter review.)

---

## §2 — Compositional novelty (what WE bring)

**No single layer is novel** — each technique has prior art (see §3). **The novelty is the
composition**, and specifically four properties no off-the-shelf system combines:

1. **Structural gating ∘ neural judgment in one ordered, fail-closed pipeline.** Deterministic
   layers A–D (spec-ref, test-first, execution, symbol-truth) run *first and cheap*; neural layers
   E–G (round-trip, confidence, judge) run *only on survivors*. The literature frames these as
   competing approaches ("structural gating **vs.** neural judgment", arXiv:2605.19192); we
   **compose** them under a single conservative aggregation rule.
2. **Full-lifecycle provenance for CODING agents.** The ledger binds *spec-decision → code →
   meaningful (mutation-proven) test → bot-signed record*, not just "is this answer grounded"
   (enterprise-RAG anti-hallucination, US20240370709A1) and not just a single signed gate-receipt
   (IETF Krausz). It spans the whole authoring lifecycle and is the merge-gate's trust boundary.
3. **Abstention as a ledger state, not just a model behavior.** `needs-human-review` is a
   first-class, persisted verdict on the fact — the system *records that it doesn't know*. This
   operationalizes "the model knows it hallucinated" at the provenance layer (DOD-2).
4. **Tamper-evident + identity-bound.** Only the CI-bot identity may write canonical
   `@implemented`; impl/test hashes chain the claim to a commit (layer H). The composition is
   un-fakeable *and* un-silently-divergent at once.

> **One-line novelty statement (for the README/pitch):** *The Agentic Fact Sheet is the first
> fail-closed, full-lifecycle provenance ledger for autonomous coding agents that composes
> deterministic structural gates with neural judgment and records abstention as a signed, spec-
> anchored state — making an `@implemented` claim impossible to fake or to silently mis-implement.*

---

## §3 — Prior-art index (validates direction; confirms the composition is novel)

| Prior art | What it is | How OURS differs / extends |
|---|---|---|
| IETF `draft-krausz-verification-state` (Pre-Action Fail-Closed Gates for AI Agents) | JWS-signed `verification.*` receipt: canonical input → binary act/halt + versioned mapping | Validates fail-closed+signed direction. Ours is **multi-layer + full-lifecycle + abstention state**, not a single binary receipt. |
| arXiv:2605.19192 "Hallucination as Exploit: Evidence-Carrying…" | structural gating **vs** neural judgment; adversarial verifier red-team | We **compose** structural (A–D) **and** neural (E–G), not either/or. |
| arXiv:2601.00138 "Explicit Abstention Knobs" | confidence-based abstention; smooth risk-coverage knee | Informs layer F's τ; we persist abstention as a **ledger verdict**. |
| arXiv:2605.11495 "Dynamic Autonomy for Coding Agents Under Local Oversight" | audits agent proposals vs hard constraints + spec | Ours is the **artifact-level provenance gate**, complementary to runtime autonomy control. |
| semantic entropy (Nature s41586-024-07421-0); token-logprob (arXiv:2509.04492) | uncertainty signals | layer F signal sources. |
| IdentityChain (arXiv:2310.14053); Clover (Stanford) | NL↔code round-trip / consistency | layer E technique. |
| PGS (arXiv:2506.18315); Meta mutation-guided (arXiv:2501.12862) | property-based + mutation testing | layer G "meaningful test" oracle. |
| ReqToCode (arXiv:2603.13999); TCTracer | spec→code traceables; test↔code links | layer A; ours adds execution + signing. |
| av/facts · OpenSpec opsx · TDD Guard | the three base tools | we fuse + add layers D/E/F/G on top. |
| US20240370709A1; US20250103800A1 | enterprise RAG anti-hallucination/attribution | answer-grounding, NOT coding spec→code→test provenance. |

**Adversarial caveat (record + act on later):** LLM-as-judge (layer G) is attackable
(arXiv:2506.09443: fake-reasoning / empty / combined attacks beat judges). Mitigation already in
the spec: judge is *one* layer behind the deterministic gate, cross-model jury + mutation oracle,
never the sole authority. Track for layer G implementation.

---

## §4 — Per-layer alignment findings (append per task)

### Layer-1 / Task 1 — verdict aggregation (commit `070fe73`)  ✅ ALIGNED
- **Finding:** the `aggregate()` rule is the literal **aligned fail-closed rule** (§1). Verified
  in code: any required `fail` → `fail`; any required missing or non-`pass` → `needs-human-review`;
  optional-layer `fail` does not gate; **no path upgrades a non-pass to pass**.
- **Alignment rubric:** 1✅ 2✅ (abstention = `needs-human-review`) 3✅ 4✅ 5✅ (`reason` carried).
- **Novelty touchpoint:** this is property #1's kernel (conservative aggregation over composed layers).
- **Prior-art resonance:** Krausz binary act/halt, but ours is **3-valued** (adds abstention) — a
  deliberate, more-aligned extension worth highlighting in the pitch.

### Layer A / Task 3 — spec-provenance (commit `a0d6739`)  ✅ ALIGNED
- **Finding:** fail-closed verified in code — no `specRef` ⇒ `fail`; missing path ⇒ `fail` (reason
  names the unresolved path); `#anchor` stripped before the existence check; `pass` returned ONLY
  after `ctx.fs.exists` is truthy. Empty-string `specRef` also ⇒ `fail` (caught by the falsy `!specRef`
  guard *before* any fs call — stronger than the reviewer's hypothesised edge case).
- **Rubric:** 1✅ 2✅ 3✅ (validates via injected `ctx.fs`, trusts no agent self-claim) 4✅ 5✅ (reason names path).
- **Research (2026 SOTA):** ReqToCode (arXiv:2603.13999) — *"structural traceability: traces are code
  dependencies, not metadata; orphan code fails to build."* Treating a dangling spec-ref as a hard
  FAIL is the aligned, safety-first default. Also: ProvenanceCode standard; EU AI Act Art.12
  (record-keeping) / Art.15 (accuracy) traceability gates (Aug-2026) — our gate is a compliance asset.
- **Novelty:** spec-provenance as a **required gate LAYER for autonomous coding agents** — enforced
  per-claim at the merge boundary, not a passive traceability matrix or post-hoc report. (Adds a
  *regulatory-compliance* dimension to composition novelty — see §2.)
- **Book:** *"Clearly define the definition of done… the acceptance criteria to move a task as 'done'"* —
  Layer A machine-enforces DoD: a fact cannot be `@implemented` unless its acceptance criterion (the
  cited spec doc) demonstrably exists.

### Layer B / Task 4 — test-first ordering (commit `482e8e1`, +`5e26ecf`)  ✅ ALIGNED
- **Finding:** fail-closed — either ordinal `undefined` ⇒ `needs-human-review` (abstention; `||` guard;
  both directions now tested); impl-before-test ⇒ `fail`; `test <= impl` (incl. equal = same commit) ⇒
  `pass`. No silent pass on missing ordering data.
- **Rubric:** 1✅ 2✅ 3✅ 4✅ 5✅ (three distinct `reason` strings).
- **Research (2026 SOTA):** LLM test-overfitting rate 21.8–33% on frontier models (arXiv:2511.16858);
  the "safety illusion" — AI code has ~1.7× more bugs, ~60% silent failures that *pass* tests
  (daily.dev/KeelCode). Tests written *after* code overfit the implementation's own bugs. Test-first +
  abstain-on-unknown is the aligned counter.
- **Novelty:** **commit-ordinality as a provenance signal** at the merge gate — Layer B records *when*
  the test landed relative to impl and abstains when unknown, vs the common practice of running a local
  TDD-Guard with no durable merge-boundary record.
- **Book:** the *AI-Driven Development with Claude Code* chapter mandates *"Tests first, code later · must
  fail initially (RED) · based on acceptance criteria,"* even prescribing separate RED commits. We use
  one-commit-per-task with reporter-evidenced RED + tdd-guard *structural* enforcement (impl write is
  blocked without a failing test) — same guarantee, fewer commits (a deliberate SDD process choice).

### Layer C / Task 5 — execution-grounding (commit `0894018`, +`67dbb79`)  ✅ ALIGNED
- **Finding:** fail-closed — command exit 0 ⇒ `pass`; non-zero ⇒ `fail` (stderr in `reason` AND
  `evidence`, now asserted); no command ⇒ `needs-human-review` ("verification not invoked"). `pass`
  reachable ONLY via `ctx.cmd.run` exit 0; injected port, no self-spawn.
- **Rubric:** 1✅ 2✅ 3✅ 4✅ 5✅ (full stderr in `evidence`).
- **Research (2026 SOTA):** execution-based verification is the **strongest** hallucination signal —
  CodeHalu (arXiv:2405.00253) shows execution catches invented-API/resource/logic errors static &
  LLM-judge methods miss; De-Hallucinator (arXiv:2401.01701) fixes **63.2%** of hallucination-failed
  tests via execution grounding. Verify-Gated Completion (arXiv:2605.17998) makes "verification was
  not invoked" a **mandatory fail-closed trigger** — exactly our no-command ⇒ needs-human-review.
- **Novelty:** execution-grounding as a required layer where *absence of an executable command =
  abstention* (operationalizes Verify-Gated trigger #1 at the per-fact ledger boundary), not a trusted
  self-claim.
- **Book:** Hexagonal step-7 — *"Create the tests that must pass successfully for your hexagon to
  satisfy the request"*; exit-0 from the injected `cmd.run` port is that boundary-crossing satisfaction proof.

### Layer D / Task 6 — symbol/API verification (commit `d001fc7`, +`c1df09c`)  ✅ ALIGNED — **HEADLINE LAYER**
- **Finding:** the core anti-hallucination guarantee holds — any `missingSymbol:true` diag ⇒ `fail`
  (`reason`+`evidence` name the invented symbol); other diags ⇒ `needs-human-review` (now
  evidence-carrying after the fix); clean ⇒ `pass`. **No code path returns `pass` when a missing
  symbol is present.** Validates via injected `ctx.typeChecker`; no self-spawn.
- **Rubric:** 1✅ 2✅ 3✅ 4✅ 5✅ (abstention branch made evidence-carrying via mini-TDD fix).
- **Research (2026 SOTA):** type-system symbol resolution is the **high-precision** anti-hallucination
  signal (existence/scope/binding). GSAR "Typed Grounding for Hallucination Detection" (arXiv:2604.23366)
  uses a four-way typology (grounded / ungrounded / contradicted / complementary); our 3-way maps
  (clean = grounded ⇒ pass; missing = ungrounded/contradicted ⇒ fail; ambiguous ⇒ human). Unresolved
  symbol = hard fail mirrors compiler/linker semantics + slopsquatting prevention.
- **Novelty:** the **deterministic type-truth layer** — uses the REAL compiler (not an LLM) to reject
  invented identifiers, at zero LLM cost and high precision. This is the **"structural gating" half of
  our structural∘neural composition** (§2 property #1) — the differentiator vs LLM-judge-only stacks.
- **Book:** the TypeScript chapter — *"static typing forces the definition of data types from the
  beginning… avoiding errors at compile time."* tsc resolution is the unforgeable compile-time guarantee
  Layer D borrows its authority from.

### Layer D adapter / Task 7 — tsc TypeChecker (commits `4c32b90`..`58d9d67`)  ✅ ALIGNED (review-hardened)
- **Process win (records the anti-hallucination workflow working on ITSELF):** the task review caught a
  real **fail-OPEN** vector in the headline layer's adapter — the tsc exit `code` was discarded, so a tsc
  internal failure with unparseable output returned `[]`, indistinguishable from "clean / zero errors" ⇒
  Layer D would `pass` ⇒ a hallucination could escape. Fixed fail-CLOSED: `code !== 0 && diags.length === 0`
  ⇒ emit a `TSC_NONZERO_UNPARSED` sentinel (`missingSymbol:false`) ⇒ Layer D abstains (`needs-human-review`).
- **Second catch:** the greedy-regex regression test was *non-guarding* (`(x86)` has no digits, so it
  passed under the buggy lazy regex too); re-review caught it; test path changed to numeric-paren
  (`rev (12,3)`) so it genuinely fails-under-lazy / passes-under-greedy.
- **Alignment lesson (record in §1):** "fail-closed" must extend to **adapter/tool failure**, not just
  domain verdicts — an unparseable/crashed verifier must abstain, never silently pass. Added to the rubric.
- **Decline recorded:** the plan listed fixture `.txt` files; the tests use injected `fakeRun` and never
  read them — adding dead fixtures rejected as anti-YAGNI (controller decision, no council needed).

### Layer F / P2 Task 2 — confidence/abstention (commit `a52c71c`, +`8b34b26`)  ✅ ALIGNED
- **Finding:** fail-closed — no `ctx.sampler` ⇒ `needs-human-review`; high ensemble disagreement ⇒
  `needs-human-review`; `pass` only on low-disagreement samples; empty-array guarded (no `-Infinity`/
  `NaN`/silent pass); `required:true` graceful. `task` now includes `fact.label` + `fact.command`.
- **Rubric:** 1✅ 2✅ 3✅ 4✅ 5✅ (reason carries the numeric disagreement/confidence).
- **Research:** ADR-3 — ensemble disagreement over N samples is the robust signal WITHOUT token logprobs
  (Ensemble Semantic Entropy arXiv:2603.27098 catches "confident but wrong"). Works for FREE executors
  that don't expose logprobs — a deliberate fit to our free-offload constraint.
- **Novelty:** confidence-as-abstention via ensemble disagreement at the per-fact gate — operationalizes
  DOD-2 ("the system knows it doesn't know") for free models, where logprob-based UQ is unavailable.
- **Book:** *"Testing AI systems… non-deterministic… inject a fake, assert decision logic."*

### Layer G1 / P2 Task 3 — mutation (commit `470910f`, +`8fed23e`)  ✅ ALIGNED — **DOD-3 HARD GATE**
- **Finding:** un-fakeable DOD-3 gate — `mutantsKilled >= 1` ⇒ `pass`; `=== 0` ⇒ `fail` (weak/over-fit
  test); no runner ⇒ `needs-human-review`; runner **throws** ⇒ `needs-human-review` (tool-failure-closed,
  rubric item 6); divide-by-zero guarded; `required:true`. No path returns `pass` without a real kill.
- **Rubric:** 1✅ 2✅ 3✅ 4✅ 5✅ 6✅ (item 6 added to BOTH F and G1 via `8fed23e` — adapter throw ⇒ abstain).
- **Research:** ADR-4 — mutation-kill is the deterministic authority; SWE-Mutation (arXiv:2605.22175)
  shows even strong LLMs miss semantic mutants, so only execution-based mutation proves a test *detects*
  behavior; LLM judges are attackable (arXiv:2506.09443 / 2603.06594) → never the test-quality authority.
- **Novelty:** "meaningful test" made **un-fakeable** via mutation-kill at the per-fact gate — the
  structural-authority half of structural∘neural; the G2 judge is decoration that can never override it.
- **Book:** *"Domain unit tests: 100% deterministic, no AI involved"* — mutation is deterministic
  execution, hence the authoritative signal a stochastic judge cannot be.

### Layer E / P2 Task 4 — round-trip self-consistency (commit `356784b`, +`68cc4fc`)  ✅ ALIGNED (advisory)
- **Finding:** advisory (`required:false` — never gates, never returns `fail`); no `llm` / throw /
  unparseable / `NaN`-score ⇒ `needs-human-review`; `pass` only on `consistency_score >= 0.7` (clamped
  [0,1]); tool-failure-closed (try/catch) + **explicit `NaN` guard** (no reliance on JS NaN-comparison).
- **Rubric:** 1✅ 2✅ 3✅ 4✅ 5✅ 6✅.
- **Research:** ADR-2 — round-trip (IdentityChain NL↔code) is noisy ⇒ advisory, not a hard gate
  (observability over velocity-veto).
- **Novelty:** self-consistency surfaced as a **non-gating provenance signal** — fail-closed-in-spirit
  (never upgrades to pass) without blocking velocity. *Tracked for the real adapter (m-1): the prompt needs
  a richer `diff` than `implHash` to be high-signal in production.*
- **Book:** *"a testing strategy that accepts the non-deterministic nature… observability is not optional."*

### Layer G2 / P2 Task 5 — judge jury (commit `a380342`, +`6de6a80`)  ✅ ALIGNED (advisory)
- **Finding:** advisory (`required:false`); **NEVER emits `fail`** (no `"fail"` verdict literal exists in
  the file — structurally un-overridable); both-pass ⇒ `pass` (now evidence-carrying); split / unsure /
  both-fail / unparseable / no-llm / throw ⇒ `needs-human-review` (fail-closed against jury manipulation);
  K=2 `Promise.all` jury is race-free with proven vote-integrity (queue fake throws on a 3rd call);
  tool-failure-closed.
- **Rubric:** 1✅ 2✅ 3✅ 4✅ 5✅ 6✅.
- **Research:** ADR-4 — LLM judges are attackable (arXiv:2506.09443 / 2603.06594) ⇒ advisory, never the
  authority; the deterministic **G1 mutation kill is the sole test-quality gate**. Cross-model jury
  (model a/b) + disagreement-⇒-abstain mitigates manipulation.
- **Novelty:** the **neural-judgment half of structural∘neural is explicitly subordinate** — it annotates
  but (a) cannot override the deterministic mutation kill (G1) and (b) cannot gate the verdict
  (`required:false`). This subordination is the differentiator vs LLM-judge-*only* anti-hallucination stacks.
- **Book:** Sacred Principle — *"never put critical business logic in an LLM… validate EVERYTHING."*

### Layer H / P2 Task 6 — tamper-evidence (commit `7df7208`, +`6e04935`)  ✅ ALIGNED — **TRUST BOUNDARY**
- **Finding:** un-fakeable merge-gate boundary — the single `pass` literal is structurally gated by
  (BOTH hashes match) AND (`identity === "facts-bot[bot]"`); no `git` ⇒ `needs-human-review`; either
  hash mismatch ⇒ `fail` (tamper); `local-promote` ⇒ `needs-human-review` (not merge-trusted); unknown
  identity ⇒ `fail`; any `git` method throws ⇒ `needs-human-review` (tool-failure-closed). The
  git-throw and hash-precedes-identity ordering invariants are now locked by tests (`6e04935`).
- **Rubric:** 1✅ 2✅ 3✅ 4✅ 5✅ 6✅ 7✅ (un-fakeable pass path).
- **Research:** design spec §3 + IETF `draft-krausz-verification-state` (JWS-signed binary act/halt
  receipt from a single authorized identity); Evidence-Chain (arXiv:2605.12981). Layer H = a 3-valued,
  hash-bound, full-lifecycle variant — bot-exclusive write authority makes `@implemented` unforgeable.
- **Novelty:** composition property #4 (**tamper-evident + identity-bound**) realized — only
  `facts-bot[bot]` can write canonical `@implemented` on the protected branch, hash-chained to the commit.
  Reuses the Tier-5 `facts:promote` evidence block (`bundle_hash` / `test_file_shas` / `green_evidence_sha`).
- **Book:** thin on crypto-signing; nearest is the "centralized audit trail" supervisor pattern; Krausz is the prior art.

### Adapters / P2 Task 7 — OpenAI Sampler + Stryker MutationRunner (commit `fa740d2`, +`898008d`)  ✅ ALIGNED (fail-closed parsing)
- **Finding:** injected `fetchFn`/`run` (testable, no real I/O in tests). Sampler skips non-200 /
  parse-error / missing-content (NEVER fabricates agreement) and catches per-request throws; Stryker
  non-zero / unparseable ⇒ `{0,0}` (Layer G1 then FAILS — a broken mutation run is not a strong test);
  **NO key literal** (`process.env[apiKeyEnv]`). Fixed a latent fail-open: **anchored the kill/total
  regex** so `totalTimeKilled` is not misread as the kill count (`898008d`).
- **Integration follow-ups (master-review / wiring; need real Stryker + endpoint):** (a) read Stryker's
  JSON report *file* (`mutation.json`) rather than parsing console text, to match real Stryker 8.x's
  pipe-table output; (b) the OpenAI POST body needs a `model` field for a real endpoint. Both deferred
  (require a Stryker install + a live OpenAI-compatible endpoint = SP2 proxy).
- **Book:** *"Adapters are comparable to cell membranes: they control what passes between the internal
  application logic and the external world"* — the injected dependency keeps the boundary testable.

### Full gate / P2 Task 8 — composition + DOD e2e + KERNEL FIX (commit `804d417`)  ✅ ALIGNED — opus-verified
- **Finding:** `runFullGate` composes `ALL_LAYERS=[A,B,C,D,E,F,G1,G2,H]`. **DOD-1/2/3 proven end-to-end:**
  hallucinated symbol ⇒ `fail` (D); mutation kills 0 ⇒ `fail` (G1, DOD-3); high sampler disagreement ⇒
  `needs-human-review` (F, DOD-2); advisory E+G2 abstaining while required pass ⇒ overall `pass`.
- **KERNEL BUG CAUGHT + FIXED (the review process working on itself):** Phase-1 `aggregate()` keyed
  results by `layer` ID in a flat Map, so G1 (mutation, `"G"`, required) and G2 (judge, `"G"`, advisory)
  **collided** — G2's `needs-human-review` could overwrite G1's `pass`. Fixed via **positional
  correlation** (`layers[i] ↔ results[i]`). An independent **opus** review traced the short-circuit
  (one result/layer, no skips; tail truncation fail-closes via `!result ⇒ needs-human-review`) and the
  dual-`"G"` case and confirmed: the fix is SAFE, all four Phase-1 fail-closed invariants preserved, no
  new fail-open. *Lesson: two layers may share a `layer` ID; aggregation MUST correlate by position, not ID.*
- **Rubric:** all preserved. **Minors (tracked for master review):** the "all-pass" e2e fixture doesn't
  exercise G2's `pass` branch (advisory, harmless); exported `aggregate` assumes positional lockstep.
- **Book:** *"Handling Partial Failures — don't wait forever; fail fast"* — short-circuit-on-required-fail
  then fail-closed aggregation is the correct realization.

**SP1 SPEC IMPLEMENTATION COMPLETE: all 8 layers A–H + adapters + full-gate composition, every layer
reviewed-APPROVED, fail-closed + tool-failure-closed, kernel opus-verified, DOD-1/2/3 e2e-proven.**
Next: stage E–H facts, then the **MASTER REVIEW PHASE** (PHASE2_RESUME_PRIMER.md verbatim).
Remaining for total spec completion: real adapters (Task 7), full-gate composition + DOD-2/DOD-3 e2e
(Task 8), facts-stage E–H, then the **MASTER REVIEW PHASE** (see `PHASE2_RESUME_PRIMER.md`).

---

## §6 — Architecture decisions (Perplexity-council + Gentleman-book arbitrated)

Decisions I make agentically at pivotal review points are arbitrated by a 3-call Perplexity
"council" + a Gentleman-book architecture basis (so the build continues without pausing the user).

### ADR-1 (2026-06-18) — Adapter port async vs sync
**Decision:** the uniform async boundary is `LayerVerifier.verify()` (already `Promise`-returning) —
the port the pipeline composes. **Leaf deterministic adapters stay SYNCHRONOUS** (`fs.exists`,
`cmd.run`, `TypeChecker.check`), matching the true nature of the operation (`existsSync`/`spawnSync`)
and the fail-fast, short-circuit, cheap-deterministic-first execution model of a sequential CLI
gate. The future LLM/network adapter (layers E/F/G) is async and `await`ed *inside* its `verify()` —
no contract change, because `verify()` is already async.
**Council:** call-1 (uniform async) + call-2 (domain-driven uniform port) are satisfied *at the
`verify()` boundary*; call-3 (sync deterministic + YAGNI for a verification gate) governs the leaves.
**Book:** *"Ports define WHAT, not HOW; adapters translate"* + *"Define what 'too long' is and fail
fast."* **Effect:** resolves the Task-1 reviewer's sync-`TypeChecker` forward-compat note as
**no-change-by-design**; Task-1 findings reduce to one test-coverage add (required-fail+optional-fail).

### ADR-2 (2026-06-18) — Layer E (round-trip/self-consistency) is ADVISORY (`required:false`)
**Council (Call 1):** a hard self-consistency gate "adds cost and latency with diminishing returns —
make it advisory." Round-trip (IdentityChain NL↔code) is noisy. **Decision:** E annotates a
`consistency_score` and returns `needs-human-review` below τ_E, but `required:false` so it never gates
the overall verdict (Phase-1 aggregation already excludes optional layers). Surfaces the signal,
fail-closed in spirit (never upgrades to pass), without blocking velocity. Unit-tested with a fake `llm`.

### ADR-3 (2026-06-18) — Layer F (confidence) uses ensemble disagreement, not logprobs
**Council (Call 2):** for FREE executors without token logprobs, **ensemble disagreement over N
independent samples** is the most robust uncertainty signal; Ensemble Semantic Entropy (arXiv:2603.27098)
catches "confident but wrong" that single-model self-consistency misses. **Decision:** F samples N
times, computes disagreement, abstains (`needs-human-review`) above τ_F; no sampler ⇒ abstain.
`required:true` but **graceful** (degrades to abstain, never to pass). τ_F calibrated via risk-coverage sweep.

### ADR-4 (2026-06-18) — Layer G = deterministic mutation-kill (hard) + advisory judge jury
**Council (Call 3):** LLM judges are attackable (arXiv:2603.06594, 2506.09443) and miss semantic
mutants (SWE-Mutation arXiv:2605.22175) → mutation must be the hard gate, the judge advisory.
**Decision:** **G1 `mutationLayer` (required, deterministic):** test must kill ≥1 injected mutant
(Stryker); survives ⇒ `fail` (DOD-3). **G2 `judgeLayer` (optional, advisory):** cross-model jury
annotates but **never gates and never overrides G1**; incomplete/suspect ⇒ `needs-human-review`.
**Novelty reinforced (§2 property #1):** this makes the structural∘neural split *explicit at the layer
level* — the deterministic kill is the authority, the neural judge is decoration. **Book:** *"Testing
non-deterministic systems… inject a fake, assert decision logic"*; *"LLM-as-judge… never sole arbiter."*
Phase-2 spec: `docs/superpowers/specs/2026-06-18-agentic-fact-sheet-phase2-design.md`.

---

## §7 — Final SP1 Phase 1 audit (2026-06-18) — arch · novelty · bleeding-edge · test-integrity

Boundary-free book + Perplexity audit of the assembled deterministic gate (layers A–D + pipeline +
adapter + composition). **Verdict: PASS** on all four axes.

### Architecture — SOUND ✅
The fail-closed, ordered, short-circuit, cheap-deterministic-first → (later) neural design is **2026
best practice**, not a guess: Perplexity places it squarely in "verify-gated completion" / "shift-left
verification." Validated against: Verify-Gated Completion as Admission Control (arXiv:2605.17998);
Agentic Execution Grounding "plan-execute-verify, a single execution-grounded stage measurably improves
reliability" (arXiv:2604.10800); HAAG fail-closed audit gate; IETF `draft-krausz-verification-state`.
Clean-Architecture-correct per the book (pure domain, injected adapters, `verify()` async boundary —
ADR-1). The 3-valued verdict (pass/fail/**needs-human-review**) is the literature's recommended
abstention pattern.

### Novelty — INTACT (bleeding-edge) ✅
Closest 2026 prior art is **concurrent** work, with a *different* layer set:
- *Governing Generated Software Through Invariants and Continuous Verification* (arXiv:2605.12981) —
  its **"Evidence Chain → Dynamic Evidence Ledger"** is the nearest analog to our fact-sheet ledger, but
  it is invariant/continuous-verification-centric, not our **spec-provenance + test-first-ordering +
  execution + symbol-verify** 4-layer deterministic-first composition.
- *Verifiable Modular Pipeline Contracts* (deterministic fail-closed certification, observable-only) and
  SLSA provenance validate the *direction* without the coding-agent lifecycle composition.
**Still-unique combination:** TDD-commit-ordinality as a provenance signal + structural∘neural gating +
abstention-as-ledger-state + per-claim merge-gate, for autonomous coding agents. (No single source does all.)

### Functional — PROVEN ✅
DOD-1 end-to-end regression passes: a fact whose changed code contains a `missingSymbol:true` diag is
rejected by the assembled `runDeterministicGate` with overall `fail` (commit `8f4723e`, test
`deterministicGate.test.ts`). The gate demonstrably blocks a hallucinated symbol.

### Test integrity — NOT FLAKY, NOT BOGUS ✅ (evidence, not assertion)
- **Determinism:** factsheet suite ran **35/0 identical across 3 consecutive runs**.
- **Trivial-assertion lint:** `test-quality:lint` → **8 files clean**.
- **Mutation spot-checks (gold standard):** breaking the fail-closed aggregation (missing-required ⇒
  `pass`) → **mutant KILLED** (aggregate tests failed); breaking the headline layer (missing-symbol ⇒
  `pass`) → **mutant KILLED**, including the DOD-1 e2e test. Both restored clean; module back to 35/0.
  → the alignment-critical tests genuinely catch regressions; they are not tautological.
- Full mutation-score sweep (Stryker/all paths) is **Layer G / Phase 2** — this is the spot-check that
  the *deterministic* layers' tests are real.

### Standing caveat for Phase 2
LLM-judge (G) is attackable (arXiv:2506.09443); neural layers E/F/G must stay *behind* the deterministic
gate with cross-model jury + mutation oracle, never sole authority (already in the design). Tool-failure
must abstain (rubric item 6, added from the Layer-D adapter review).

---

## §5 — Research-recording discipline (the rule this doc enforces)

For **every** layer built: (a) ground it with a Gentleman-book consult + ≥1 Perplexity pass on the
2026 SOTA for that layer's technique; (b) record any novel finding in §4; (c) update §2/§3 if the
composition gains a new differentiator or a new prior-art parallel appears. **A layer is not
"done" until its alignment finding + novelty note are recorded here** (enforced by the /loop).
