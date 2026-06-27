# LiteLLM Source Map — router internals for a KAME-style rotation gateway

**Date:** 2026-06-26 · **Pinned commit:** `7acc0157dffed1521dad610a5807ddd207fa9015` · **Purpose:**
a citation-dense architectural map of LiteLLM's router/cooldown/pre-call/fallback internals, so the
downstream Claude reasoning agent can **borrow / utilize / sculpt on top of LiteLLM** rather than
rebuild. Each file fetched from source + summarized for *what it does + how it relates + what we
reuse*. Companions: `…KAME-PORT-ARCHITECTURE-OPTIONS.md`,
`RESUME-2026-06-26-LITELLM-ROTATION-RESEARCH.md` (verified findings + prior-art),
`…KAME-ROTATION-EXTRACTION.md`, `…INFERENCE-RUNTIME-DECISION.md`.

> **Nothing here is locked in.** Reference for reasoning. All 21 files ✅ ingested
> (summarized-from-source — re-verify exact lines before coding). Some Cluster-4 files returned thin
> snippets; those are flagged "VERIFY".

---

## Master link list (all pinned to commit `7acc0157`)
Base = `https://raw.githubusercontent.com/BerriAI/litellm/7acc0157dffed1521dad610a5807ddd207fa9015/`

| # | Path | Cluster | Status |
|---|------|---------|--------|
| 1 | `scripts/adaptive_router_demo/README.md` | Demo / reference | ✅ |
| 2 | `cookbook/litellm_router/error_log.txt` | Demo / reference | ✅ (low value) |
| 3 | `litellm/types/llms/openrouter.py` | OpenRouter types | ✅ (VERIFY) |
| 4 | `litellm-rust/crates/core/src/router/deployment.rs` | Rust port | ✅ (stub) |
| 5 | `litellm/router_strategy/least_busy.py` | Routing strategy | ✅ |
| 6 | `litellm/router_utils/cooldown_cache.py` | Cooldown core | ✅ |
| 7 | `ui/litellm-dashboard/src/app/(dashboard)/hooks/router/useRouterFields.ts` | UI router fields | ✅ |
| 8 | `litellm/router_strategy/lowest_cost.py` | Routing strategy | ✅ |
| 9 | `litellm/llms/openrouter/common_utils.py` | OpenRouter provider | ✅ (VERIFY) |
| 10 | `litellm/router_utils/cooldown_handlers.py` | Cooldown core | ✅ |
| 11 | `litellm/router_utils/cooldown_callbacks.py` | Cooldown core | ✅ |
| 12 | `litellm/router_utils/get_retry_from_policy.py` | Retry policy | ✅ |
| 13 | `litellm/router_utils/clientside_credential_handler.py` | Credentials | ✅ |
| 14 | `litellm/router_utils/prompt_caching_cache.py` | Caching/affinity | ✅ |
| 15 | `litellm/router_utils/add_retry_fallback_headers.py` | Observability headers | ✅ |
| 16 | `litellm/router_utils/pre_call_checks/model_rate_limit_check.py` | Pre-call check | ✅ |
| 17 | `litellm/router_utils/health_state_cache.py` | Health state | ✅ |
| 18 | `litellm/router_utils/pre_call_checks/responses_api_deployment_check.py` | Pre-call check | ✅ |
| 19 | `litellm/router_utils/pre_call_checks/encrypted_content_affinity_check.py` | Pre-call check | ✅ |
| 20 | `litellm/router_utils/fallback_event_handlers.py` | Fallback core | ✅ |
| 21 | `litellm/router_utils/pre_call_checks/deployment_affinity_check.py` | Pre-call check | ✅ |

---

## Cluster 1 — Cooldown & health core (the KAME-equivalent surface)
*Relationship: `cooldown_handlers` (decide/orchestrate) → `cooldown_cache` (DualCache storage) →
`cooldown_callbacks` (Prometheus telemetry). `health_state_cache` = separate proactive store.
`get_retry_from_policy` governs retries, parallel to AllowedFailsPolicy (cooldown thresholds).*

### [10] `cooldown_handlers.py`
`_should_run_cooldown_logic()` gatekeeper; `_should_cooldown_deployment()` (error-rate threshold +
volume + exception type); `_set_cooldown_deployments()` → `cooldown_cache.add_deployment_to_cooldown()`
+ async callbacks; `_is_cooldown_required()` → cooldown on **401/404/408/429** + non-4xx, **excludes
most other 4xx + APIConnectionError**; `should_cooldown_based_on_allowed_fails_policy()` (legacy);
`_get_cooldown_deployments()/_async`. **KEY:** `time_to_cooldown` threaded through but defaults to
`router.cooldown_time or DEFAULT_COOLDOWN_TIME_SECONDS` — **no per-error-class duration in the
standard path.** Also failure-threshold-percent (`DEFAULT_FAILURE_THRESHOLD_PERCENT`,
`…_MINIMUM_REQUESTS`).

### [6] `cooldown_cache.py`  ← the O2 lever
`CooldownCacheValue` = `{exception_received(masked), status_code, timestamp, cooldown_time}` in
`DualCache` (in-mem+Redis), TTL=duration, key `"deployment:{model_id}:cooldown"`.
`add_deployment_to_cooldown()` **accepts a per-entry `cooldown_time`** (*"if dynamic cooldown time is
set for the model/deployment, use that"*); `get_active_cooldowns()` → `[(model_id, value)]`;
`get_min_cooldown()`. **The cache already supports per-entry durations** → a KAME brain can write
class-specific durations here. **Single most important reuse point.**

### [11] `cooldown_callbacks.py`
`router_cooldown_event_callback` → Prometheus `set_deployment_complete_outage` +
`increment_deployment_cooled_down` (labels: model_name/model_id/api_base/api_provider/exception_status).
**FREE observability** of "which key cooled & why" for `dash`/O4.

### [17] `health_state_cache.py`
`DeploymentHealthStateValue` = `{is_healthy, timestamp, reason}`; single dict under
`"litellm:health_check:deployment_health_state"` in DualCache. **Staleness-at-read** (entries older
than threshold → treated healthy/unknown → auto-recovery, mirrors KAME's lazy `sick_until<now`).
Methods `set_deployment_health_states` (TTL 1.5× staleness), `get_unhealthy_deployment_ids`/async.
Proactive (health-check) vs cooldown (reactive failure). Single-entry deployment-centric → refactor
for per-key.

### [12] `get_retry_from_policy.py`
`get_num_retries_from_retry_policy()` maps exception → retry count via `RetryPolicy`
(`AuthenticationErrorRetries`/`TimeoutErrorRetries`/`RateLimitErrorRetries`/
`ContentPolicyViolationErrorRetries`/`BadRequestErrorRetries`) by `isinstance`. **Confirms per-class
RETRY differentiation** (parallel to `AllowedFailsPolicy` for cooldown thresholds) — still NOT
cooldown *duration*.

---

## Cluster 2 — Pre-call checks (pre-emptive filtering before a 429)

### [16] `pre_call_checks/model_rate_limit_check.py`  ← throughput win
`ModelRateLimitingCheck`. `_get_deployment_limits()` reads tpm/rpm (top-level → `litellm_params` →
`model_info`). `pre_call_check()/async_…` use DualCache minute-keys
`"{model_id}:{deployment_name}:tpm:{minute}"`: TPM read-then-raise; RPM **atomic incr-then-raise**;
429 + `retry-after:60`. `log_success_event()` increments TPM by `total_tokens`. **Reuse directly:**
set each FREE key's real rpm/tpm in `litellm_params` → LiteLLM hard-blocks before wasting a call.
**#1 native free-tier maximizer.**

### [21] `pre_call_checks/deployment_affinity_check.py`
`DeploymentAffinityCheck` = stickiness. `async_filter_deployments()` narrows pool to one preferred
deployment; mechanisms = Responses-API continuity / **api-key affinity** / session-id affinity. Keys
`"deployment_affinity:v1:{model_group}:{hashed_user_key}"` (+session). **Tradeoff: affinity REDUCES
key spread → keep OFF for max rotation;** enable only when prompt-cache hits beat throughput.

### [19] `pre_call_checks/encrypted_content_affinity_check.py`
`EncryptedContentAffinityCheck` pins follow-up Responses-API requests to the deployment that made
encrypted items (decodes model_id from `encitem_…`/`litellm_enc:`); fallback to same
`(api_base, api_key)`; raises rather than mis-route. Pattern worth stealing: *embed model_id in the
returned id to route back.* Niche for us.

### [18] `pre_call_checks/responses_api_deployment_check.py`
`ResponsesApiDeploymentCheck` decodes model_id from `previous_response_id` → pins follow-up.
**DEPRECATED** for `DeploymentAffinityCheck(enable_responses_api_affinity=True)`. Niche.

---

## Cluster 3 — Retry / fallback + routing strategies

### [20] `fallback_event_handlers.py`
After retries exhaust: `run_async_fallback()` loops fallback model groups calling
`kwargs['original_function']` until success; `get_fallback_model_group()` resolves **exact → stripped
(provider-prefix) → '*' generic**; `fallback_depth >= max_fallbacks` guards infinite loops;
`log_success_fallback_event()`/`log_failure_fallback_event()` fire registered `CustomLogger`s;
`_check_non_standard_fallback_format()` (param-override fallbacks). **Reuse:** cross-group failover
when a whole key-group is exhausted = our `free-coder→free-chat→free-any` chain.

### [15] `add_retry_fallback_headers.py`
`add_retry_headers_to_response()` → **`x-litellm-attempted-retries`**, `x-litellm-max-retries`;
`add_fallback_headers_to_response()` → **`x-litellm-attempted-fallbacks`**,
`x-litellm-fallback-errors` (JSON). **NOTE:** this util does **not** add `x-litellm-model-id` /
`-model-group` (those come from elsewhere). **Reuse:** a client/OpenCode can read retry/fallback
counts from response headers.

### [5] `least_busy.py`
`LeastBusyLoggingHandler` tracks in-flight counts per deployment: `log_pre_api_call()` increments,
`log_success_event()`/`log_failure_event()` decrement; `_get_available_deployments()` picks min
active; DualCache key `"{model_group}_request_count"`. Concurrency-aware (vs usage-based-v2 which is
RPM/TPM-aware, vs KAME RPM-window+LRU). Useful when latency varies widely across keys.

### [8] `lowest_cost.py`
`LowestCostLoggingHandler.async_get_available_deployments()`: cost from model-cost-map → filters by
`item_tpm+input>tpm` / `item_rpm+1>rpm` → sorts by cost. **Irrelevant for an all-FREE pool** (cost≈0
→ degenerates to first-passing-RPM). Prefer usage-based-v2 / least-busy / shuffle for free tiers.

---

## Cluster 4 — Credentials, caching, OpenRouter, Rust, UI, demos

### [13] `clientside_credential_handler.py`  ← per-request key injection
`is_clientside_credential()` (keys `api_key`/`api_base`/`base_url`); `get_dynamic_litellm_params()`
merges request creds + **clears admin-sensitive fields** (`_ADMIN_CONFIG_FIELDS_TO_CLEAR_ON_BASE_OVERRIDE`:
org, extra_body, aws/azure/oci tokens…) when base is overridden (security boundary). **KEY:** LiteLLM
**accepts an `api_key` at REQUEST time** → an upstream rotation layer (O3b sidecar) could pass the
chosen key per call; and the security model for not leaking admin creds is already designed.

### [14] `prompt_caching_cache.py`
`PromptCachingCache`: `extract_cacheable_prefix()` (up to last `cache_control` block),
`get_prompt_caching_cache_key()` → `"deployment:{sha256}:prompt_caching"`, `add_model_id()`/
`get_model_id()` (5-min TTL). Routes same cacheable prefix → same deployment for **provider cache
hit = token/cost savings.** The one affinity worth enabling for us.

### [9] `llms/openrouter/common_utils.py`  (VERIFY)
Snippet showed only `class OpenRouterException(BaseLLMException)`. Error-response parsing (429/quota
→ standard exception types that drive cooldown) lives in a sibling module — **VERIFY** how OpenRouter
429/quota normalize, since OpenRouter is our biggest free-key provider.

### [3] `types/llms/openrouter.py`  (VERIFY)
Snippet showed `OpenRouterErrorMessage` TypedDict `{message, code, metadata}`. Provider-preferences /
routing/sort / `allow_fallbacks` types **not visible** — **VERIFY** the full module: OpenRouter has
its OWN provider routing (sort by price/throughput, allow_fallbacks) that could complement ours.

### [4] `litellm-rust/.../router/deployment.rs`  (STUB)
Only `Deployment{model_name, litellm_params}` + `LiteLLMParams{model, api_key, api_base}`
deserialization + a JSON parse test. **No router/cooldown/RPM/rotation logic.** → litellm-rust is
early scaffolding, **NOT a usable substrate** for a Rust sidecar today.

### [7] `ui/.../useRouterFields.ts`
Generic hook: `RouterSettingsField` {field_name, field_type, field_description, field_default,
options, ui_field_name, link} + `RouterFieldsResponse` {fields[], routing_strategy_descriptions}.
Fetches **`/router/fields`** from the backend — the **canonical operator-knob list lives at that
endpoint** (hit it on a running proxy to enumerate every router setting).

### [1] `scripts/adaptive_router_demo/README.md`
**Adaptive router** = multi-armed bandit (Beta distributions) learning per `(request_type, model)`
success → shifts traffic to better performers (`adaptive_router/state` in model_list,
`SIGNAL_GATE_MIN_MESSAGES`). Run: `uv run litellm --config …/adaptive_router_example.yaml`. Newer,
**quality/cost-oriented, NOT key-rotation** — orthogonal; could layer on top for model-quality
selection later.

### [2] `cookbook/litellm_router/error_log.txt`  (low value)
Mostly JSON-parse / `'Response' object has no attribute 'get'` errors; incomplete/corrupted; no
429/cooldown/fallback sequences. Not useful as a rotation example.

---

## INTEGRATION SUGGESTION PLAN (synthesis — NON-BINDING)
*Grounded in the 4-thought sequential-thinking chain this session. The goal: reuse LiteLLM's rich
primitives; add ONLY KAME's genuine IP (class-specific cooldown duration + Retry-After honoring).*

### What LiteLLM already gives us (REUSE — do not rebuild)
| Need | Native primitive | File |
|---|---|---|
| Spread load across keys | `usage-based-routing-v2` (`LowestTPMLoggingHandler_v2`, Redis) | (router_strategy) |
| **Pre-empt 429s (max free/min)** | `ModelRateLimitingCheck` per-key rpm/tpm hard cap | [16] |
| Bench dead keys fast | `AllowedFailsPolicy.AuthenticationErrorAllowedFails:0` | (types/router) |
| Per-class retry counts | `RetryPolicy` | [12] |
| Cross-group failover | `run_async_fallback` (exact→stripped→'*') | [20] |
| **Per-entry cooldown duration storage** | `cooldown_cache.add_deployment_to_cooldown(cooldown_time=…)` | [6] |
| Free "which key cooled & why" | `router_cooldown_event_callback` → Prometheus | [11] |
| Per-request key injection | `get_dynamic_litellm_params` (clientside creds) | [13] |
| Cache-hit routing (token savings) | `PromptCachingCache` | [14] |
| Custom selection plug-in | `CustomRoutingStrategyBase` + `set_custom_routing_strategy` | (router) |
| Auto-recovery health pattern | `health_state_cache` staleness-at-read | [17] |
| Enumerate all knobs | `GET /router/fields` | [7] |

### The only real gap (= KAME's IP to ADD)
Compute a **class-specific cooldown duration** (daily-quota→~1h, per-minute→~60s, auth→long-bench)
and **Retry-After/RetryInfo-derived** duration from a classified failure — then write it via
`cooldown_cache.add_deployment_to_cooldown(model_id, cooldown_time=<class_duration>)`. (Mid-stream
recovery is not solvable natively or in KAME — buffered streaming sidesteps it.)

### Recommended sequencing (defer bespoke build until measured)
- **STAGE 0 — PROVE + MEASURE (native O1, zero bespoke):** `.env` + install litellm; per-key
  `rpm`/`tpm` in `litellm_params`; `routing_strategy: usage-based-routing-v2`; `optional_pre_call_checks:
  [enforce_model_rate_limits]`; `allowed_fails_policy {AuthenticationErrorAllowedFails: 0,
  RateLimitErrorAllowedFails: 1}`; `retry_policy`; `fallbacks` chain; `cooldown_callbacks`→Prometheus.
  Sustained free-tier load test → **baseline requests/day before exhaustion.** May suffice for v1.
- **STAGE 1 — DECIDE** only if STAGE 0 fails *because* of cooldown-duration/Retry-After: choose
  **O2** (Python `CustomRoutingStrategyBase` writing per-entry `cooldown_time` into `cooldown_cache`;
  native-adjacent, in-proxy) vs **O3b** (TS/Bun sidecar owning the classifier+health map, calling
  LiteLLM as transport via clientside-credential per-request key or group aliases). Stack-purity ⇒
  O3b; min-infra/native-adjacent ⇒ O2.
- **STAGE 2 — BUILD the brain:** port KAME's 6 pure units (`…KAME-ROTATION-EXTRACTION.md`) into the
  chosen home; REUSE usage-based-v2 base, `ModelRateLimitingCheck`, fallback chain, Prometheus.
- **STAGE 3 — OBSERVE:** O4 OpenCode read-only tool over Prometheus / a `/pool_snapshot` endpoint.

### Decision-gating spike (the experiment that picks O2 vs O3b)
**Can a `CustomRoutingStrategyBase` (or a failure callback) set a per-deployment `cooldown_time`
dynamically via `cooldown_cache`?** If YES → O2 is genuinely native-adjacent and **no separate
sidecar is needed**. If NO/awkward → O3b. This is THE experiment to run first in code.

### Prior-art to mine (study before building)
`Mirrowel/LLM-API-Key-Proxy` (thin proxy + rotator lib + **error classification + cooldown** — closest
O3b analog) · `berry-13/key-cycle-proxy` (Node multi-key reverse proxy) · OpenClaw #8615 (multi-key
load-balance/fallback feature thread; notes key-leak-into-context risk). **Discard:** litellm-rust
(stub) · MCP-server router (rejected) · affinity-ON (reduces spread; keep `PromptCachingCache` only).
