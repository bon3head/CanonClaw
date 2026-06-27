# Idea-B Validation — Live Ledger (atom verdicts + progress)

**Date opened:** 2026-06-27 · **Plan:** `2026-06-27-IDEA-B-VALIDATION-PLAN.md` · **Mode:** research/docs
only. Fill **additively** — each atom cluster checkpoints here before moving on (drift guard DG-6).

**Verdict legend:** ✅ VALIDATED · ❌ REFUTED · 🔧 REFINED · 🔬 OPEN-SPIKE · ⬜ not started.

---

## Progress log (newest last)
- **2026-06-27** — Phase 0: plan + ledger + dogfood skeletons written; adaptive cron loop created
  (id recorded below); Phase 1 subagent review dispatched. Research clusters A–D not yet started.
- **2026-06-27** — Phase 1 GATE PASSED: verdict MINOR-FIX (no re-review). Applied all 8 fixes: +atoms
  A4/B6/B7/B8; broadened seqthinking mandate (DG-7); +DG-8 (optimality over quirk); Phase-2 branch-state
  preamble; dogfood content contract; Phase-5-before-loop-deletion guard. Loop prompt updated to match.
  Plan FROZEN. Next: Phase 2 cluster A (loop-driven).
- **2026-06-27** — Phase 2 CLUSTER A done (runtime/language). **MAJOR FINDING:** Idea B is NOT greenfield —
  the codebase already ships TS clean-room primitives for the inference port, LiteLLM adapter, KAME-style
  quota tracker, key-custody (ZeroizingString) and immutable audit (MerkleChain). A1✅ A2🔧 A3✅ A4✅, plus
  code-grounded head-start B1✅ B3✅ B5✅(half) B7🔧 D2🔧. Architectural refinement: the gateway is an
  OpenAI-compatible endpoint ⇒ **host-decoupled** (A2 low-stakes for Idea B). Next: cluster B (seam/security).

## Adaptive loop registry
- Active cron id: **771bc531** (durable, recurring `17 */3 * * *`, created 2026-06-27, auto-expires 7d).
  (Superseded 5da3c0f1 when the plan was frozen post-review.)
- Replacement count: 1 · Last "CURRENT FOCUS": Phase 2 cluster A (runtime/language A1–A4).
- Protocol: each fire self-replaces (CronDelete self + CronCreate adapted successor) and prunes duplicates;
  deletes outright on completion. See PLAN §6.

---

## Atom verdict table

| Atom | Claim (abbrev) | Verdict | Primary source | Pain-point patched (cite) | Clean-room DNA | Notes |
|---|---|---|---|---|---|---|
| A1 | Sidecar = TS/Bun for stack-purity | ✅ | `src/ash-core/inference/*.ts` + `executor/*.ts` all TS | polyglot-maint / stack-purity | own substrate | gateway = COMPOSE existing TS port+adapter, not greenfield |
| A2 | OpenCode host vs Crush/Go (ADR-0003) | 🔧 | perplexity 2026 + `executor/openCode*Adapter.ts` | runtime lock-in / DX | opencode adapters wired | **gateway is HOST-DECOUPLED** (OpenAI-compat HTTP) → A2 doesn't gate gateway lang; keep OpenCode host; Crush=REC-2(b) only if Go aids the proxy (unsupported) |
| A3 | Bun OpenAI-compat gateway + streaming feasible | ✅ | Bun docs `oven-sh/bun` http/sse.mdx | streaming-proxy feasibility | greenfield (Bun.serve) | `Response(upstream.body)` passthrough; `server.timeout(req,0)`; `cancel()` on disconnect; ReadableStream+async-gen |
| A4 | Front-proxy latency/hop overhead acceptable | ✅ | perplexity forum synth + Bun streaming | DX latency | greenfield | localhost colocation ≈ sub-ms; SSE **passthrough not buffering**. ⚠️TENSION w/ D3 (buffering aids retry, hurts latency) |
| B1 | Hexagonal: rotation = infra adapter behind port | ✅ | `inference/inferencePort.ts:4`, `executor/executorPort.ts:3` | tangled infra | own code | ports ALREADY exist |
| B2 | Front-of-LiteLLM seam: per-req key + class cooldown | ⬜ | | | | decision-gating spike (cluster B) |
| B3 | Server-side key custody, masked, off agent context | ✅ | `vault/zeroizable-string.ts` (MASTER_SPEC §5.1) | key-leak-into-context (OpenClaw #8615) | own code | ZeroizingString 3-pass erase + FinalizationRegistry |
| B4 | KAME 7-class state machine maps to 2026 errors | ⬜ | | | | cluster B |
| B5 | Immutable audit log + dual-mode control API | ✅ | `audit/merkle-chain.ts` (MASTER_SPEC §6.1) | audit tampering | own code | SHA256(prev‖entry), verify(), head in OS keychain (audit-log half; control-API half = cluster B) |
| B6 | Sidecar security attack surface hardenable (no HSM) | ⬜ | | | | cluster B; feeds categorical-sup |
| B7 | Cooldown state store: file-atomic vs Redis (local-first) | 🔧 | `inference/quotaTracker.ts` | LiteLLM state/budget bugs (HN 45986731) | own code (clean-room of openrouter-mcp) | in-mem **atomic synchronous reserve, no mutex** (test-proven); file/Redis persistence still OPEN |
| B8 | Sidecar observability (Prometheus + per-decision logs) | ⬜ | | | | cluster B |
| C1 | Coexists with factsheet/CI control | ⬜ | | | | cluster C |
| C2 | Defeats OpenClaw failure classes (categorical-sup) | ⬜ | | | | cluster C |
| C3 | Composable agent-first config beats YAML pain | ⬜ | | | | cluster C |
| D1 | KAME portable (license + technical) | ⬜ | | | | cluster D |
| D2 | openrouter-mcp consensus reusable for council | 🔧 | `inference/quotaTracker.ts` header (clean-room of openrouter-mcp `free/quota.py`) | — | openrouter-mcp | reuse PROVEN once (quota); consensus module itself still to verify |
| D3 | Buffered streaming sidesteps mid-stream limit | ⬜ | | | | cluster D — resolve A4 tension here |

## Decisive-question rollup
- **Q1 seam (B2/D3/B7):** _pending cluster B_ — but B7 partly answered: in-mem atomic state works single-agent.
- **Q2 language (A1/A2/A3/A4):** **ANSWERED → TS/Bun.** Settled by existing TS substrate (A1✅) + Bun streaming
  feasibility (A3✅) + acceptable localhost latency (A4✅). Gateway is host-decoupled, so OpenCode-vs-Crush (A2)
  does NOT change this. Go would have to re-port 5 existing TS primitives to compete — net negative (DG-8 honest).
- **Q3 moat (C2/C3+council):** _pending cluster C_ — early signal: custody (B3✅) + immutable audit (B5✅)
  primitives already exist, which competitors lack.

## Two-recommendation draft (sharpened each phase)
- **REC-1 (strengthening):** "Compose, don't build" — assemble the EXISTING TS primitives (`inferencePort`,
  `liteLLMAdapter`, `quotaTracker`, `vault/ZeroizingString`, `audit/MerkleChain`) + the KAME 7-class brain
  into a Bun OpenAI-compatible rotation gateway in front of LiteLLM. Feasibility much higher than assumed.
- **REC-2 (candidate narrowing):** Go-native/Crush gateway looks WEAK (would discard the TS substrate; no
  proxy advantage found). Leading REC-2 = **Idea A "Sculpt LiteLLM"** (Python custom strategy) as the
  fast/max-reuse fallback — pending the cluster-B seam spike (B2) which decides how much brain we must own.

## Per-atom evidence blocks
### Cluster A (2026-06-27)
- **A1 (TS/Bun):** `src/ash-core/inference/{inferencePort,liteLLMAdapter,quotaTracker,freeModelScore,freeOnlyGuard}.ts`,
  `vault/zeroizable-string.ts`, `audit/merkle-chain.ts`, `executor/*.ts` — entire substrate is TS. A polyglot
  gateway would fork maintenance; TS keeps one port/adapter model. VERDICT ✅.
- **A2 (host):** perplexity (web+social, 2026): OpenCode=flexible/model-agnostic/local, Crush=polished UX/MCP
  plugins, sentiment split; OpenCode RCE reports "tied to misconfig/insecure plugins." Local: `executor/openCodeAdapter.ts`,
  `openCodeServerAdapter.ts`, `opencodeClient.ts`, `writeOpencodeConfig.ts` already integrate OpenCode (TS).
  KEY: gateway exposes OpenAI-compat HTTP ⇒ any runtime can point at it ⇒ host choice is orthogonal to gateway
  lang. VERDICT 🔧 (keep OpenCode host; gateway TS regardless; ADR-0003 leans OpenCode).
- **A3 (Bun streaming):** Bun docs (github.com/oven-sh/bun docs/guides/http/sse.mdx): SSE via `ReadableStream`
  and async generator; `Response` accepts upstream `fetch().body` / any async iterable (proxy passthrough);
  `server.timeout(req,0)` for long streams; `cancel()` on client disconnect. VERDICT ✅.
- **A4 (latency):** perplexity forum synth — proxy adds tens→low-hundreds ms PER HOP, dominated by network
  topology; SSE passthrough (minimal buffering) preserves chunk arrival; colocate proxy w/ inference. Our case
  = single-user local-first ⇒ localhost hop ≈ sub-ms ⇒ negligible. ⚠️ TENSION: buffering (D3, for mid-stream
  retry) trades latency — resolve in cluster B/D (retry pre-first-chunk, passthrough after). VERDICT ✅(refined).

### Code-grounded head-start (recorded in cluster A; deepen in B)
- **B1:** `inference/inferencePort.ts:4` (`InferencePort.chat`), `executor/executorPort.ts:3` (`ExecutorAdapter`).
- **B3:** `vault/zeroizable-string.ts` `ZeroizingString` (3-pass random/inverted/zero erase, FinalizationRegistry).
- **B5:** `audit/merkle-chain.ts` `MerkleChain` (SHA-256(prev‖canonical-json(entry)), `verify()`, head in OS keychain).
- **B7:** `inference/quotaTracker.ts` — daily+minute, **synchronous check→increment = atomic, no mutex** (doc'd,
  concurrent-reserve test); `QuotaExceededError.resetTime`. File/Redis persistence = the open question.
- **D2:** `quotaTracker.ts` header states it is a clean-room of openrouter-mcp `free/quota.py` ⇒ porting
  openrouter-mcp logic into CanonClaw TS is already proven once.
