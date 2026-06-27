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
- **C-MF2 (Phase-5 council R2) — sidecar acceptance criteria, now part of S0 DONE-WHEN:** measure the LiteLLM
  sidecar **memory footprint on 8GB**; define **process supervision + startup ordering** (proxy-up-before-gateway);
  and **pin the LiteLLM version** (schema drift is proven — `usage-based-routing-v2`→Redis). These measurements are
  the inputs to the rent-vs-own reversibility call. If the sidecar is too heavy/fragile → swap to Bun-native
  transport (reversible, behind the port).

### S0-READINESS — research-validated (2026-06-27, before any code) · facts>vibes
Sources: LiteLLM routing doc (primary, `docs.litellm.ai/docs/routing`) + perplexity P-A/P-B/P-C
(`docs/proxy/prod`, `docs/proxy/configs`, `docs/proxy/master_key_rotations`). All findings cite primary source —
no behavior assumed. This section makes S0 buildable "intelligently"; it is the stress-test output the operator asked for.

- **F1 — native key-rotation is CONFIG, confirmed (refines B2).** N `model_list` entries sharing one `model_name`,
  each `litellm_params.api_key: os.environ/<VAR>`, = an N-key pool. On a `429`, `num_retries` **rotates to a
  DIFFERENT deployment** (the failed one is excluded via `metadata._failover_excluded_ids`); `RateLimitError`
  gets exponential backoff; generic errors retry immediately. So key-rotation-on-429 is **native**, not something
  S0 must build. `cooldown_time` + `allowed_fails` cool an individual deployment (keyed by a deterministic hash of
  `litellm_params` ⇒ per-key) and auto-recover. `allowed_fails_policy` (`RateLimitErrorAllowedFails`,
  `ContentPolicyViolationErrorAllowedFails`) + `retry_policy` (`RateLimitErrorRetries`, `BadRequestErrorRetries`)
  decouple thresholds/retries by error type — a COARSE map of our KAME 7-class (our brain refines what LiteLLM
  buckets crudely; that refinement is the S1 moat, not S0).
- **F2 — ⚠ GOTCHA that changes the S0 config (the key stress-test result).** The repo's
  `infra/litellm/litellm-config.yaml` sets `routing_strategy: usage-based-routing-v2`, which **requires Redis**
  to track TPM across instances. That contradicts ADR-0004 / atom B7 (no Redis for single-agent local-first).
  → **S0 baseline uses `routing_strategy: simple-shuffle`** (Redis-free; weight- and rpm/tpm-aware; random
  fallback). Defer `usage-based-routing-v2` until Redis is independently justified. **Do NOT boot S0 against the
  existing config unchanged** — write a minimal S0 config (2–3 free providers, `simple-shuffle`).
- **F3 — env/secret boot gotchas (→ feed S5 hardening).** `api_key: os.environ/<VAR>` resolves at **proxy
  startup** — rotating a key needs a restart (no hot-reload). Bind to **`127.0.0.1` only**; set a `master_key`;
  never echo `os.environ`. (master-key rotation has a documented procedure — `docs/proxy/master_key_rotations`.)
- **F4 — TDD-for-S0 (confirmed split, satisfies strict TDD Guard).** Hermetic UNIT tests inject a `fetchFn` and
  use **hand-written streaming SSE fakes** (preferred over record/replay cassettes for SSE determinism); drive
  retry/rotation with a **counter-based fetchFn** emitting deterministic 429/5xx sequences; use **fake timers**
  for backoff so tests are instant. A **separate, env-gated live smoke** (`tests/smoke/`, `SMOKE_LITELLM=1`,
  excluded from the unit loop) hits the real proxy and **measures latency** — never in the TDD-guard one-test loop.
- **F5 — secrets (confirmed).** `.env` `chmod 600` inside a `chmod 700` dir on the **native Linux fs** (the repo
  `~/projects/CanonClaw` is native ✅; the master file at `/mnt/c/_DEVELOPMENT/.secret/…` is read **once** to
  populate `.env`, never the runtime path). `.gitignore` + a secret-scan pre-commit (detect-secrets/git-secrets);
  load without logging; **spawn the LiteLLM child with an explicit minimal env** so the agent process can't read
  the parent's full secret env (→ Pillar 4 / S5); audit `/proc/<pid>/environ`. Graduate to age/sops only if/when
  cross-machine.

**S0 DONE-WHEN (refined by the above):** (a) `.env` populated from the master file for 2–3 free providers
(chmod 600); (b) a **minimal S0 config** with `routing_strategy: simple-shuffle` (NOT the repo's usage-based-v2);
(c) proxy boots bound to `127.0.0.1` with a `master_key`; (d) one `/v1/chat/completions` returns a free-model
completion (keys never echoed); (e) **hop latency measured** (empirical A4); (f) the hermetic-unit + gated-smoke
test scaffold exists per F4. RISK GATE unchanged (latency/serve-fail → revisit rent-vs-own before the brain).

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
- **C-MF1 (Phase-5 council R1) — justify the custom carousel before building it:** empirically compare
  **LiteLLM-native rotation vs the KAME key carousel on FREE providers**. The council's honest finding: LiteLLM's
  native rotation is largely sufficient for paid tiers, so the KAME brain must earn its place on **free-tier edge
  cases** (daily-vs-minute, misleading retry hints, Groq compound delays) + being the per-attempt integration point
  for custody+audit. Build the custom carousel **only if it measurably beats native on free-tier edges**; otherwise
  rent rotation too and concentrate the build on the MOAT (S5). The moat — not rotation superiority — is the primary
  reason to own the brain (ADR-0004 Amendment R1).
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