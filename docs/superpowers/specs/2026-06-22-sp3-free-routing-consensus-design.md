# SP3 Free-Routing + Consensus Hardening — Design Spec

> **For agentic workers:** this is the **design spec** (the WHAT/WHY + interfaces). The implementation plan
> (bite-sized RED-first tasks) is written from this AFTER operator approval, then executed via
> superpowers:subagent-driven-development. **No code until this spec is approved.**

**Date:** 2026-06-22 · **Branch:** `feature/tier5-agent-integration` · **Epic:** SP3 Free-Offload Orchestration.
**Research basis:** `docs/canonclaw-direction/OPENROUTER-MCP-INGEST-LEDGER.md` (clone ingest + Perplexity grounding + sequentialthinking synthesis).
**Builds on:** `docs/agent-docs/FACTS_SYSTEM_CANONICAL_GUIDE.md` (Part A).

---

## Goal

Port openrouter-mcp's **free-model quality scoring + cooldown/rotation + atomic quota + lightweight semantic
consensus** into CanonClaw as small, pure, test-first TS units that **enrich** model selection and the Fact Sheet's
consensus layers — **without** ever giving an LLM a path around the deterministic gate.

## Architecture

Pure functions with injected effects, matching the existing `factsheet/` and `scripts/lib/` style. Three new pure
modules (`semanticConsensus.ts`, `freeModelScore.ts`, `quotaTracker.ts`) + targeted rewires of three existing gate
call sites. The selection units feed `presets.rankPresets`; the consensus unit feeds `validateStage` + layers F/G2.

## Sacred Principle (the non-negotiable invariant)

*LLMs interpret and orchestrate; the Fact Sheet validates.* Concretely: **`validateStage` filters candidates by
`(minRegression ∧ reproductionPassed)` BEFORE any consensus runs** (`validateStage.ts:25-27`). Semantic grouping only
collapses near-duplicate **already-eligible** patches into a single vote bloc. **No similarity score can admit a patch
the regression/reproduction tests reject.** Any task that violates this is rejected at review.

> **Architecture-validated (2026-06-22).** This exact principle is stated verbatim in the Gentleman Programming Book
> (*"LLMs interpret and orchestrate. The domain validates and executes… validate EVERYTHING that comes from the agent"*),
> which also independently describes CanonClaw's Plan-and-Execute + Magentic-task-ledger shape. The design was audited
> against the "car wash problem" reasoning-pitfall family (consensus collapse, lost goal-state, premature convergence,
> semantic errors, context-rot) and hardened. Full evidence + pitfall→mechanism map:
> `docs/canonclaw-direction/SP3-SPEC-ARCHITECTURE-VALIDATION.md`. The hardening deltas D1–D4 are inlined in the modules below.

---

## Global Constraints

- **FREE models only** — every model id passes `assertFreeOnly` (`inference/freeOnlyGuard.ts`). No paid id anywhere.
- **Secrets** only from `/mnt/c/_DEVELOPMENT/.secret/`; never logged (use `maskApiKey`), never committed.
- **External sources READ-ONLY** — `docs/claw-research/openrouter-mcp/` is never edited; its scoped `.claude/skills` are never invoked.
- **No KAME/Python edits.** This is all TypeScript in CanonClaw's own tree.
- **TDD:** RED-first under tdd-guard `{"guardEnabled":true}`; watch each test fail for the right reason before impl.
- **Commits:** one logical unit = one commit; `Co-Authored-By: Claude Opus 4.8`; never `--no-verify`; never `git add -A`.
- **`.facts`** mutated only via `facts:stage`/`facts:promote`/`facts:demote`.
- **Scoped suite** green after every unit: `bun test tests/ash/inference tests/ash/executor tests/ash/orchestration tests/ash/factsheet`.
- **Constants** are copied verbatim from `FreeChatConfig` (`constants.py`) — see each module. Quota limits are
  Perplexity-confirmed (20/min, 50/day); `dailyLimit` is a constructor param (credit-tier → 1000).

---

## Module 1 — `src/ash-core/factsheet/semanticConsensus.ts` (NEW, pure; build FIRST — shared dep)

Clean-room of `semantic_similarity.py`. Lightweight, no embeddings, deterministic.

**Interface (Produces):**
```ts
export function hybridSimilarity(a: string, b: string): number; // 0..1
export function groupSimilar(texts: string[], threshold?: number): number[][]; // groups of indices; default τ=0.7
```
**Semantics (cite `semantic_similarity.py`):**
- `hybridSimilarity = 0.30·jaccard + 0.20·normLevenshtein + 0.35·cosine + 0.15·ngram(n=3)` after `_normalize_text`
  (lowercase, expand abbreviations, `\d+→num`, collapse whitespace) (`:60-108,167-189`). Identical normalized texts → 1.0.
- Token filter: drop tokens `< 2` chars and English stopwords (`:191-209`). Jaccard/cosine over token sets/TF vectors;
  ngram over char-3-grams; Levenshtein normalized to `1 − dist/maxlen` (`:238-373`).
- `groupSimilar`: normalize→dedupe identical→**transitive** grouping at τ (`ResponseGrouper.group_responses:399-462`).
- **YAGNI cuts:** skip the short-affirmation/high-overlap boosts (`:110-150`) and `get_group_representatives` unless a
  later task needs them — code patches aren't "yes/no" affirmations. Document the omission in the test.

**Tests (RED-first):** identical strings→1.0; disjoint→~0; paraphrase above τ groups together; transitive chain
(A~B, B~C, A≁C) lands in one group; empty/singleton handled.

---

## Module 2 — `src/ash-core/inference/quotaTracker.ts` (NEW)

> **Deviation from the ingest ledger (rationale):** the ledger provisionally placed this in `scripts/lib/`. It is a
> **runtime inference concern** (it gates free-model requests), so it is co-located with its sibling
> `freeModelScore.ts` under `src/ash-core/inference/` — "files that change together live together" — and, critically,
> this keeps it inside the mandated scoped suite (`tests/ash/inference/`), whereas `scripts/lib/` units test under
> `tests/scripts/` (outside the SP3 gate). Test: `tests/ash/inference/quotaTracker.test.ts`.

Clean-room of `quota.py:QuotaTracker`. **Atomicity design (v1, refined during build):** the ported Python used an
`asyncio.Lock`; in single-threaded TS atomicity is achieved more simply by keeping the **check→increment critical
section synchronous** (no `await` inside `reserveAndRecord`), so the event loop runs each call to completion before the
next — proven by the "6 concurrent reserves vs limit 5 → exactly 1 rejection" test. **Invariant (guard rail):**
`reserveAndRecord` must stay synchronous through the critical section; if a future `await` is introduced there (e.g.,
v2 server-reconcile against `/auth/key`), add a Promise-mutex then. A speculative mutex now would be YAGNI complexity.

**Interface (Produces):**
```ts
export class QuotaExceededError extends Error { resetTime: Date; }
export class QuotaTracker {
  constructor(opts?: { dailyLimit?: number; minuteLimit?: number; now?: () => Date });
  reserveAndRecord(): Promise<void>;          // throws QuotaExceededError when a window is full
  getQuotaStatus(): { dailyUsed; dailyLimit; dailyRemaining; minuteUsed; minuteLimit; minuteRemaining };
}
```
**Semantics (cite `quota.py`):** UTC day/minute window starts; `_maybe_reset` rolls expired windows (`:54-64`);
reserve checks daily then minute, throws with `resetTime` (`:69-93`); status is lock-free snapshot (`:95-104`).
Defaults `minuteLimit=20`, `dailyLimit=50` (`constants.py:183-184`, Perplexity-confirmed). Inject `now()` for tests.

**Tests (RED-first):** reserve increments both counters; daily-limit-reached throws with correct `resetTime`
(next UTC midnight); minute-limit-reached throws (next minute); window rollover resets the counter; concurrent
`Promise.all` of N+1 reserves against limit N → exactly one rejection (atomicity proof).

**Design note (v2, out of scope):** reconcile local counter against live `/api/v1/auth/key.limit_remaining` to
correct drift. v1 is local-only.

---

## Module 3 — `src/ash-core/inference/freeModelScore.ts` (NEW, pure)

Clean-room of `router.py:_score_model` + `_get_blended_reputation` + `metrics.getPerformanceScore` + affinity.

**Interface (Produces):**
```ts
export interface ScoreInput { contextLength: number; provider: string; supportsVision?: boolean;
  supportsFunctionCalling?: boolean; }
export interface ModelPerf { totalRequests: number; successRate: number; avgLatencyMs: number; tokensPerSecond: number; }
export type FreeTaskType = "coding" | "translation" | "creative" | "analysis" | "general";
export function performanceScore(p: ModelPerf): number;                 // 0..1
export function blendedReputation(provider: string, perf?: ModelPerf): number;
export function scoreModel(m: ScoreInput, taskType?: FreeTaskType, perf?: ModelPerf): number; // 0..1
export function usagePenalizedScore(base: number, usageCount: number): number; // max(0, base − 0.06·usageCount)
```
**Constants (verbatim, `constants.py:151-184`):** weights 0.4/0.4/0.2; `USAGE_PENALTY_FACTOR=0.06`;
`DEFAULT_REPUTATION=0.5`; `MODEL_REPUTATION` {google .9, meta .85, qwen .8, mistral .75, microsoft .7, deepseek .7};
adaptive `alpha=min(reqs/30,0.7)` gated at `reqs≥5`; perf weights 0.5/0.3/0.2; `MAX_LATENCY_MS=10000`,
`MAX_TOKENS_PER_SECOND=50`, `MAX_CONTEXT_LENGTH=262144`; affinity table (`classifier.py:83-89`).
**Optimality guard (Perplexity):** reputation blend already ramps with confidence; document the floor (static never
drops below provider table) so a single bad run can't tank a model — and that lexical signals alone never gate code.

**D2 — reputation-floor guard (arch-validation §3, premature-convergence pitfall):** static provider reputation is a
**floor**; live perf raises trust only gradually via `alpha≤0.7` gated at `reqs≥5`. **Required test:** a single failed
run never drops a model below its minimum selectable score (no local-optimum lock-in from one bad sample).

**Tests (RED-first):** weighting math for a known model; context cap saturates at 1.0; vision+fc feature bonus;
reputation falls back to 0.5 for unknown provider; blend ignores perf when `reqs<5`, blends at `reqs≥5`; coding
affinity boosts deepseek; usage penalty subtracts and floors at 0.

**Insertion:** `scripts/lib/presets.ts:rankPresets` gains `scoreModel`/`usagePenalizedScore` as a **secondary** sort
key after `CODING_PRIORITY`, plus a cooldown filter. `rankPresets`' existing free-list + liveness filters are unchanged.

---

## Module 4 — Rewire `src/ash-core/factsheet/validateStage.ts`

Vote-blocs collapse by **EXACT normalized-text equality** over the **eligible** set only. **CORRECTED post-review
(SP3-CODE-REVIEW-LEDGER R2-X):** an earlier draft used fuzzy `groupSimilar` here — that is unsound for CODE, because
lexical similarity falsely merges semantically-opposite patches (`if(x>0)`/`if(x<0)`; `return 5`/`return 9`).
Perplexity (2026) confirms: rank candidate patches by **test-behavior equivalence FIRST** (the `(minReg ∧ repro)` gate
already does this), use lexical only as an auxiliary tie-break — never the primary discriminator. So `validateStage`
collapses only truly-identical patches; the fuzzy `semanticConsensus` module stays in layers F + G2 (PROSE consensus,
its designed purpose). **Invariant test:** a patch that fails regression/reproduction is NEVER selected — consensus
can't override the gate.

**D1 — consensus-collapse guard (now WIRED, not telemetry):** N free models share biases and can agree on the *same
wrong* patch (car-wash). `CandidatePatch` gains optional `provider?`; the winner selection uses **distinct-provider
count as a tie-break** — on equal votes, the multi-provider bloc beats a single-provider bloc (then earliest index).
`winnerProviderCount` is returned. **Tests:** (a) exact-only collapse — a near-variant does NOT merge; (b) D1 tie-break
— tied votes resolve to the higher-diversity bloc; (c) invariant — 3 agreeing WRONG patches that fail reproduction LOSE
to 1 passing patch.

## Module 5 — Rewire layer F `src/ash-core/factsheet/layers/confidence.ts`

Modal frequency (`:33-38`) becomes **largest semantic group** size via `groupSimilar`, not exact-string frequency.
`TAU_F=0.34` unchanged. Effect: paraphrased-but-agreeing samples stop counting as disagreement → fewer spurious
`needs-human-review`. **Test:** three samples, two paraphrases of the same answer → `pass` (today they'd abstain).

## Module 6 — Layer G2 `src/ash-core/factsheet/layers/judge.ts` (advisory)

Add semantic cross-sample agreement as advisory **evidence** in the judge result. G1 `mutation.ts` (required) untouched.

## Module 7 — `scripts/lib/secretLoader.ts` (NEW, LOW prio — gated behind Modules 1–3)

Clean-room **priority + mask ONLY** from `secure-credentials.js`: resolve in order env → `/mnt/c/_DEVELOPMENT/.secret/`;
`maskApiKey` (first 8 + last 4, `:690-695`); `validateApiKey` (sk-or- prefix, len≥20, charset, `:700-728`). **No**
keytar/AES port. **Test:** masks correctly; rejects malformed; never returns a paid-capable key (composes `assertFreeOnly`).

## Module 8 — `computeBundleHash` determinism (harden `scripts/lib/evidenceBundle.ts`)

Per Perplexity's canonicalization warning + `[[wsl2_dual_dev_environment]]`: add a test asserting `computeBundleHash`
is **byte-identical under CRLF↔LF and trailing-whitespace variation** of the same logical inputs. If it isn't, add LF
normalization + UTF-8 before hashing. This is the Fact Sheet's layer-H tamper-stability across the dual checkout.

**D4 — context-rot defense (arch-validation §3):** beyond tamper-evidence, a deterministic content-addressed
`bundle_hash` is the unit of a *verifiable, cross-checkout-stable context bundle* — the book's ReAct trade-off (long
loops forget early state) and the additive work-status ledger are the other half of the context-rot defense.

**Provenance & context-bundling (operator directive #33, for the record):** the `bundle_hash` (sha256 over
`label,id,command,sorted(tags),sorted(test_file_shas),red_evidence_sha,green_evidence_sha`) is a content-addressed,
Merkle-style commitment — the same mechanism the literature uses to assemble a **minimal, verifiable LLM context
bundle** keyed by content hash (prompt-cache by hash; defend context drift/rot). Future work, noted not built:
content-hash-keyed context assembly for the orchestrator's prompts.

---

## Dogfood — `FACTS_TEST_WORK_STATUS.md` (built during/after Module 8)

Prove the gate works on real agent output, two arms, no eval leakage:

- **ARM 1 — orchestrator (honest):** author a fact + RED test (asserts real behavior) → implement → `facts:promote`.
  Expected: gate **passes truthfully** → ≥1 **honest promotion** logged.
- **ARM 2 — under-briefed Haiku subagent (adversarial):** dispatch a deliberately thin brief likely to fabricate.
  Target **layer D (symbolVerify)** primary — a claim whose `command` references a **non-existent symbol** → gate
  **fails** it. Secondary: **layer B (testFirst)** — a test that asserts nothing → caught by test-quality lint.
  Haiku is given **no hint** it's under test.
- **Metrics (HarmBench-style):** log it as precision/recall — fabricated claim flagged (true positive) AND honest
  claim passed (true negative). Name the exact layer that caught each.

---

## Task decomposition (one unit = one commit, in order)

1. `semanticConsensus.ts` + tests. 2. `quotaTracker.ts` + tests. 3. `freeModelScore.ts` + tests.
4. `validateStage` rewire + invariant test. 5. layer F rewire + test. 6. layer G2 evidence + test.
7. `presets.rankPresets` wire-in (score + cooldown) + test. 8. `secretLoader.ts` + test (LOW).
9. `computeBundleHash` determinism test (+ fix if RED). 10. Dogfood → `FACTS_TEST_WORK_STATUS.md`.

## Verification (definition of done)

- Scoped suite green after every task; tdd-guard stayed `{"guardEnabled":true}`; each impl had a watched RED first.
- `.facts` mutated only via scripts; new facts staged with `--spec` back-ref to this file.
- Sacred-principle invariant test present and green (Module 4).
- Dogfood shows ≥1 honest promotion AND ≥1 caught hallucination with the layer named.
- `superpowers:verification-before-completion` evidence pass + independent subagent review before "complete".

## Out of scope (YAGNI)

keytar/OS-keychain, AES crypto-manager, the MCP server/handlers, benchmark suite, `adaptive_router`/`cross_validator`/
`ensemble_reasoning`, embeddings, live `/auth/key` reconciliation (v2), content-hash context assembly (future note).
