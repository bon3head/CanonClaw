# OPENROUTER-MCP INGEST LEDGER — free-routing + consensus → CanonClaw SP3

> **Status:** TRANSITION deliverable (Part B research). Docs-only. No code, no `.facts` mutation.
> **Produced:** 2026-06-22 · branch `feature/tier5-agent-integration`.
> **Source (READ-ONLY):** `docs/claw-research/openrouter-mcp/` (clone, MIT). Nothing in it was edited.
> **Companion spec (the build contract):** `docs/superpowers/specs/2026-06-22-sp3-free-routing-consensus-design.md`.
> **Governing plan:** `/home/justin/.claude/plans/joyful-juggling-bentley.md` (Part B).
> **Sacred principle preserved:** *LLMs interpret and orchestrate; the Fact Sheet validates.* Every port below
> is an **enrichment of selection/consensus**, never a path that can admit a claim the deterministic gate rejects.

---

## 1. What was ingested (bill of materials)

| Source file (in clone) | LOC | Role | Treatment |
|---|---|---|---|
| `src/openrouter_mcp/free/router.py` | 268 | `FreeModelRouter` — quality score, cooldown, usage-rotation | **Clean-room TS** → `freeModelScore.ts` |
| `src/openrouter_mcp/free/quota.py` | 104 | `QuotaTracker` — atomic daily/minute reserve (asyncio.Lock) | **Clean-room TS** → `quotaTracker.ts` |
| `src/openrouter_mcp/free/classifier.py` | 113 | `TaskClassifier` + `TASK_MODEL_AFFINITY` | **Fold** affinity table into `freeModelScore.ts` |
| `src/openrouter_mcp/free/metrics.py` | 189 | `MetricsCollector` — perf score (success/latency/throughput) | **Clean-room** (the `getPerformanceScore` math only) |
| `src/openrouter_mcp/config/constants.py` | 204 | `FreeChatConfig` — all weights + quota limits | **Verbatim constants** (Perplexity-confirmed, see §3) |
| `src/openrouter_mcp/collective_intelligence/semantic_similarity.py` | 521 | `SemanticSimilarityCalculator` + `ResponseGrouper` | **Clean-room TS** → `semanticConsensus.ts` |
| `src/openrouter_mcp/collective_intelligence/consensus_engine.py` | 660 | `ConsensusEngine` — majority-vote/agreement levels | **Reference** → reinforce `validateStage.ts` + layer F |
| `bin/secure-credentials.js` | 1111 | priority resolution + `maskApiKey` + `validateApiKey` | **Clean-room (mask+priority ONLY)** → `secretLoader.ts` (LOW prio) |

**Tools used:** `ls`/`find`/`wc` (structure), `Read` (full-file ingest of the 8 above), `rg` (CanonClaw ref scan),
Perplexity `perplexity_ask` ×3 (web grounding), `sequentialthinking` ×7 (integration synthesis).
**Deliberately NOT ported:** keytar/OS-keychain, `crypto-manager.js` AES-256-GCM, the MCP server/handlers, the
benchmark suite, `adaptive_router.py`/`cross_validator.py`/`ensemble_reasoning.py` (out of SP3 scope; YAGNI for a
local-first solo harness).

---

## 2. Precise intent captured (cited to clone file:line)

### 2.1 Quality scoring — `router.py:_score_model` (49–81)
`score = 0.4·context_score + 0.4·reputation + 0.2·feature_score (+ task affinity), clamped to 1.0`, where
- `context_score = min(context_length / 262144, 1.0)` (`router.py:53-54`, `MAX_CONTEXT_LENGTH` `constants.py:151`)
- `reputation` = **blended** static↔live (`_get_blended_reputation` `router.py:29-47`): static table per provider
  (`MODEL_REPUTATION` `constants.py:161-170`; google 0.9 / meta 0.85 / qwen 0.8 / mistral 0.75 / microsoft 0.7 /
  deepseek 0.7, default 0.5), blended with live perf only once `total_requests ≥ ADAPTIVE_MIN_REQUESTS(5)` via
  `alpha = min(reqs/30, 0.7)` → `alpha·perf + (1-alpha)·static`.
- `feature_score` = 0.5·vision + 0.5·function_calling (`router.py:63-67`).
- task affinity bonus from `TASK_MODEL_AFFINITY` (`classifier.py:83-89`; CODING→deepseek 0.15/qwen 0.10, etc).

### 2.2 Cooldown + usage rotation — `router.py:111-198`
- `report_rate_limit(model_id, 60s)` sets `_cooldowns[id]=now+60`; `_is_available` = `now ≥ cooldown_until`
  (`DEFAULT_COOLDOWN_SECONDS=60` `constants.py:152`).
- **Fairness rotation** (`_get_scored_candidates:170-198`): effective_score = `max(0, score − usage_count·0.06)`
  (`USAGE_PENALTY_FACTOR` `constants.py:159`); usage counts **decay** by subtracting the min once every active
  candidate has been used ≥1 (`router.py:170-176`) — keeps counts bounded, prevents permanent starvation.

### 2.3 Performance score — `metrics.py:get_performance_score` (169–189)
`0.5·success_rate + 0.3·latency_score + 0.2·throughput_score`, `latency_score = 1 − min(avg_latency/10000ms,1)`,
`throughput_score = min(tps/50, 1)` (`constants.py:176-180`). Atomic persistence tmp→rename (`metrics.py:113-132`).

### 2.4 Quota reserve — `quota.py:QuotaTracker` (20–104)
Atomic `reserve_and_record` under `asyncio.Lock` (`quota.py:69-93`) — check-then-increment is TOCTOU-safe.
UTC day/minute windows reset in `_maybe_reset` (`quota.py:54-64`). Limits **20/min, 50/day**
(`FREE_MINUTE_LIMIT`/`FREE_DAILY_LIMIT` `constants.py:183-184`). `QuotaExceededError` carries `reset_time`.

### 2.5 Semantic consensus — `semantic_similarity.py` (36–462)
Hybrid similarity (`calculate_similarity:60-108`): `0.30·jaccard + 0.20·levenshtein + 0.35·cosine + 0.15·ngram`,
plus short-affirmation & high-overlap boosts. `ResponseGrouper.group_responses` (399–462): normalize → dedupe
identical → **transitive** grouping at `threshold=0.7`. This is the engine that replaced the old length-based
heuristic (`consensus_engine.py:513-556` calls it).

---

## 3. Web grounding (Perplexity, 2026) — what it confirmed / changed

| Question | Finding | Effect on design |
|---|---|---|
| OpenRouter `:free` rate limits | **20 req/min, 50 req/day**; cut from 200; **≥10 credits → 1000/day**, per-min stays 20 (aibase, klymentiev, datastudios) | **Confirms** `quotaTracker` constants. `dailyLimit` becomes a **constructor param** (50 default, 1000 if credits), not hardcoded. |
| `/api/v1/auth/key` | Returns `usage`/`limit`/`limit_remaining`/`rate_limit`/`is_free_tier` (verify against live docs `openrouter.ai/docs/api/reference/limits`) | v2 enhancement: reconcile local counter vs server `limit_remaining` to avoid drift. v1 = local windows. |
| 429 / headers | Standard `X-RateLimit-Limit/Remaining/Reset` + 429 w/ retry semantics | Cooldown reads `X-RateLimit-Reset` when present, else fixed 60s. |
| Hash ↔ context bundling | Content-addressed/Merkle hashing → reproducibility + tamper-evidence; **canonicalization pitfalls: field order, encoding, CRLF↔LF, float fmt, ISO-8601 UTC** (AGEF, HDP arXiv 2604.04522, IEEE-CAI semantic caching) | **New risk surfaced:** `computeBundleHash` must be byte-stable across WSL↔Windows checkouts → add a CRLF/LF determinism test. Content-hash-keyed context assembly = future note. |
| Optimal free-model orchestration | Multifactor score w/ **reputation decay + floor/ceil**; **bounded ε-greedy** rotation; lexical-only similarity is fooled by adversarial patches → **gate on compile/test too** | Reinforces the invariant: consensus never overrides the deterministic (test) gate. Reputation blend already has the ramp; document decay as a guard. |
| Optimal dogfooding | Dual-arm (under-briefed implementer + verifier); adversarial suite (non-existent symbol, no-assert test); gold labels; no eval leakage; precision/recall metrics (HarmBench; ZenML LLM-as-judge; arXiv 2508.08322) | Locks the FACTS_TEST_WORK_STATUS dogfood: target **layer D (symbol-verify)** primary, **layer B (test-first)** secondary; Haiku gets no hint it's under test. |

---

## 4. Decision table — source → treatment → CanonClaw insertion point

| openrouter-mcp source | Treatment | CanonClaw target (NEW unless noted) | Consumers |
|---|---|---|---|
| `_score_model` + `_get_blended_reputation` + `metrics.getPerformanceScore` + affinity | Clean-room TS, **pure** | `src/ash-core/inference/freeModelScore.ts` | `scripts/lib/presets.ts` `rankPresets` (secondary sort + cooldown/rotation) |
| `QuotaTracker` (asyncio.Lock) | Clean-room TS, **Promise-mutex** | `scripts/lib/quotaTracker.ts` | executor dispatch (pre-request reserve) |
| `SemanticSimilarityCalculator` + `ResponseGrouper` | Clean-room TS, **pure** | `src/ash-core/factsheet/semanticConsensus.ts` | `validateStage.ts`, layer F `confidence.ts`, layer G2 `judge.ts` |
| `ConsensusEngine` majority/agreement | Reference → reinforce | `validateStage.ts` (vote-bloc collapse), `confidence.ts` (semantic modal freq) | — |
| `secure-credentials.js` priority + `maskApiKey` + `validateApiKey` | Clean-room (mask+priority ONLY) | `scripts/lib/secretLoader.ts` (LOW prio, gated behind core 3) | secrets from `/mnt/c/_DEVELOPMENT/.secret/` |
| `computeBundleHash` cross-env risk (from Perplexity) | Harden existing | `scripts/lib/evidenceBundle.ts` (+ determinism test) | layer H tamper-evidence |

**The load-bearing invariant (repeat):** `validateStage` filters by `(minReg ∧ repro)` *first* (`validateStage.ts:25-27`).
Semantic grouping only collapses near-duplicate **eligible** patches into one vote bloc — it can never admit a patch
the regression/reproduction tests reject. Tests are ground truth; consensus is tie-break enrichment.

---

## 5. Build order (one unit = one commit, RED-first under tdd-guard `{"guardEnabled":true}`)

1. `semanticConsensus.ts` (shared dep — build first) — `hybridSimilarity(a,b)`, `groupSimilar(texts, τ)`.
2. `quotaTracker.ts` — Promise-mutex `reserveAndRecord()`, UTC windows, `QuotaExceededError`.
3. `freeModelScore.ts` — `scoreModel(model, taskType?, metrics?)`, blended reputation, usage penalty, cooldown.
4. Rewire `validateStage.ts` — vote over semantic groups (eligible set only).
5. Rewire layer F `confidence.ts` — semantic modal frequency (fewer spurious abstentions).
6. Layer G2 `judge.ts` — semantic agreement as advisory evidence.
7. `secretLoader.ts` (LOW prio) — priority resolution + mask.
8. `computeBundleHash` CRLF↔LF determinism test (cross-env tamper-stability).
9. **Dogfood** → `FACTS_TEST_WORK_STATUS.md` (two arms; ≥1 honest promote + ≥1 caught hallucination, layer D primary).

Scoped suite each step: `bun test tests/ash/inference tests/ash/executor tests/ash/orchestration tests/ash/factsheet`.

---

## 6. Blockers / DX notes

- Top-level `free/` and `collective_intelligence/` dirs in the clone are **empty**; real source is under
  `src/openrouter_mcp/` — find the package root before searching.
- The clone ships `.claude/skills` scoped to its dir (build/test/deploy/security-ops/resilience-policy). **Do not
  invoke them** — the clone is read-only; they'd act on someone else's repo.
- Korean log strings throughout `free/` (e.g. `router.py:165,168,195`) — port the *logic*, not the messages.
- Perplexity has **no live OpenRouter doc access**; the 20/min·50/day numbers come from corroborating 2026
  third-party guides (aibase/klymentiev/datastudios) — re-verify against `openrouter.ai/docs/api/reference/limits`
  before pinning the `dailyLimit` credit-tier branch.

---

## 7. Cross-links

Extends the canonical model in `docs/agent-docs/FACTS_SYSTEM_CANONICAL_GUIDE.md` (Part A). Selection surface:
`scripts/lib/presets.ts`, `src/ash-core/inference/freeOnlyGuard.ts`. Gate surface: `src/ash-core/factsheet/`
(`validateStage.ts`, `layers/confidence.ts`, `layers/judge.ts`, `layers/mutation.ts`). Memory: `[[facts_system_arc]]`,
`[[canonclaw_strategic_pivot]]`, `[[wsl2_dual_dev_environment]]` (the CRLF/LF determinism risk).
