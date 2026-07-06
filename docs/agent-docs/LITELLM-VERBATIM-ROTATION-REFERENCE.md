# LiteLLM 1.89.2 — Verbatim Rotation Reference (captured 2026-07-06)

Primary-source excerpts backing the rotation-guard spec. Every block below is VERBATIM from
the installed pin (`.venv/lib/python3.12/site-packages/litellm`, version 1.89.2 via
`pip show`), operator-supplied raw docs, or cited web docs. Re-verify on any litellm upgrade.

## 1. Cooldown time decision chain — `router.py:7321-7339`

```python
            # Determine cooldown time with priority: deployment config > response header > router default
            deployment_cooldown = litellm_params.get("cooldown_time", None)

            header_cooldown = None
            if exception_headers is not None:
                header_cooldown = litellm.utils._get_retry_after_from_exception_header(
                    response_headers=exception_headers
                )
            ##############################################
            # Logic to determine cooldown time
            # 1. Check if a cooldown time is set in the deployment config
            # 2. Check if a cooldown time is set in the response header
            # 3. If no cooldown time is set, use the router default cooldown time
            ##############################################
            if deployment_cooldown is not None and deployment_cooldown >= 0:
                _time_to_cooldown = deployment_cooldown
            elif header_cooldown is not None and header_cooldown >= 0:
                _time_to_cooldown = header_cooldown
            else:
                _time_to_cooldown = self.cooldown_time
```

Takeaway: duration is KIND-BLIND. No native per-error-kind duration.

## 2. CustomLogger hook signatures — `integrations/custom_logger.py`

```python
    async def async_log_success_event(self, kwargs, response_obj, start_time, end_time):
        pass

    async def async_log_failure_event(self, kwargs, response_obj, start_time, end_time):
        pass
```

```python
    async def async_filter_deployments(
        self,
        model: str,
        healthy_deployments: List,
        messages: Optional[List[AllMessageValues]],
        request_kwargs: Optional[dict] = None,
        parent_otel_span: Optional[Span] = None,
    ) -> List[dict]:
        return healthy_deployments
```

```python
    async def async_pre_call_check(
        self, deployment: dict, parent_otel_span: Optional[Span]
    ) -> Optional[dict]:
        pass
```

## 3. Router hook call sites

`router.py:7684` — filter runs inside selection over `healthy_deployments`; exceptions
are RE-RAISED (`router.py:7707`):

```python
                except Exception as e:
                    ## LOG FAILURE EVENT
                    ...
                    raise e
        return returned_healthy_deployments
```

**Consequence: the guard's filter hook must never raise — internal try/except returning
`healthy_deployments` is mandatory (fail-open inside the adapter).**

`router.py:7618` — `async_pre_call_check` fires per selected deployment under
`enable_pre_call_checks: true`.

`router.py:662-674` — router registers `deployment_callback_on_failure` into
`litellm.failure_callback` (cooldown bookkeeping rides the same failure event stream
our guard consumes).

## 4. Streaming failures DO fire failure handlers — `litellm_core_utils/streaming_handler.py`

```
:2294   self.logging_obj.async_failure_handler(e, traceback_exception)
:2307   self.logging_obj.async_failure_handler(e, traceback_exception)  # type: ignore
```

Guard classification therefore covers streamed calls (historical gemini-401 leak was a
fallback-rescue gap, not a callback gap).

## 5. Policy schemas — `types/router.py:480-510`

```python
class AllowedFailsPolicy(BaseModel):
    """
    Use this to set a custom number of allowed fails/minute before cooling down a deployment
    If `AuthenticationErrorAllowedFails = 1000`, then 1000 AuthenticationError will be allowed before cooling down a deployment
    """

    BadRequestErrorAllowedFails: Optional[int] = None
    AuthenticationErrorAllowedFails: Optional[int] = None
    TimeoutErrorAllowedFails: Optional[int] = None
    RateLimitErrorAllowedFails: Optional[int] = None
    ContentPolicyViolationErrorAllowedFails: Optional[int] = None
    InternalServerErrorAllowedFails: Optional[int] = None


class RetryPolicy(BaseModel):
    """
    Use this to set a custom number of retries per exception type
    If RateLimitErrorRetries = 3, then 3 retries will be made for RateLimitError
    """

    BadRequestErrorRetries: Optional[int] = None
    AuthenticationErrorRetries: Optional[int] = None
    TimeoutErrorRetries: Optional[int] = None
    RateLimitErrorRetries: Optional[int] = None
    ContentPolicyViolationErrorRetries: Optional[int] = None
    InternalServerErrorRetries: Optional[int] = None
```

## 6. Operator raw docs (health_check_routing) — allowed_fails semantics

> **`AllowedFails: N` means cooldown on the (N+1)th failure.** The counter check is
> `updated_fails > allowed_fails`, so `0` triggers on the 1st failure, `1` on the 2nd,
> `2` on the 3rd.

> **Counter TTL must be longer than the health check interval.** `allowed_fails_policy`
> works by incrementing a `failed_calls` counter per deployment. That counter expires
> after `cooldown_time` seconds.

> **If all deployments are unhealthy, the filter is bypassed.** Traffic keeps flowing
> rather than returning no deployment at all.

> **Health check failures and request failures share the same counters.**

## 7. Custom callback wiring — `proxy/common_utils/callback_utils.py:337`

`get_instance_fn(value=callback, config_file_path=config_file_path)` — module path in
`litellm_settings: callbacks:` resolves RELATIVE TO THE CONFIG FILE. Documented pattern:

```yaml
litellm_settings:
  callbacks: custom_callbacks.proxy_handler_instance
```

## 8. Provider budget routing — REJECTED for free pools (docs.litellm.ai/docs/proxy/provider_budget_routing)

Verbatim findings: `budget_limit`: "Float representing USD value"; "the budget in USD";
"Redis required for tracking spend across instances"; exceeded → 429 "No deployments
available - crossed budget for provider".
**USD-based → free models ($0 spend) never cross budget. Useless for free-tier quota. Rejected.**

## 9. KAME verbatim (reference-only tree, `docs/claw-research/kame-api-engine/kame_engine.py`)

Daily/account markers (`:526-537`):

```python
_DAILY_LIMIT_INDICATORS = (
    "perday",            # Google quotaId: GenerateRequestsPerDayPerProjectPerModel
    "per day",
    "per-day",
    "/day",              # quota_metric .../generate_content_daily_requests is also caught by "daily"
    "requests per day",
    "tokens per day",
    "daily",             # generic / Groq "daily limit"
    "rpd",               # Requests Per Day
    "insufficient_quota",  # OpenAI: out of credits / account quota
    "insufficient quota",
)
```

Constants (`:197-218`): `_KAME_DAILY_COOLDOWN_S = 3600.0`; `_KAME_HARD_DELAY_CAP_S = 86400.0  # 24h`;
`_KAME_RL_BACKOFF_CAP_S = 300.0  # 5 min`.

Escalation (`:668`): `escalated = min(20.0 * (2 ** (cnt - 1)), _KAME_DAILY_COOLDOWN_S)`.
Per-minute rule (`:669-678` comment): trust provider's honest delay on FIRST strike,
escalate only to the per-minute ceiling (300s), never toward the 1h daily ceiling.
Success path (`:655-659`): resets `consecutive_rl` / `consecutive_server` (thaw).
`_parse_duration_to_seconds` (`:551`): compound formats "6m 11.52s" (Groq), "2h 30m", bare "90".

## 10. Research abstentions (recorded per retry-once law)

- Perplexity: provider daily-limit exact error strings — `answer: null` ×2 (2026-07-06).
- OpenRouter docs limits page: does NOT publish verbatim 429 bodies.
- Mitigation adopted: guard WARN-logs unmatched 429 bodies (`unclassified-429`) →
  policy marker list extended from LIVE data. Empirical capture > docs for error strings.
