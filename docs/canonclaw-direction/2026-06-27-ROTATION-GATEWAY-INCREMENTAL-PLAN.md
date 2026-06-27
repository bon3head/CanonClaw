# Rotation Gateway — Incremental Build Plan (own-brain-rent-transport)

**Date:** 2026-06-27 · **Decision:** `docs/decisions/ADR-0004-rotation-gateway-own-brain-rent-transport.md` ·
**Status:** PLAN (research/docs-only). **Executing S0+ = first production code → needs explicit operator go-ahead.**
**facts>vibes:** every stage traces to a validated atom or extracted pseudocode; no stage is "done" on vibes —
done = TDD test passes + DONE-WHEN verified (+ `.facts` entry where flagged).

Sources: atom verdicts in `…-IDEA-B-VALIDATION-LEDGER.md`; pseudocode in `…-CLEANROOM-EXTRACTION.md` (§3/§7);
existing TS substrate in `src/ash-core/{inference,vault,audit}`; LiteLLM v1.89.2 in `.venv`; keys at
`/mnt/c/_DEVELOPMENT/.secret/accs_n_keys_AI.txt`. Home: `src/ash-core/inference/gateway/*` behind `InferencePort`.

## Dependency graph / critical path
`S0 → S1 → {S2, S3} → S4 → S5 → S6`. **Critical path = S0 → S1 → S5** (S5 = the moat that makes this CanonClaw,
not just another gateway). S2/S3 parallelizable after S1. Cross-cutting on every stage: TDD red-first (`bun:test`),
one stage = one commit, Fact-Sheet entries for stage claims, all §8 invariants (no push/`add -A`/`--no-verify`/
`.facts` edits).

---

## S0 — Transport baseline (de-risk the rent-LiteLLM bet) · MEASURE-FIRST
- **Build:** `.env` (chmod 600, never committed) derived from the master key file → minimal LiteLLM proxy config
  (`infra/litellm/litellm-config.yaml` exists) with **2–3 FREE providers** → boot proxy → one raw
  `/v1/chat/completions` call.
- **Source/atoms:** A2/B2 (rent seam), RESUME §I "prove native LiteLLM" (never run before).
- **DONE-WHEN:** a fetch to the local proxy returns a free-model completion; keys live ONLY in `.env`/proxy
  (never echoed); the hop latency is **measured** (empirical A4).
- **RISK GATE:** if the proxy won't cleanly serve free providers, or latency is unacceptable → **revisit
  rent-vs-own transport BEFORE building the brain** (the architecture decision's deferred measurement).

## S1 — Rotation MVP (the brain, thinnest vertical slice) · CRITICAL PATH
- **Build:** TS `KeySelector` (KAME `_get_best_key` RPM-aware LRU + anti-dogpile, in-mem health map) + single
  `classifyError` (KAME 7-class, 5xx-wins) + `vault` JIT-decrypt→`ZeroizingString`→dispose around the call +
  one `InferencePort` adapter that injects the selected key into the LiteLLM-proxy call + `MerkleChain` audit
  entry per attempt.
- **Source:** CLEANROOM §3 (`_get_best_key`, `_classify_error`, `_mark_key_health`); `vault/zeroizable-string.ts`,
  `audit/merkle-chain.ts`, `inference/inferencePort.ts`.
- **DONE-WHEN (TDD):** (i) simulated 429 → selector rotates to another key + cools the first per-class;
  (ii) key plaintext absent outside the `ZeroizingString` scope (test asserts buffer disposed); (iii) every call
  appends a Merkle entry, `verify()` passes, tamper → `verify()` fails; (iv) `freeOnlyGuard` rejects a non-free model.
- **Pillars:** 2 (custody), 3 (audit), 6 (free-only), partial 4 (agent calls the port, never sees keys).
- **RISK GATE:** hop latency too high for interactive coding → swap transport to Bun-native for the hot path
  (reversible — behind the port).

## S2 — Rate intelligence (parallel after S1)
- **Build:** sliding-window per-(provider,model,keyId) tracker (circular buffer — our fix to FLG's unbounded array)
  RPM/RPD/TPM/TPD + pre-flight `would_exceed_token_limit` gate + token estimator + KAME per-kind adaptive cooldown
  ceilings (per_minute 300s / daily 3600s / server 90s) + `_thaw_server_cooled` on post-outage success. Use the
  vault's opaque keyId (not key suffix).
- **Source:** CLEANROOM §3 `rate_tracker` + `token_estimator` + KAME `_mark_key_health`/`_thaw`; `PROVIDER_FREE_LIMITS`.
- **DONE-WHEN:** a key at RPM is skipped pre-send; a pre-flight TPM-exceed reroutes; daily-marked 429 cools 1h while
  per-minute honors the provider hint; fast-thaw shortens only server cooldowns. Pillars 5 (usage observable), 1 (provenance).
- **RISK GATE:** restart-loses-cooldowns causes dead-key re-probe storms → add SQLite/file persistence (B7, deferred until measured).

## S3 — Provider resilience (parallel after S1)
- **Build:** provider-level `PenaltyTracker` (penalty+3/429, decay 1/120s) ordering the fallback chain; round-robin
  among equal-penalty; status-aware retry (429→rotate+cool+penalty; 5xx→backoff; timeout→skip); bounded queue on
  all-429 (shared client, expire pending, audit on completion — our fixes).
- **Source:** CLEANROOM §3 `router.py` PenaltyTracker + `_select_provider` + `route_request` + `request_queue`.
- **DONE-WHEN:** with provider A penalized, router prefers B; all-429 enqueues then drains with `[5,15,30,60]s`
  backoff; queue completions audited. Proves the two-layer split (provider penalty × key carousel).

## S4 — Cross-provider compatibility
- **Build:** model alias/tier/family resolution (config-driven, free-only filtered) + OpenAI↔Gemini tool-call +
  format translation (with our stable-ID + per-group-merge fixes).
- **Source:** CLEANROOM §3 `smart_router` + `tool_call_translator` + `format_translator`.
- **DONE-WHEN:** `"gpt-4"` → a free model; a tool-calling request to a Gemini-format free provider round-trips
  function calls. Enables coding-agent function-calling across free providers.

## S5 — THE MOAT (control-plane + Fact-Sheet + hardening) · CRITICAL PATH
- **Build:** secret-free, scoped **control-plane API** (key-health / rotation-state / quota / cooldown + immutable
  audit read) drivable by BOTH a Claude orchestrator (tool) and a CLI; `fgk-` gateway keys + roles + timing-safe
  compare; analytics over the Merkle log; hardening — loopback-only bind, admin-auth, egress allow-list, the agent
  process cannot read the key file.
- **Source:** §4 moat; CLEANROOM §3 `gateway_auth` + `request_db`→MerkleChain; perplexity B6 (loopback/OS-keychain/
  egress/OWASP-LLM01); AGENTIC_CONTRACT categorical-superiority gate.
- **DONE-WHEN (categorical-superiority E2E → `.facts`):** a prompt-injected agent CANNOT exfiltrate a key via the
  gateway; audit tampering is detected (`verify()` fails); a forged `fgk-` token is rejected (timing-safe). Pillars 4+5.
- **RISK GATE:** if the categorical-superiority `.facts` section is not green, the "secure / better than OpenClaw"
  claim is **forbidden** (AGENTIC_CONTRACT final mandate).

## S6 — Surface (CLI / TUI)
- **Build:** Bubbletea TUI subset — **Keys / RateTracking / Logs / Fallbacks** — over the control-plane API +
  free-only model auto-discovery. NOT the 18-tab dashboard.
- **Source:** §5 (REJECT dashboard breadth, keep API surface); harness CLI/WebUI vision.
- **DONE-WHEN:** operator can view key health + rotation state + tail the audit log + reorder fallbacks from the TUI.

---

## YAGNI — explicit defer list (do NOT build until proven needed)
OAuth provider flows (`oauth_manager`), benchmarks, combos-as-product, sticky sessions (until multi-turn needs it),
cost-savings reporting, 18-tab dashboard breadth, Redis (in-mem suffices single-agent — B7).

## Reversibility note
Transport is an infrastructure adapter behind `InferencePort`; LiteLLM↔own-adapters is an infra-layer swap that
never touches the domain (gentleman-book MySQL→PostgreSQL). The biggest uncertainty is de-risked structurally.