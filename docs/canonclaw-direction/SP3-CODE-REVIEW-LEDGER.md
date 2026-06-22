# SP3 Code Review — Master Ledger

> The authoritative record of ALL code-review findings for the SP3 free-routing + consensus arc
> (range `516c57d..5849de1`, 11 commits). Two review passes + a reference-fidelity audit. Append-only.
> **Diff package reviewed:** `.superpowers/sdd/review-516c57d..5849de1.diff` (11 commits, 96856 bytes).
> Companion: design spec `docs/superpowers/specs/2026-06-22-sp3-free-routing-consensus-design.md`;
> ingest BOM `OPENROUTER-MCP-INGEST-LEDGER.md`; arch-validation `SP3-SPEC-ARCHITECTURE-VALIDATION.md`.

---

## REVIEW 1 — independent whole-branch review (opus subagent, read-only)

**Verdict:** Ready to merge **With fixes**. No Critical. Sacred Principle invariant verified intact &
genuinely tested (`validateStage.ts:35-40` gate runs before `groupSimilar`; `validateStage.test.ts:56-67`
proves 3 wrong-agreeing patches that fail reproduction lose to 1 passing, `eligibleCount===1`). Ports
faithful, constants verbatim, all tests pass, free-only / no-key-logging / Co-Authored-By all hold.

| # | Severity | Finding | Location | Status |
|---|---|---|---|---|
| R1-1 | Important | Semantic collapse merges semantically-OPPOSITE code patches: `if(x>0)`vs`if(x<0)`→0.956; `return 5`vs`return 9`→1.0 (the `\d→num` normalize erases the diff). Unsound for the code-patch tie-break. **Latent** (validateStage has no consumer yet). | `semanticConsensus.ts:hybridSimilarity` consumed by `validateStage.ts` | **FIXED** (see Fix #1) |
| R1-2 | Important | `winnerProviderCount` (D1) recorded but never used as a guard — telemetry, not enforcement; overclaims "guard". | `validateStage.ts:58-66` | **FIXED** (see Fix #2) |
| R1-3 | Important | Empty-token-set strings score spuriously high (stopword-only → 0.7 at τ); F's tests pass by a 0.65<0.7 margin "by luck, not design". | `semanticConsensus.ts` jaccard/cosine both-empty branch | **FIXED** (commit pending — jaccard/cosine no longer return 1.0 for distinct content-free strings; F now passes by design) |
| R1-4 | Minor | `performanceScore` unclamped (returns 1.5 for successRate 2) — faithful to Python, `scoreModel` clamps final. | `freeModelScore.ts:55-62` | Accepted (faithful; benign with valid inputs) |
| R1-5 | Minor | Stale doc-comments: `quotaTracker.ts:5` says "Promise-mutex"; `freeModelScore.ts` header mentions cooldown/rotation not implemented. | headers | **FIXED** (Fix #3) |

---

## REVIEW 2 — reference-fidelity audit (TS ↔ openrouter-mcp source, Perplexity + gentleman-book grounded)

**Question:** does each clean-room TS unit faithfully match its source, and are deviations justified?
**Method:** TS read vs the READ-ONLY clone `docs/claw-research/openrouter-mcp/`, with file:line pointers;
Perplexity (code-patch consensus best practice) + gentleman-book (separation of concerns) grounding;
sequentialthinking ×5. **Verdict: ports are FAITHFUL; one architectural MISUSE found (R2-X, = root of R1-1).**

### Per-unit fidelity (TS ↔ source)

| TS unit | Source (clone) | Fidelity | Notes / deviations |
|---|---|---|---|
| `semanticConsensus.ts` hybrid weights 0.30/0.20/0.35/0.15 | `src/openrouter_mcp/collective_intelligence/semantic_similarity.py:92-97` | ✅ verbatim | — |
| `semanticConsensus.ts` tokenize (min-len 2 + stopwords) | `semantic_similarity.py:191-209` | ✅ logic | **Deviation:** smaller hardcoded stopword set vs PY's `EXTENDED_ENGLISH_STOPWORDS` (acceptable; documented) |
| `semanticConsensus.ts` normalize (`\d→num`, whitespace) | `semantic_similarity.py:167-189` | ✅ | **Deviation:** drops abbreviation-expansion (ml→machine learning) — YAGNI for code |
| `semanticConsensus.ts` `groupSimilar` transitive | `semantic_similarity.py:399-462` (`ResponseGrouper.group_responses`) | ✅ transitive | Dropped short-affirmation/high-overlap boosts (`:110-150`) + `get_group_representatives` (`:464-505`) — documented YAGNI |
| `quotaTracker.ts` windows + reserve + 20/50 | `free/quota.py:44-93` + `config/constants.py:183-184` | ✅ | **Deviation:** `asyncio.Lock` (`quota.py:34,74`) → synchronous critical section. Race-free (R1 confirmed via 6-vs-5 test) |
| `freeModelScore.ts` `performanceScore` 0.5/0.3/0.2 | `free/metrics.py:169-189` | ✅ verbatim | unclamped — faithful (R1-4) |
| `freeModelScore.ts` `blendedReputation` alpha-ramp | `free/router.py:29-47` (`_get_blended_reputation`) | ✅ | alpha=min(reqs/30,0.7) gated reqs≥5 — verbatim |
| `freeModelScore.ts` MODEL_REPUTATION table | `config/constants.py:161-170` | ✅ verbatim | google .9 / meta .85 / qwen .8 / mistral .75 / microsoft .7 / deepseek .7 |
| `freeModelScore.ts` `scoreModel` 0.4/0.4/0.2 + clamp | `free/router.py:49-81` (`_score_model`) | ✅ | **Deviation:** takes provider+contextLength directly vs PY model-dict + `extract_provider_from_id` fallback (`router.py:53-59`) — simplified, acceptable |
| `freeModelScore.ts` `TASK_MODEL_AFFINITY` | `free/classifier.py:83-89` | ✅ verbatim | coding→deepseek .15/qwen .10, etc. |
| `secretLoader.ts` `maskApiKey` (8+4) | `bin/secure-credentials.js:690-695` | ✅ | — |
| `secretLoader.ts` `validateApiKey` | `bin/secure-credentials.js:700-728` | ✅ logic | **Deviation:** dropped `sk-or-` hard-requirement (multi-provider) — documented |
| `secretLoader.ts` `resolveApiKey` priority | `bin/secure-credentials.js:436-462` (`getApiKey`) | ✅ subset | **Deviation:** keeps env→file ONLY; drops keychain/encrypted layers (`:443-453`) — documented YAGNI |

### R2-X — CROSS-CUTTING architectural finding (root cause of R1-1)

`semantic_similarity.py` was authored to group **natural-language model RESPONSES** (prose) inside the
consensus engine (`collective_intelligence/consensus_engine.py:513-556` calls `ResponseGrouper` on
`r.result.content` text answers). The SP3 port is FAITHFUL — but commit `4509e90` then applied that
prose-grouping to **CODE PATCHES** in `validateStage`. That is an *architectural misuse of a faithful port*.

**Grounding (Perplexity, 2026):** lexical similarity (Jaccard/Levenshtein/cosine/n-gram) *can* falsely
merge semantically-opposite patches; 2026 best practice ranks candidate patches by **test-behavior
equivalence FIRST** (group by which tests pass), structural/AST second, and uses lexical similarity *only
as a secondary tie-break* — never the primary discriminator. Reusing prose-similarity for code is
misuse; correct separation = treat code as structured (AST/IR) + executable (tests), text only auxiliary.
Sources: arXiv 2501.05176 "Beyond Lexical Similarity"; scitepress 94113 (syntactic+semantic patch
ranking); cloplag EMSE (code-similarity analysers). Gentleman-book: separation-of-concerns / right tool
for the context (`clean-architecture` ch.2; `ai-orchestration-patterns` "evaluate output structure, not
exact content").

**Resolution:** validateStage ALREADY does the best-practice PRIMARY signal — it groups by test-behavior
via the `(minReg ∧ repro)` gate before any collapse. The fix (below) removes the unsound fuzzy collapse
and keeps lexical similarity ONLY in the layers where it belongs (F + G2, which operate on prose ensemble
samples — its designed purpose).

---

## CONSOLIDATED FIXES (applied test-first, post-review)

- **Fix #1 (R1-1, R2-X):** `validateStage` collapses vote-blocs by **exact normalized-string equality**, not
  fuzzy `groupSimilar`. Cannot merge `if(x>0)`/`if(x<0)` or `return 5`/`return 9`. Removes the
  `semanticConsensus` import from `validateStage`; that module stays correctly used by layers F + G2 (prose).
- **Fix #2 (R1-2):** `winnerProviderCount` wired as a real tie-break guard — on equal vote count, the bloc
  with more distinct providers wins (then earliest index). D1 is now enforcement, not telemetry.
- **Fix #3 (R1-3):** jaccard/cosine no longer return 1.0 for distinct content-free token sets (identical
  strings still short-circuit upstream). F's abstention now holds by design.
- **Fix #4 (R1-5):** stale "Promise-mutex"/"cooldown"/"rotation" doc-comments corrected to match shipped code.

All fixes RED-first under tdd-guard; tests updated; spec Module 4 + D1 + status doc reconciled. Final
verdict after fixes recorded at the bottom of `FACTS_TEST_WORK_STATUS.md`.
