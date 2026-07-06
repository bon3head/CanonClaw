# Rotation-Guard Arc — Validation Ledger (2026-07-06, session e02514ae)

Grounded-architecture-validation pass for the KAME-pattern harvest arc. Operator authorized
code lane ("Proceed with next arc so that rotation logic also functions e2e in fcc").
Predecessor evidence: `2026-07-06-OPENROUTER-LEVERAGE-VALIDATION-LEDGER.md` (arc complete),
KAME/free-llm-gateway/FCC scout maps (cluster CAVECREW-HARDENING).

Preflight (skill guard): sequentialthinking ✅, context7 ✅, gentleman-book ✅, perplexity ✅
(one cheap call each, zero nulls, no retries needed).

## Atom table

| Atom | Claim (falsifiable) | Verdict | Crux | Source |
|------|--------------------|---------|------|--------|
| B1 | Repo law permits NEW Python under `infra/litellm/` (KAME clause ≠ repo-wide Python ban) | ✅ | Decides implementation shape entirely | CANONCLAW-DIRECTIVES-AND-CONTEXT.md:60 ("KAME stays reference-only (sealed black box; no `*.py` edits, ever)") + repo owns `memory-stack/src/*.py`, `newpaltz-models/*.py` outside reference trees + operator authorized this arc knowing it = LiteLLM Python hooks |
| B2 | Pinned litellm exposes custom callbacks loadable from proxy YAML | ✅ | Zero-fork insertion point | Installed source: `proxy/common_utils/callback_utils.py:337` (`get_instance_fn`, config-relative module resolution); docs confirm `litellm_settings: callbacks: module.instance` |
| B3 | Per-error-kind cooldown DURATION not natively expressible | ✅ (gap confirmed) | The irreducible custom core | `router.py:7321-7339`: fixed priority chain — deployment `cooldown_time` > `Retry-After` header > router default. No kind-awareness. BUT native `allowed_fails_policy` (per-kind THRESHOLDS) exists: `cooldown_handlers.py:398` — adopt config-first, custom only for durations |
| B4 | Failure-callback kwargs carry exception object for daily-marker string detection | 🔧 | 429-daily vs 429-burst = same exception TYPE, only body differs — config can never express | Docs: `kwargs.get("exception")`, `litellm_params.model_info` (deployment id) available in `async_log_failure_event`. Verify body access empirically in first red test |
| B5 | Thaw-on-recovery implementable (LiteLLM cooldown is TTL-only) | ✅ | KAME `_thaw_server_cooled_keys` analog | Own state in adapter → `async_log_success_event` resets strikes; native cooldown untouched |
| B6 | Clean Architecture split: policy-as-data (domain) / CustomLogger (infra adapter) / bun:test (boundary) | ✅ | Keeps domain pure, policy tunable without code | gentleman-book `ai-orchestration-patterns`: "LLMs are external infrastructure… domain must be pure"; circuit-breaker production rule = escalated cooldown; layered testing = deterministic non-AI tests |
| B7 | bun:test can black-box the guard via mock upstream (no live keys, no pytest) | ✅ (design) | Preserves "bun:test everywhere" law | Bun HTTP server = scripted OpenAI-compatible upstream; proxy booted once per suite; red-first per TDD Guard |
| B8 | Guard transparent to FCC /v1/messages path | 🔧 | E2E gate must prove | Hooks act inside router selection only; verify via FCC wave in P2 |
| B9 | Every feature used exists in PINNED litellm 1.89.2 | ✅ | Docs-site drift guard | All hooks read from installed source: `integrations/custom_logger.py:179,254,276`; `router.py:7618,7684`. context7 `/berriai/litellm` snapshots max 1.83 → local source = primary truth |

## Operator-supplied docs cluster (routing/reliability/budget raw docs, 2026-07-06)

| Atom | Claim | Verdict | Crux | Source |
|------|-------|---------|------|--------|
| B10 | `allowed_fails_policy` value = failures TOLERATED (cooldown at N+1); counter TTL = `cooldown_time`; request-failures and health-check-failures share the same counter | ✅ | Sets exact numbers for native config adoption | Operator raw docs (health_check_routing) + `types/router.py:480` AllowedFailsPolicy pinned |
| B11 | Tag-based routing (incl. negation `!tag`, `tag_regex` on User-Agent) available for provider isolation lanes | ✅ (defer) | Future lever: per-agent lanes (e.g. Claude-Code traffic pinned via tag_regex) — NOT rotation-guard scope | Raw docs + `enable_tag_filtering` present in router.py 1.89.2 |
| B12 | `auto_router/complexity_router` (zero-external-call rule-based tiering SIMPLE→util / COMPLEX→coder) exists in pinned 1.89.2 | ✅ (defer, propose) | Quality lever: FCC sends everything to free-coder today; complexity tiering = config-only cost/quality optimizer. Separate arc — needs its own validation (latency, tier mapping) | `router_strategy/complexity_router/` in installed source + raw docs |
| B13 | Documented safety net: "if all deployments unhealthy/cooled → filter bypassed, traffic keeps flowing" | ✅ | Confirms adapter fail-open design mirrors platform philosophy — guard MUST also fail open | Raw docs (health_check_routing "Things to keep in mind") |

Native-adoption numbers locked by B10: with `cooldown_time: 60`, failure counters expire
after 60s — per-kind thresholds must assume a 60s strike window (KAME's request-log window
was 60s too; convergent design).

## Hook surface (installed 1.89.2, primary source)

- `async_log_failure_event(kwargs, …)` — classify + escalate (custom_logger.py:179)
- `async_filter_deployments(model, healthy_deployments, …)` — skip deadline-active deployments; called inside selection (router.py:7684)
- `async_pre_call_check(deployment, …)` — per-deployment veto under `enable_pre_call_checks` (router.py:7618; already true in our config)
- `async_log_success_event` — thaw/reset
- Cooldown chain (fixed): `router.py:7335` deployment cfg → `:7337` Retry-After header → `:7339` router default

## Arbiter decision (thought #3)

1. **Native-first (config-only):** adopt `retry_policy` + `allowed_fails_policy` in
   `router_settings` — per-kind tolerance is native; do not rebuild.
2. **Gap adapter:** `infra/litellm/rotation_guard.py` — ONE CustomLogger subclass:
   classify (daily-marker regex per provider) → escalate per-kind deadline
   (server 5→90s, minute→300s, daily→3600s+) in-proc dict + asyncio.Lock →
   filter deadline-active deployments (FAIL-OPEN when all filtered) → thaw on success.
3. **Policy as data:** `infra/litellm/rotation-policy.yaml` — markers + ladders,
   domain-pure, tunable without code.
4. **Test boundary:** `tests/tier5/rotation/` bun:test + Bun-served mock upstream,
   scripted fault phases, one proxy boot per suite, black-box asserts, red-first.
5. **E2E gate:** FCC 16-wave + fault-injection wave with guard active.

**Rejected:** `custom_routing_strategy` replacement (loses usage-based-routing-v2; oversized);
`background_health_checks` (real calls burn free quota); Redis state (YAGNI single-proc);
codebase merges (prior arbiter stands).

**Phases:** P0 mock-upstream harness + native config → P1 guard adapter TDD →
P2 FCC e2e + stress → P3 evidence/ledger/memory.
