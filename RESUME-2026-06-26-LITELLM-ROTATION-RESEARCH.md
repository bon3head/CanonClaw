# RESUME PRIMER — 2026-06-26 — Dev-OS audit + KAME/LiteLLM rotation-gateway research

**Read this first on resume.** It captures the entire session so a compacted agent can pick up
*exactly* here. Branch `feature/tier5-agent-integration`. Session model: Claude Opus 4.8. Nothing in
this session was committed or pushed (per push policy) — all new files are untracked.

---

## A. Long-horizon goal (why this research exists)
CanonClaw / ASH = a sovereign, local-first agentic harness whose IP is the **Agentic Fact Sheet**
(cryptographically-linked spec→code→test provenance gate). **Free inference is a swappable port.**
The immediate mission: make the **free-tier API-key rotation system genuinely robust** — sustain
agent loops across **25+ free keys** spanning Gemini / OpenRouter / Groq / Cerebras / SambaNova /
Mistral / NVIDIA NIM, maximizing free requests/day & /month, without burning the paid Claude budget.
The runtime that consumes inference = **OpenCode** (TS/Bun). The candidate IP to port = the **KAME**
engine (an Agent Zero Python plugin) — its failure-class-aware key rotation. The open decision this
research informs: **where should KAME-style rotation live, given LiteLLM already does commodity
multi-key rotation?** We are deep-grounding in LiteLLM's real source/docs to decide whether to
(O1) use LiteLLM native, (O2) extend LiteLLM in-process, or (O3b) put a thin TS/Bun classification
sidecar in front of LiteLLM. **Decision is NOT locked — this is a reasoning/grounding pass.**

## B. Locked / decided this session (vs open)
**Verified facts (locked):**
- Solo Dev OS framework (5 commits `8af082f`→`120d607`, all 7 critique amendments) is **correctly
  implemented — no material overclaims.** Baseline re-measured **554/1 broad + 197/0 scoped =
  identical to Phase-0** (no regression). Detail: `docs/canonclaw-direction/2026-06-26-DEVOS-STATE-AUDIT.md`.
- **Runtime = OpenCode** (e2e-proven 2026-06-21; adapters in `src/ash-core/executor/`). Agent Zero =
  frozen legacy; **Crush = unratified proposal, zero code → needs ADR-0003.**
- **The rotation system is NOT live:** no `.env`, `litellm` not installed in WSL; only 4 of 7
  providers wired into `infra/litellm/litellm-config.yaml`. Memory: `inference_rotation_not_wired`.
- **OpenCode cannot rotate keys in a tool/plugin** — `@ai-sdk/openai-compatible` binds a static
  baseURL+key; rotation MUST terminate at the proxy/provider layer. (verified)

**Open (the active research):** O2-vs-O3b architecture for the KAME port; whether to keep OpenCode or
honor the Crush migration (ADR-0003); the LiteLLM source map (in progress, §G).

## C. Files created this session (all untracked — pointers)
In `docs/canonclaw-direction/`:
1. **`2026-06-26-DEVOS-STATE-AUDIT.md`** — what exists/doesn't/overclaimed + DONE-WHEN + remaining tasks.
2. **`2026-06-26-ROTATION-GATEWAY-USER-INTENT.md`** — encoded operator requirements (MUST/SHOULD).
3. **`2026-06-26-INFERENCE-RUNTIME-DECISION.md`** — OpenCode verdict + matrix + extensibility + the "tool can't intercept provider calls" constraint.
4. **`2026-06-26-KAME-ROTATION-EXTRACTION.md`** — full KAME engine extraction (7-class state machine, in-memory health map, per-call `api_key=` injection) + the 6 portable units for a TS port.
5. **`2026-06-26-KAME-PORT-ARCHITECTURE-OPTIONS.md`** — O1–O5 options, tradeoffs, phased recommendation, honest mid-stream contract.
6. **`2026-06-26-LITELLM-SOURCE-MAP.md`** — ✅ all 21 LiteLLM router source files ingested + INTEGRATION SUGGESTION PLAN written.
7. **`2026-06-26-PAINPOINTS-AND-DIFFERENTIATION.md`** — forum pain-points→pillar validation, competition/security (incl. OpenCode RCE), + the **2 best gateway ideas** (A "Sculpt LiteLLM" vs B "Own the brain, rent the transport"; B recommended for user context).
Memory: `~/.claude/projects/-home-justin-projects-CanonClaw/memory/inference_rotation_not_wired.md` (+ MEMORY.md pointer).
**NOT yet created (TODO):** `2026-06-26-LITELLM-GROUNDING-AND-PRIORART.md` (its content = §D + §E below — write it next session).

## D. VERIFIED LiteLLM findings (primary source — do NOT re-fetch; cite these)
Corrects the earlier docs-bot AND the Perplexity handoff where each was wrong.
- **`AllowedFailsPolicy` IS real** (`litellm/types/router.py`): 6 per-error-class fail *thresholds* —
  `BadRequestErrorAllowedFails`, `AuthenticationErrorAllowedFails`, `TimeoutErrorAllowedFails`,
  `RateLimitErrorAllowedFails`, `ContentPolicyViolationErrorAllowedFails`, `InternalServerErrorAllowedFails`.
  → LiteLLM CAN differentiate *how many* of each error class before cooldown.
- **`RetryPolicy` IS real** (`get_retry_from_policy.py`, pending fetch but confirmed by AllowedFails
  parallel) — per-class retry counts.
- **BUT cooldown DURATION is global** — `cooldown_handlers.py`: `cooldown_time = router.cooldown_time
  or DEFAULT_COOLDOWN_TIME_SECONDS`; "no logic varying duration by error type." `cooldown_time` is
  **router-level only, NOT per-deployment in litellm_params**; `disable_cooldowns` exists.
  **NUANCE found in `cooldown_cache.py`:** `CooldownCacheValue` = {`exception_received`, `status_code`,
  `timestamp`, `cooldown_time`}, stored in `DualCache` (in-mem + Redis); `add_deployment_to_cooldown()`
  **accepts a per-entry `cooldown_time`** ("if dynamic cooldown time is set for the model/deployment,
  use that"). So the *cache layer* supports per-entry durations — but the standard *handler* path
  doesn't compute a class-specific one. **This is the lever for O2.**
- **No Retry-After honoring** for cooldown length (no parsing of `exception.retry_after`).
- **The real O2 extension point = `CustomRoutingStrategyBase` + `router.set_custom_routing_strategy()`**
  (confirmed: `litellm/router_strategy/base_routing_strategy.py` exists; referenced in `types/router.py`
  + `tests/local_testing/test_router_custom_routing.py`). A custom strategy implements
  `async_get_available_deployment` and **fully decides which deployment (=which api_key) per request**
  → this is where KAME's health-map selection can live *inside* LiteLLM (Python). **Much more powerful
  than the CustomLogger failure hook**, which can transform errors but is NOT documented to mutate
  router cooldown state (Perplexity over-claimed this — corrected).
- **`usage-based-routing-v2` IS real** (`LowestTPMLoggingHandler_v2`): async, Redis `DualCache`,
  **pre-call RPM/TPM filtering that raises RateLimitError before hitting the provider** — the
  rate-limit-aware strategy; ideal for max-free-throughput. (docs-bot doubted it; confirmed in source
  `routing_strategy_init()`.)
- **Cooldown triggers** (`_is_cooldown_required`/`_should_cooldown_deployment`): 401, 404, 408, 429,
  and non-4xx; most other 4xx excluded; also failure-threshold-percent
  (`DEFAULT_FAILURE_THRESHOLD_PERCENT` + `DEFAULT_FAILURE_THRESHOLD_MINIMUM_REQUESTS`).
- **Cooldown observability is FREE** (`cooldown_callbacks.py`): `router_cooldown_event_callback`
  emits Prometheus `increment_deployment_cooled_down` + `set_deployment_complete_outage` with
  `model_id`/`api_base`/`api_provider`/`exception_status` → scrape for "which key cooled down & why."
- **Multi-key idiom** = multiple `model_list` entries sharing one `model_name`, each its own
  `api_key`; rpm/tpm ARE conventionally per-deployment in `litellm_params` (v2 strategy reads them);
  no key-array shorthand. **No native mid-stream streaming failover** (retry pre-first-token only).
- **The confirmed NATIVE GAP (= KAME's IP):** per-error-class cooldown *duration* (daily-quota=1h vs
  per-minute=60s), Retry-After-derived cooldown, and mid-stream recovery — none native.

## E. Prior-art (crawlable; "borrow/sculpt" references)
- **`Mirrowel/LLM-API-Key-Proxy`** (438★) — near-exact O3b analog: thin FastAPI OpenAI-compatible
  proxy delegating to a `rotator` lib w/ **error classification + cooldown + key rotation + OAuth**.
  Docs: github.com/Mirrowel/LLM-API-Key-Proxy ; deepwiki.com/Mirrowel/LLM-API-Key-Proxy. **Study first.**
- **`berry-13/key-cycle-proxy`** — Node.js reverse proxy rotating multiple OpenAI keys (O3b in JS).
- **OpenClaw issue #8615** — "native multi-API-key support w/ load balancing + fallback"; notes keys
  leaking into LLM context as a failure class. github.com/openclaw/openclaw/issues/8615.
- **"API Key Rotator" (Go+Vue, Docker)** — blog.liurb.org/posts/2025/10/24/api_key_rotator/ (exact
  github slug `lrbmike/APIKeyRotator` UNVERIFIED — confirm). `apikeyrotator` also exists on PyPI.
- LiteLLM reliability/routing docs: docs.litellm.ai/docs/routing , /docs/proxy/load_balancing ,
  /docs/proxy/reliability , /docs/proxy/config_settings , /docs/proxy/call_hooks ,
  /docs/observability/custom_callback .

## F. Architecture options + current (non-binding) recommendation
- **O1 native LiteLLM** — now stronger than first thought (AllowedFailsPolicy + usage-based-v2 +
  per-entry cooldown cache), but still can't set per-error-class cooldown *duration* dynamically.
- **O2 = LiteLLM custom routing strategy (Python)** — subclass `CustomRoutingStrategyBase`, own the
  KAME health map + selection, use `success_callback`/`failure_callback` to feed outcomes; set
  per-entry `cooldown_time` via the cooldown cache. Native-adjacent, max reuse, but **Python** (breaks
  TS/Bun purity, needs custom file mounted into the LiteLLM container).
- **O3b = thin TS/Bun classification sidecar IN FRONT of LiteLLM** — owns KAME's 7-class state
  machine + selection; delegates transport to LiteLLM. **Stack-pure, fully owned/testable**; one
  extra hop; state needs Redis/file to survive restart. **Current default lean.**
- **O4 = OpenCode control/observability tool** (read-only over O2/O3b) — legit form of "OpenCode tool",
  NOT the router.  **O5 = MCP server — rejected** (hot-path latency/bottleneck; operator-rejected).
- **Honest mid-stream contract:** transparent failover only *before first token*; post-first-token =
  clean turn-restart (no provider exposes a resume token).

## G. LiteLLM source-map ingestion — ✅ COMPLETE (`2026-06-26-LITELLM-SOURCE-MAP.md`)
All **21 pinned source files** (commit `7acc0157`) ingested + summarized; the doc's
**INTEGRATION SUGGESTION PLAN is written** (backed by a 4-thought sequential-thinking chain). Net:
LiteLLM's reuse layer is richer than the first audit credited — it natively provides `usage-based-
routing-v2`, per-key rpm/tpm pre-emption (`ModelRateLimitingCheck` [16]), per-class retry/fail
control (`RetryPolicy` [12] + `AllowedFailsPolicy`), cross-group fallback ([20]), free Prometheus
cooldown telemetry ([11]), per-request key injection (clientside creds [13]), prompt-cache affinity
([14]), and a pluggable `CustomRoutingStrategyBase`. **The cooldown CACHE ([6]) accepts a per-entry
`cooldown_time`** → the lever to add KAME's only real gap (class-specific cooldown duration +
Retry-After). litellm-rust = stub (not a substrate). The **decision-gating spike**: can a
`CustomRoutingStrategyBase`/failure callback set per-deployment `cooldown_time` via `cooldown_cache`?
YES→O2 (no sidecar needed); NO→O3b. Full mapping table + staged plan in the source-map doc.

## H. Operator intentions / rigor (encode in all work)
Evidence-first, terse, tables/checklists; **never claim done without fresh command output**;
argue-then-choose (push back with citations when evidence conflicts, reverse cleanly when wrong);
spec-first (Solo Dev OS P1 card before code); record everything to the proper dated MD as you go;
verify against PRIMARY sources (LiteLLM GitHub + docs), not memory; **do NOT lock the architecture
in** — inform the decision. Invariants: no `.facts`/hooks edits, no `--no-verify`, no `git push`
without explicit per-action auth, free-only models, no key literals, explicit file staging (no `-A`).
Co-author commits `Claude Opus 4.8 <noreply@anthropic.com>`.

## I. NEXT ACTIONS (ordered, on resume)
*(§G ingestion + source-map INTEGRATION PLAN are DONE. The `LITELLM-GROUNDING-AND-PRIORART` doc was
folded into the source map + §D/§E here — no separate file needed unless desired.)*
1. **P0 PROVE + MEASURE (Stage 0, native O1 — the real blocker):** create `.env` (chmod 600) from
   `/mnt/c/_DEVELOPMENT/.secret/accs_n_keys_AI.txt`; `pip install litellm` in `.venv`; set per-key
   `rpm`/`tpm` in `litellm_params`; `routing_strategy: usage-based-routing-v2`;
   `optional_pre_call_checks: [enforce_model_rate_limits]`; `allowed_fails_policy
   {AuthenticationErrorAllowedFails:0, RateLimitErrorAllowedFails:1}`; `retry_policy`; `fallbacks`;
   `cooldown_callbacks`→Prometheus. Boot, hit each group alias, run a sustained load test → record
   verbatim baseline (requests/day before exhaustion). This may suffice for v1.
2. **Run the decision-gating spike** (§G): can `CustomRoutingStrategyBase`/failure callback set
   per-deployment `cooldown_time` via `cooldown_cache`? → picks **O2 (Python, in-proxy)** vs **O3b
   (TS/Bun sidecar)**.
3. **Build the brain (Stage 2)** only if Stage 0 fails *because of* class-specific cooldown duration:
   port KAME's 6 pure units (`…KAME-ROTATION-EXTRACTION.md`) into the chosen home; reuse the LiteLLM
   primitives mapped in the source-map doc. Spec-first (Solo Dev OS P1 card) + TDD.
4. Study prior-art first: `Mirrowel/LLM-API-Key-Proxy` (closest O3b analog), `berry-13/key-cycle-proxy`.
5. Draft **ADR-0003 (runtime: OpenCode vs Crush)** + an ADR for the chosen rotation architecture.
6. Optionally commit this session's docs as `docs(rotation): …` (ask first). Untracked files:
   the 6 `docs/canonclaw-direction/2026-06-26-*.md` + this resume primer + the memory note.
