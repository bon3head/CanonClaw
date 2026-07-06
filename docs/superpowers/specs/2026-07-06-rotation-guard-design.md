# Rotation Guard — Design Spec v2 (2026-07-06)

**Status:** council-validated, implementation-grade. Every load-bearing claim traces to
`docs/agent-docs/LITELLM-VERBATIM-ROTATION-REFERENCE.md` (§refs below) or ledger
`2026-07-06-ROTATION-GUARD-VALIDATION-LEDGER.md` (atoms B1-B13, council M1-M8).
**Goal:** rotation logic functions e2e in FCC — per-error-kind cooldown escalation,
daily-quota awareness, and thaw-on-recovery in the LiteLLM layer; native features first.
**Pin:** litellm 1.89.2 (`.venv`). Re-run verbatim capture on upgrade.

## 0. Non-negotiables inherited

No keys in tracked files; FREE models only; KAME tree reference-only (patterns harvested,
zero code copied — all numbers re-derived and cited); bun:test everywhere (no pytest);
TDD Guard red-first; no push.

## 1. Components (one purpose each)

| # | Artifact | Layer | Purpose |
|---|----------|-------|---------|
| 1 | `infra/litellm/rotation-policy.yaml` | domain (data) | Markers + ladders + flags. Tunable without code |
| 2 | `infra/litellm/rotation_guard.py` | infrastructure (adapter) | ONE CustomLogger subclass enforcing policy |
| 3 | `infra/litellm/litellm-config.yaml` | infrastructure (config) | + native retry/allowed-fails policies, + callbacks wire |
| 4 | `tests/tier5/rotation/mock-upstream.ts` | test boundary | Scripted OpenAI-compatible fault server (Bun.serve) |
| 5 | `tests/tier5/rotation/rotation-guard.e2e.test.ts` | test boundary | Black-box behavior suite through real proxy |
| 6 | `tests/tier5/rotation/proxy-harness.ts` | test boundary | Boot/teardown-by-PID/readiness helpers |

## 2. Native config adoption (D1) — EXACT

Append to `router_settings` in `litellm-config.yaml` (schema verbatim ref §5; N+1
semantics ref §6):

```yaml
  retry_policy:
    AuthenticationErrorRetries: 0      # dead key: fail fast to fallback
    RateLimitErrorRetries: 2
    TimeoutErrorRetries: 1
    InternalServerErrorRetries: 2
  allowed_fails_policy:
    AuthenticationErrorAllowedFails: 0   # cooldown on 1st auth failure
    RateLimitErrorAllowedFails: 2        # cooldown on 3rd 429 within cooldown_time window
    TimeoutErrorAllowedFails: 2
    InternalServerErrorAllowedFails: 3
```

Wire adapter (ref §7 — module resolves relative to config file):

```yaml
litellm_settings:
  callbacks: rotation_guard.guard_instance
```

Failure counters share one TTL = `cooldown_time` (60s) → strike window 60s (ref §6;
convergent with KAME's 60s request-log window, ref §9).

## 3. Policy file (D3) — EXACT schema

`infra/litellm/rotation-policy.yaml`:

```yaml
version: 1
fail_open: true                  # never raise from filter hook (ref §3: router re-raises)
markers:
  daily:                         # substring match, lowercased exception text
    # KAME-proven set (ref §9), re-derived:
    - "perday"
    - "per day"
    - "per-day"
    - "/day"
    - "requests per day"
    - "tokens per day"
    - "daily"
    - "rpd"
    - "insufficient_quota"
    - "insufficient quota"
    # live-observed additions (this repo's providers):
    - "free-models-per-day"      # OpenRouter free daily slug
    - "credits exhausted"
ladders:
  daily:   { floor_s: 3600, cap_s: 86400 }   # ref §9 constants
  minute:  { base_s: 20, ceiling_s: 300 }    # escalate min(base*2^(n-1), ceiling); first strike trusts Retry-After
  server:  { base_s: 5,  ceiling_s: 90 }
```

Loading: once at import; `ROTATION_POLICY_PATH` env overrides path (tests inject temp
policies). Malformed/missing policy → guard logs ERROR once and becomes a NO-OP
(fail_open by construction).

## 4. Guard adapter (D2) — EXACT contract

`infra/litellm/rotation_guard.py` — single class + module-level `guard_instance`.

**State:** `self._state: dict[str, DeploymentState]` keyed by deployment id
(`kwargs["litellm_params"]["model_info"]["id"]`, ref §2 docs pattern), guarded by ONE
`asyncio.Lock`. `DeploymentState = {kind: str|None, strikes: int, blocked_until: float|None}`.
Mark-before-release (KAME anti-dogpile, ref §9).

**Hooks (signatures verbatim ref §2; only these three):**

1. `async_log_failure_event(self, kwargs, response_obj, start_time, end_time)`
   - deployment id ← `kwargs.get("litellm_params", {}).get("model_info", {}).get("id")`;
     missing id → return (log DEBUG once per boot).
   - `text = str(kwargs.get("exception", "")).lower()`
   - Classify:
     - `daily` iff any `markers.daily` substring in `text`
     - else `minute` iff exception is RateLimitError-shaped (status 429 / "rate limit" in text)
       — unmatched-429 also WARN-logs `unclassified-429 deployment=<id> body=<text[:160]>`
       (observability loop, ref §10: perplexity abstained; markers grow from live data)
     - else `server` (timeout / 5xx / connection)
   - Escalate under lock: `strikes += 1`;
     - daily → `blocked_until = now + min(max(floor_s, 20*2^(strikes-1)), cap_s)`
       (KAME shape: floor dominates, escalation is belt-and-suspenders, hard cap)
     - minute → first strike: provider `Retry-After` if parseable else 60s;
       else `min(base_s*2^(strikes-1), ceiling_s)`
     - server → `min(base_s*2^(strikes-1), ceiling_s)`
   - One structured INFO line: `rotation-guard action=block kind=<k> deployment=<id> strikes=<n> until=<ts>` — never key material.

2. `async_filter_deployments(self, model, healthy_deployments, messages, request_kwargs=None, parent_otel_span=None) -> List[dict]`
   - ENTIRE body inside `try/except Exception: return healthy_deployments`
     (MANDATORY — router re-raises hook exceptions, ref §3).
   - Drop deployments whose `blocked_until > now`.
   - If ALL would drop → return `healthy_deployments` unfiltered + INFO
     `rotation-guard action=fail-open model=<group>` (platform philosophy, ref §6 B13).

3. `async_log_success_event(self, kwargs, response_obj, start_time, end_time)`
   - Reset that deployment's state (`strikes=0, blocked_until=None, kind=None`) — thaw (ref §9).

**Explicitly NOT implemented:** `async_pre_call_check` (filter is the single enforcement
point), custom_routing_strategy, Redis, proactive health probes (each rejected in ledger).

## 5. Mock upstream (D4a) — EXACT contract

`tests/tier5/rotation/mock-upstream.ts` — `Bun.serve` on ephemeral port:

- `POST /v1/chat/completions`: reads `model` from body → looks up scripted phase queue
  for that model; each phase = `{status, body}` consumed in order, last phase sticky.
  - success phase → minimal OpenAI completion JSON (`choices[0].message.content: "MOCK OK"`, `model` echo, `usage`)
  - fault phases used by suite:
    - `429_DAILY`: `{"error":{"message":"Rate limit exceeded: free-models-per-day","code":429}}`
    - `429_BURST`: `{"error":{"message":"Too many requests, retry shortly","code":429}}` + `Retry-After: 1`
    - `500`: `{"error":{"message":"internal server error","code":500}}`
- `GET /v1/models`: static list (proxy boot probe).
- Control endpoint `POST /__script`: suite re-scripts phases mid-test without reboot.

Proxy test config (generated by harness into `$TMP`, ref §8 pattern + installed
`openai.py` api_base override):

```yaml
model_list:
  - { model_name: mock-group, litellm_params: { model: openai/mock-a, api_key: mock, api_base: "http://127.0.0.1:<PORT>/v1" } }
  - { model_name: mock-group, litellm_params: { model: openai/mock-b, api_key: mock, api_base: "http://127.0.0.1:<PORT>/v1" } }
```

`ROTATION_POLICY_PATH` env → temp policy with test-fast ladders
(`daily.floor_s: 5`, `minute.ceiling_s: 2`, `server.ceiling_s: 1`) so the suite runs in
seconds — ladder MATH is identical, only constants shrink.

## 6. Test cases (D4b) — the behavior contract

`rotation-guard.e2e.test.ts`, one proxy boot per suite (beforeAll), teardown by PID
(`ss -ltnp` → kill), readiness poll on `/v1/models`. RED-FIRST each.

| # | Scenario | Script | Assert (black-box through gateway) |
|---|----------|--------|-----------------------------------|
| T1 | daily marker blocks deployment | mock-a: `429_DAILY` then success; mock-b: success | call 1 → answered (by mock-b via retry/fallback); calls 2-3 → served, and mock-a receives NO further requests before `floor_s` elapses (mock records per-model hit counts, exposed via `/__script` GET) |
| T2 | burst 429 recovers after short window | mock-a: `429_BURST`×1 then success; mock-b: success | mock-a excluded immediately after strike; after ceiling window, mock-a serves again |
| T3 | server errors escalate then recover | mock-a: `500`×2 then success | strikes escalate (hit-count gap grows), then serves |
| T4 | thaw on success | mock-a: `429_BURST`, success, `429_BURST` | log-based deterministic assert: after the post-success failure, proxy log shows `action=block … strikes=1` (NOT strikes=2) — success reset the escalation counter |
| T5 | fail-open: all deployments blocked | mock-a AND mock-b: `429_DAILY` | next call still reaches upstream (fail-open returns full list); gateway returns provider error not empty-pool error; log line `action=fail-open` present |
| T6 | unclassified 429 observability | mock-a: 429 with body "strange throttle xyz" | WARN `unclassified-429` in proxy log; treated as `minute` kind |
| T7 | guard crash containment | boot proxy with `ROTATION_POLICY_PATH=/nonexistent` | proxy still serves (guard NO-OP), ERROR logged once, zero raised-from-hook errors in log |
| T8 | streaming failure classified | mock-a: `429_DAILY` on a `stream: true` call | same block behavior as T1 (ref §4: streaming fires failure handlers) |

Suite MUST also leave existing suites green:
`bun test tests/scripts/ tests/tier5/hooks/` unchanged.

## 7. E2E gate (D5)

1. Boot real gateway (operator-supplied keys, inline env) with guard wired.
2. FCC 16-wave (existing harness pattern) → 16/16, zero guard interference on healthy pool.
3. Fault injection: add one deployment with dead key (`api_key: sk-dead`) to a group →
   wave stays green; guard log shows the dead deployment blocked after native auth
   cooldown + guard filter; teardown by PID.

## 8. Rejected (council, evidence-cited)

| Option | Verdict | Evidence |
|---|---|---|
| provider_budget_routing | REJECT | USD-based + Redis required (ref §8) — $0 free spend never crosses budget |
| custom_routing_strategy swap | REJECT | loses usage-based-routing-v2; oversized surface |
| background_health_checks | REJECT | real calls burn free quota per interval |
| Redis guard state | REJECT | single-proc proxy; YAGNI |
| pytest for guard | REJECT | bun:test-everywhere law; guard covered black-box |

## 9. Deferred levers (own arcs, operator-gated)

- `auto_router/complexity_router` (in 1.89.2): SIMPLE→free-util / COMPLEX→free-coder
  config-only tiering — FCC currently sends everything to free-coder.
- Tag routing (`tag_regex` User-Agent lanes) once multiple clients share the gateway.
- `.env` (chmod-600, gitignored) to end inline-env boots.

## 10. Phases + DoD

- **P0**: harness + mock upstream + native config (T-baseline red: prove mock+proxy plumb works)
- **P1**: guard TDD T1→T8 (one behavior per red test)
- **P2**: E2E gate (§7)
- **P3**: evidence commit; ledger B4/B8 → ✅; memory refresh; propose deferred levers

**DoD:** T1-T8 green; existing suites green; FCC wave green (guard active); fault-injection
wave green; zero key material in tracked files/logs; fresh verification output pasted.
