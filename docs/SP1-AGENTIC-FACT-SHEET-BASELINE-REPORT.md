# SP1 — The Agentic Fact Sheet: Deterministic Gate — Baseline Report

> **One-paragraph what & why.** The Agentic Fact Sheet is CanonClaw's defensible IP: a *fail-closed
> verification gate* that an AI agent's code must pass before a claim of "implemented" is trusted. It
> exists because AI-generated code hallucinates — invents APIs, overfits tests, claims things it never
> verified — and the industry's answer in 2026 is to stop *trusting* the model and start *validating*
> its output with deterministic, evidence-carrying checks. This report is both the **resume point** for
> the work and a **README** that explains how every piece works and **why it was built this way**. SP1
> **Phase 1** (the four deterministic layers, A–D) is **complete, independently reviewed, and APPROVED**.
> Phase 2 (the neural + tamper-evidence layers, E–H) is designed and queued.

**Status:** ✅ SP1 Phase 1 COMPLETE · independent opus review = **APPROVE** · 35/35 tests · DOD-1 proven · mutation-verified
**Branch:** `feature/tier5-agent-integration` · **Code:** `src/ash-core/factsheet/` (412 LOC) · **Tests:** `tests/ash/factsheet/` (8 files, 35 tests)
**Read-with:** the [spec](superpowers/specs/2026-06-18-agentic-fact-sheet-design.md) · the [master timeline](CANONCLAW_MASTER_TIMELINE.md) · the [research dossier](claw-research/2026-06-18-AGENTIC-HARNESS-RESEARCH-DOSSIER.md) · the [alignment & novelty ledger](claw-research/2026-06-18-FACT-SHEET-ALIGNMENT-AND-NOVELTY.md)

---

## 1. The problem this solves (the "why it exists")

A paid orchestrator (Claude Code) plans work and a fleet of *free* implementer agents writes the code.
Free models are cheap but hallucinate more — they call functions that don't exist, write tests that
pass by overfitting the bug they just wrote, and report "done" on things they never verified. If you
merge that, you ship silent failures. The 2026 research is blunt about the scale: AI code carries
~1.7× more bugs with ~60% *silent* failures that pass tests; LLM test-overfitting runs 21.8–33% on
frontier models. The orchestrator can't eyeball every diff — that's the whole point of offloading.

**So the answer is a gate, not vigilance.** The Agentic Fact Sheet is the gate. Its governing rule,
borrowed verbatim from the Gentleman Programming book's *Sacred Principle*, is:

> *"LLMs interpret and orchestrate. The domain validates and executes. Never put critical business
> logic in an LLM — models are stochastic, sometimes they hallucinate. Your domain must validate
> EVERYTHING that comes from the agent before executing it."*

The Fact Sheet **is** that domain validator. A claim that code is `@implemented` is treated as a
**lie until proven** — and the proof has to be mechanical, reproducible, and evidence-carrying.

## 2. The core design choice: fail-closed (the "why it's shaped this way")

Every layer can return one of **three** verdicts — `pass`, `fail`, or **`needs-human-review`** — and
the gate aggregates them with a deliberately paranoid rule:

```
any required layer FAILS              → overall FAIL
any required layer MISSING or UNSURE  → overall NEEDS-HUMAN-REVIEW   (never silently "pass")
every required layer PASSES           → overall PASS
(an OPTIONAL layer failing never gates the verdict)
```

This is **fail-closed**: absence of evidence is *not* evidence of correctness. Uncertainty routes to a
human instead of slipping through. We didn't invent this — it's the aligned design the 2026 literature
converges on (Verify-Gated Completion arXiv:2605.17998; IETF `draft-krausz-verification-state`;
selective-prediction/abstention research). Our one deliberate *extension* over the closest prior art
(Krausz's binary act/halt receipt) is the **third verdict**: `needs-human-review` makes "the system
knows it doesn't know" a first-class, recorded state. That is DOD-2, and it is the difference between a
gate that lies confidently and a gate that abstains honestly.

Why three values and not a boolean? Because a boolean forces a guess. A symbol-checker that crashed,
a test whose commit-order is unknown, a manual claim with no runnable command — none of these are
"pass" and none are necessarily "fail." Collapsing them to either is exactly the silent-failure mode
we're trying to kill. The third value is the honest one.

## 3. Architecture (Clean Architecture, and why)

The Gentleman book's verdict, which we follow exactly: *"LLMs are external infrastructure. Your domain
must be pure, your application layer orchestrates, and AI adapters live in infrastructure."*

```
┌─ DOMAIN (pure, zero I/O) ─ src/ash-core/factsheet/ ───────────────────────────┐
│  types.ts        Fact · Diff · LayerResult · Verdict · VerificationRecord       │
│  pipeline.ts     aggregate() (the fail-closed rule) · verifyFact() (orchestration)│
│  layers/*.ts     A specProvenance · B testFirst · C executionGrounding · D symbolVerify │
│  deterministicGate.ts   DETERMINISTIC_LAYERS=[A,B,C,D] · runDeterministicGate()  │
│  index.ts        public barrel                                                   │
├─ PORT (the swappable boundary) ──────────────────────────────────────────────┤
│  LayerVerifier { layer; required; verify(fact,diff,ctx): Promise<LayerResult> }  │
│  VerifyCtx { now; fs.exists; cmd.run; typeChecker }  ← all I/O injected here      │
├─ INFRASTRUCTURE (adapters) ── adapters/ ─────────────────────────────────────┤
│  tscTypeChecker.ts   real `tsc --noEmit` runner + diagnostic parser (Layer D's HOW)│
│  (Phase 2: fs/cmd/git adapters, LlmClient, mutation runner)                       │
└──────────────────────────────────────────────────────────────────────────────┘
```

**Why this shape:** the domain holds the *decision logic* and nothing else — no filesystem, no
processes, no network. Everything that touches the outside world is an **injected adapter** behind the
`VerifyCtx` port. That gives us three properties that matter:
- **Testable without the world.** Every layer is unit-tested by feeding it a *fake* adapter output and
  asserting the verdict. No real tsc, no real disk — fast, deterministic, hermetic.
- **Swappable inference.** The same gate works whether the executor was a free OpenRouter model, free
  Codex, or A0 — the gate doesn't know or care. Inference is demoted to infrastructure, which is the
  entire strategic pivot (the rotor is a commodity; the gate is the IP).
- **Acyclic & focused.** Each file has one responsibility; the import graph is a DAG; the barrel is
  leaf-only. (Independently verified in the final review.)

### ADR-1 — why deterministic adapters are *synchronous*
`LayerVerifier.verify()` is `async` (the uniform port boundary), but the leaf adapters (`fs.exists`,
`cmd.run`, `TypeChecker.check`) are **synchronous**. This was a real decision, arbitrated by a 3-call
Perplexity council + the book: a verification *gate* runs sequentially per artifact, fail-fast,
cheap-deterministic-first — so concurrency is YAGNI, and `existsSync`/`spawnSync` match the true nature
of the work. The future LLM adapter (E/F/G) is naturally async and is simply `await`ed *inside* its
`verify()` — no contract change, because `verify()` was already async. (Book: *"Ports define WHAT, not
HOW; fail fast."*)

## 4. How each layer works, and the research that confirmed it

Layers run **cheapest-and-most-deterministic first**, short-circuiting on the first hard `fail` so we
never spend an LLM call on code that already failed a free check. This ordering is itself 2026
best-practice ("shift-left" / "deterministic sandwich").

| Layer | What it verifies | Fail-closed behavior | Why (research basis) | Status |
|---|---|---|---|---|
| **A — spec-provenance** | the fact cites a spec clause that actually exists on disk (`fact.specRef` → `ctx.fs.exists`) | no specRef ⇒ `fail`; dangling path ⇒ `fail` (names the path) | ReqToCode (arXiv:2603.13999): *"orphan code fails to build."* Binds the claim to the source-of-truth definition-of-done. Underpins EU AI Act Art.12/15 traceability. | ✅ impl |
| **B — test-first** | the covering test was committed *at or before* the impl (`testCommittedAt ≤ implCommittedAt`) | impl-before-test ⇒ `fail`; ordering unknown ⇒ **abstain** | Test-overfitting 21.8–33% (arXiv:2511.16858): tests written *after* code overfit the code's bugs. Commit-ordinality is a durable provenance signal. | ✅ impl |
| **C — execution-grounding** | the fact's command runs and exits 0 (`ctx.cmd.run`) | non-zero ⇒ `fail` (stderr in reason+evidence); no command ⇒ **abstain** (manual fact → judge in Phase 2) | CodeHalu (arXiv:2405.00253): execution is the **strongest** hallucination signal — it catches invented APIs static checks miss. "Verification not invoked ⇒ abstain" = Verify-Gated trigger #1. | ✅ impl |
| **D — symbol/API verify** *(headline)* | every changed symbol resolves in the real type system (`ctx.typeChecker.check`) | any `missingSymbol` diag ⇒ `fail` (names the invented symbol); ambiguous diags ⇒ **abstain**; clean ⇒ `pass` | Compiler symbol-resolution = **high-precision, zero-LLM-cost** anti-hallucination; GSAR typed-grounding (arXiv:2604.23366); deterministic KCH detection reports 100% precision on missing-symbol class. This is the *structural* half of our structural∘neural composition. | ✅ impl |
| **E — round-trip / self-consistency** | impl matches its spec (NL↔code, IdentityChain) | low consistency ⇒ abstain | IdentityChain (arXiv:2310.14053), Clover (Stanford) | 🔜 Phase 2 |
| **F — confidence / abstention** | the executor's own uncertainty (semantic-entropy / logprobs) | low confidence ⇒ abstain | semantic entropy (Nature s41586-024-07421-0), SelectLLM | 🔜 Phase 2 |
| **G — judge + mutation** | the test is *meaningful* (kills a mutant) and the impl satisfies intent (cross-model jury) | weak/over-fit test ⇒ fail | PGS (arXiv:2506.18315), Meta mutation-guided (arXiv:2501.12862) | 🔜 Phase 2 |
| **H — tamper-evidence** | only the CI-bot identity writes canonical `@implemented`; impl/test hashes bind the claim to a commit | non-bot signer ⇒ not trusted | Tier-5 CI bot; TCTracer; MITRE tamper-evidence | 🔜 Phase 2 (Tier-5 substrate exists) |

**The tsc adapter (Layer D's HOW), and a lesson worth recording.** The adapter runs `tsc --noEmit`
and parses diagnostic lines, classifying TS2304/2305/2307/2339 as missing-symbol. The task review
caught a **fail-OPEN** bug in it: the exit code was discarded, so a *crashed* tsc with unparseable
output returned an empty diagnostic list — indistinguishable from "clean, zero errors" — which Layer D
would read as `pass`, letting a hallucination through. The fix made it fail-*closed*: `code ≠ 0 &&
no parseable diags` emits a `TSC_NONZERO_UNPARSED` sentinel so Layer D abstains. This produced a
**new standing rubric rule (item 6): tool-failure must abstain, never pass** — a crashed verifier is
never "clean." This is the anti-hallucination discipline applied to the gate's own machinery.

## 5. How to use it (README)

```ts
import { runDeterministicGate } from "@ash/factsheet";
import { makeTscTypeChecker } from "@ash/factsheet";

const ctx = {
  now: () => Date.now(),
  fs: { exists: (p) => existsSync(p) },
  cmd: { run: (c) => spawnSyncWrapper(c) },          // {code,stdout,stderr}
  typeChecker: makeTscTypeChecker((c) => spawnSyncWrapper(c)),
};

const record = await runDeterministicGate(fact, diff, ctx);
// record.overall : "pass" | "fail" | "needs-human-review"
// record.results : per-layer LayerResult[] (verdict + reason + evidence)
// record.implHash / testHash / at : provenance binding
```

**To add a new layer:** implement `LayerVerifier` (`{layer, required, verify}`), keep it pure (take
its I/O from `ctx`), make it fail-closed (never `pass` on absent evidence), and add it to
`DETERMINISTIC_LAYERS` (or the Phase-2 neural set) in the order it should run. Write the failing test
first (tdd-guard is strict — run tests via `bun run tdd-guard:report <path>`, which syncs the guard's
RED/GREEN state).

## 6. Alignment with the spec, constraints, novelty, MCP, and directives

**Spec (§4 layer contract):** every implemented layer matches its row in the spec's layer table —
verified per-layer in review and re-verified in the final whole-branch audit. The `VerificationRecord`
schema is §2 verbatim. The aggregation rule is §3 verbatim.

**Constraints (all held across 23 commits):** no API key/token in any tracked file (the 2 grep hits
are a synthetic test fixture + a leak-guard regex, not secrets); no paid model pinned (Phase 1 is
Claude-driven by design — the gate that will police free executors had to be built first); no KAME /
`*.py` edits; tdd-guard stayed strict the whole way; `.facts` never hand-edited; no `git push`;
explicit file staging only; `Co-Authored-By: Claude Opus 4.8` on every commit (verified).

**Novelty (genuine, confirmed bleeding-edge):** no single 2026 system combines (a) deterministic
structural gates *before* neural judgment, (b) abstention persisted as a ledger verdict, and (c)
tamper-evident per-claim spec→code→test provenance — *for autonomous coding agents*. The closest
concurrent prior art (Evidence-Chain / Dynamic Evidence Ledger, arXiv:2605.12981; SLSA provenance) is
CI/supply-chain-centric with a different layer set. Phase 1 ships the *structural half* and proves it
works; the full-composition novelty is end-to-end once Phase 2 lands. (The report is honest about
this — Phase 1's own claim, "a deterministic gate that rejects hallucinated symbols, fail-closed," is
fully realized.)

**MCP / research requirement:** every layer was grounded in a live Gentleman-book consult + a
Perplexity 2026-SOTA pass before being accepted, and every finding is recorded in the alignment ledger
§4. Pivotal decisions (ADR-1) were arbitrated by a 3-call Perplexity "council" so the build proceeded
agentically without stalling the user. The book provided architecture basis; Perplexity provided
bleeding-edge + functional confirmation; both were queried per-section in the final audit.

**Directives honored:** the `/goal` Stop-hook (test-first, spec-faithful, research-aligned, fail-closed
review lens, novelty recorded); the 15-min `/loop` enforcer (suite/tdd-guard/commit-hygiene/security/
spec-fidelity/alignment/research-recorded checks); subagent-driven execution (fresh implementer +
independent reviewer per task, two-stage); the council-as-arbiter for decisions; "tests not flaky/
bogus" proven with evidence, not assertion.

## 7. Why you can trust it: quality evidence (not a bogus report)

- **TDD throughout:** 23 commits, perfect `test → feat`/`fix` discipline, every impl write gated by a
  watched RED (tdd-guard *structurally* blocks impl without a failing test — so test-first isn't a
  promise, it's enforced).
- **Independent two-stage review:** a fresh reviewer subagent audited every task (spec + quality +
  fail-closed alignment lens), and an **opus** whole-branch reviewer did a section-by-section book+
  Perplexity audit and reproduced the mutation kills himself. Verdict: **APPROVE**.
- **Not flaky:** factsheet suite ran **35/0 identical across repeated runs**.
- **Not bogus (mutation-proven):** breaking the fail-closed aggregation (missing-required ⇒ pass) and
  breaking the headline layer (missing-symbol ⇒ pass) each **killed tests** — including the DOD-1
  end-to-end regression. The tests catch the exact fail-open regressions the system exists to prevent.
  `test-quality:lint` reports the 8 test files clean (no trivial assertions).
- **DOD-1 functionally proven:** `runDeterministicGate` returns overall `fail` on a diff containing a
  hallucinated symbol, end-to-end (`deterministicGate.test.ts`).

## 8. RESUME POINT — exactly where we are and what's next

**Done (Phase 1):** the deterministic gate — types, fail-closed aggregation, short-circuit
orchestration, layers A/B/C/D, the real tsc adapter, the composed gate + barrel. Reviewed, APPROVED,
mutation-verified. 25 commits `2cc1de2..HEAD`.

**Immediate Phase-1 closeout:**
1. ✅ **DONE — facts entered.** Five facts staged + promoted `@implemented` in `.facts` via the
   sanctioned `facts:stage`/`facts:promote` (signed `local-promote` evidence, bound to the design spec
   + their tests): `fs-gate-failclosed`, `fs-layer-a`, `fs-layer-b`, `fs-layer-c`, `fs-layer-d`
   (commit `d4e8a8e`). CI-bot ratification (Tier-5 layer H) happens on merge. **Phase 1 is fully closed.**
   *Known pre-existing Tier-5 tooling gaps (non-blocking, surfaced during promote): the `facts:sync`
   package script and `scripts/recompute_facts_baselines.ts` are missing — the facts-baseline-doc sync is
   a separate Tier-5 chore, unrelated to the Fact Sheet code.*
2. Minor follow-ups from the final review: `readonly`/`as const` on `DETERMINISTIC_LAYERS`; Layer A
   intra-file anchor resolution (only if precision is needed).

**Next major work (Phase 2 — its own spec→plan→TDD cycle):** layers **E** (round-trip), **F**
(confidence/abstention — needs an `LlmClient` adapter; arrives with SP2's LiteLLM proxy or any
OpenAI-compatible endpoint), **G** (judge + **mutation testing** — install Stryker for the full
mutation-score sweep that Phase 1 only spot-checked), **H** (bind impl/test hashes + bot-signed
promotion — the Tier-5 CI bot is the substrate). Standing caveat: keep the neural judge (G) *behind*
the deterministic gate, cross-model jury + mutation oracle, never sole authority (LLM-judges are
attackable, arXiv:2506.09443).

**After SP1:** SP2 Inference Gateway (LiteLLM, all keys) → SP3 Free-Offload Orchestration (wire the
gate to free executors) → SP4 custom Go/Bubbletea TUI harness. See the [master timeline](CANONCLAW_MASTER_TIMELINE.md).

**To resume:** read this report → read the [spec](superpowers/specs/2026-06-18-agentic-fact-sheet-design.md)
§4 + the [alignment ledger](claw-research/2026-06-18-FACT-SHEET-ALIGNMENT-AND-NOVELTY.md) §4–§7 → write the
Phase 2 plan (`/writing-plans`) for layers E–H → continue subagent-driven, same cadence (impl → book+
perplexity grounding → fail-closed review → record finding → commit).

## 9. Document map (where the truth lives)

| Doc | Holds |
|---|---|
| **this file** | the human-readable baseline / resume / README |
| `docs/CANONCLAW_MASTER_TIMELINE.md` | the hyper-granular DoD checklist (SP1–SP4) |
| `docs/superpowers/specs/2026-06-18-agentic-fact-sheet-design.md` | the SP1 design contract (§2 types, §3 pipeline, §4 layers) |
| `docs/superpowers/plans/2026-06-18-agentic-fact-sheet-deterministic-gate.md` | the executed Phase-1 task plan |
| `docs/claw-research/2026-06-18-AGENTIC-HARNESS-RESEARCH-DOSSIER.md` | all 13+ research passes, cited |
| `docs/claw-research/2026-06-18-FACT-SHEET-ALIGNMENT-AND-NOVELTY.md` | the fail-closed rubric, per-layer alignment findings, novelty, ADR-1, final audit |
| `.git/sdd/progress.md` | the task-by-task execution ledger (commits, reviews) |

---

*Built test-first, research-grounded, fail-closed. The model interprets; the Fact Sheet validates.*
