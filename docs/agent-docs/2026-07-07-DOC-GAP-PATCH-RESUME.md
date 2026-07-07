# Doc-Gap Patch — Resume State (2026-07-07 90% freeze)

**Where this froze:** mid-patch on GAP-2. Research corpus COMPLETE and operator-approved to patch ("confirm research corpus substantial + begin patching"). Line-pins verified against this session's `.venv` (litellm **v1.89.2**); insert point located; **patch text NOT yet written to files.** Next session applies §"Ready-to-apply" below — no re-research, no re-grep needed.

**Primary research corpus:** `docs/agent-docs/FABLE-RAW-REASONING-TRACES.md` → **T15** (gap outline) + **T16** (litellm doc grounding: hook taxonomy, issue detail, fail-open cites, GAP-9 analysis). Read T16 first — it is the reasoning trace behind every patch below.

---

## Status per gap

| Gap | State | Action |
|---|---|---|
| GAP-1 (fake CLI verbs) | ✅ PATCHED | `GRAPH-TOOLS-CLI-REFERENCE.md` + brief/CLAUDE/audit/battle-plan fixed (commits 51cc408, 8ad66c9, 642bddd) |
| GAP-2 (VERBATIM ref pins 1 line) | 🔧 IN PROGRESS — froze here | Apply line-pin table + permalinks + doc URLs to `LITELLM-VERBATIM-ROTATION-REFERENCE.md` |
| GAP-3 (filter hook doc-thin) | 🔧 corpus ready | Add first-party grounding (blog + #18158) + hook taxonomy to VERBATIM ref; refresh handoff §10 |
| GAP-8 (zero-cost free models) | ⬜ Opus-lane config note | Note in handoff; no doc patch |
| GAP-9 (`/v1/messages` hook fire) | ⬜ Opus-lane empirical test | Downgraded low-prob (bypass is `async_pre_call_hook`, not ours); test named in T16 |

---

## Verified line-pins (litellm v1.89.2) — the GAP-2 corpus, ready to paste

Permalink base: `https://github.com/BerriAI/litellm/blob/v1.89.2/litellm/`

| Symbol | File:line | Role |
|---|---|---|
| `async_filter_deployments` base sig (5-arg) | `integrations/custom_logger.py:254-262` | guard's filter hook base; sig = `(self, model, healthy_deployments, messages, request_kwargs=None, parent_otel_span=None)` |
| `async_callback_filter_deployments` def | `router.py:7659` | wraps the hook loop |
| filter hook call site | `router.py:7684` | invokes `async_filter_deployments` (already in VERBATIM §3) |
| re-raise (`raise e`) | `router.py:7707` | hook exceptions RE-RAISED → containment mandatory (already in §3) |
| `async_pre_call_check` per-deployment | `router.py:7618` | under `enable_pre_call_checks` (already in §3) |
| filter consumer in selection | `router.py:10937` | `get_available_deployment` calls the filter |
| all-cooldown bypass | `router.py:10931` (block ~10925-10933) | "All deployments in cooldown … bypassing cooldown filter" = native fail-open precedent |
| empty-pool raise | `router.py:10983` | `async_raise_no_deployment_exception` → fallbacks attempted |
| Retry-After 3-tier chain | `litellm_core_utils/exception_mapping_utils.py:173-189` | `_get_response_headers`: `.headers` → `error_response.headers` → `.litellm_response_headers` (Task 6 F2) |
| logging-worker enqueue | `utils.py:1195-1197` | `GLOBAL_LOGGING_WORKER.ensure_initialized_and_enqueue` (F4 waitForLog law) |

## Hook taxonomy (where guard sits — from T16, for GAP-3 patch)

Four litellm hook families; guard uses exactly two:
- **Router pre-call checks** (gated by `enable_pre_call_checks: true`) → `async_filter_deployments` = the drop/pin decision. **We use this.**
- **Logging callbacks** (via `GLOBAL_LOGGING_WORKER`) → `async_log_failure_event` (classify+block), `async_log_success_event` (Task-7 thaw). **We use these.**
- Proxy call hooks (`async_pre_call_hook`, moderation, post-call…) — **NOT used.**
- Guardrail hooks (`apply_guardrail`, modes) — **NOT used.**

## All documentation links (canonical, for VERBATIM ref + handoff)

**LiteLLM docs:**
- Proxy call hooks: `https://docs.litellm.ai/docs/proxy/call_hooks`
- Logging hooks (async_log_failure/success_event): `https://docs.litellm.ai/docs/observability/custom_callback`
- Router (CustomRoutingStrategyBase, enable_pre_call_checks, cooldown): `https://docs.litellm.ai/docs/routing`
- Fallbacks (3 types + "Fallback to Specific Model ID" = all-cooldown skip): `https://docs.litellm.ai/docs/proxy/reliability`
- Config settings (enable_pre_call_checks, optional_pre_call_checks: encrypted_content_affinity, disable_cooldowns): `https://docs.litellm.ai/docs/proxy/config_settings`
- Zero-cost models (GAP-8): `https://docs.litellm.ai/docs/proxy/custom_pricing`
- Model discovery (check_provider_endpoint): `https://docs.litellm.ai/docs/proxy/model_discovery`
- Custom guardrail: `https://docs.litellm.ai/docs/proxy/guardrails/custom_guardrail`
- OTEL service hooks: `https://docs.litellm.ai/docs/observability/opentelemetry_integration`

**First-party `async_filter_deployments` grounding (GAP-3):**
- Blog incident (EncryptedContentAffinityCheck example, our exact contract): `https://docs.litellm.ai/blog/responses-api-encrypted-content-incident`
- Discussion: `https://github.com/BerriAI/litellm/discussions/25422`
- Issue #18158 (undocumented + exact 5-arg signature, Open): `https://github.com/BerriAI/litellm/issues/18158`

**`/v1/messages` bypass (GAP-9, scoped to `async_pre_call_hook` — NOT our hook):**
- `https://github.com/BerriAI/litellm/issues/27518` (v1.83.10, Open, PR #27609)
- `https://github.com/BerriAI/litellm/issues/30469` (Anthropic adapter short-circuits pre-call chain)

---

## READY-TO-APPLY — exact next actions

1. **GAP-2 + GAP-3 → `LITELLM-VERBATIM-ROTATION-REFERENCE.md`:** the existing §3 already pins `7684/7707/7618/662-674`. Add a new section after §3 titled "Pinned grounding set (litellm v1.89.2)" containing: the line-pin table above (with permalinks), the hook taxonomy, the fail-open double-cite (reliability "Fallback to Specific Model ID" + `router.py:10931` bypass), and the async_filter_deployments first-party grounding (blog + #18158 + the exact 5-arg sig). Add the doc-links list as a footer.
2. **Refresh handoff §10** (`2026-07-07-OPUS-HANDOFF-ROTATION-GUARD.md`): change the async_filter_deployments row from "source-real / doc-thin" to "first-party-exemplified (blog + #18158, matching sig); undocumented in reference docs → version-risk stands"; add GAP-9 as a scoped precautionary test; add the hook-taxonomy placement (guard = router-check + logging, not proxy call hook).
3. Mark GAP-2/GAP-3 **PATCHED** in T15 (like GAP-1's STATUS line), commit (header ≤120 chars — commitlint rejects long; T2 lesson).
4. GAP-8 + GAP-9 = Opus-lane notes only (config change + empirical test), do NOT patch code/config here.

## Commits this doc-gap arc (HEAD = 123e996)
`321e196` governor+outline+CLAUDE §9 · `51cc408`/`8ad66c9`/`642bddd` GAP-1 · `8e8bd67`/`fc5a707`/`123e996` T16 research. (Master-review arc before: `8eae0c8` fail-open, `4c325f1` handoff, `8cf362c` handoff §10 grounding.)

## Invariants (unchanged)
No git push · explicit `git add` lists · keys inline-env only (never disk/prompt/tracked) · TDD Guard on · commitlint header ≤120 · `.facts` via scripts only · research corpus = T16, don't re-derive.
