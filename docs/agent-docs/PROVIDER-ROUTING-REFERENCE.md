# Provider Routing Reference — OpenRouter · NVIDIA NIM · LiteLLM

**Purpose:** durable, high-signal encoding of the provider/routing docs that back the free-tier
rotation stack and the **solo-model-selection** spec (`docs/superpowers/specs/2026-07-08-solo-model-selection-design.md`).
Captured 2026-07-08 from operator-supplied raw docs. Companion to
[`LITELLM-VERBATIM-ROTATION-REFERENCE.md`](./LITELLM-VERBATIM-ROTATION-REFERENCE.md) (pinned v1.89.2 source truth)
and the rotation-guard handoff (`2026-07-07-OPUS-HANDOFF-ROTATION-GUARD.md`).

> Evidence order (CLAUDE.md §9): pinned `.venv` source > live official docs (direct fetch) > this doc > memory.
> This doc is a *navigational cache* of official docs — re-fetch the linked page before a load-bearing decision.
> Model-id drift is REAL (config warns every id was live-verified, dead ones pruned). Treat every slug here as
> **candidate** until live-probed with a key.

---

## 0. TL;DR — what this stack actually uses

| Concern | Mechanism | Where |
|---|---|---|
| One endpoint, many free keys | LiteLLM `model_list` groups (`model_name` alias = N deployments) | `infra/litellm/litellm-config.yaml` |
| Rotate keys under a group | `usage-based-routing-v2` + per-deployment cooldown | `router_settings` |
| Cross-group resilience | `fallbacks:` map | `router_settings.fallbacks` |
| Per-error retry/cooldown | `retry_policy` + `allowed_fails_policy` | `router_settings` |
| Free-only enforcement | OR `:free` variant · NIM dev-tier · TS `freeOnlyGuard` · (bonus) OR `provider.max_price:{0,0}` | config + `src/ash-core/inference/freeOnlyGuard.ts` |
| Claude-Code front-end | **`lite claude --model <group>`** (first-party) OR FCC shim (legacy) | litellm CLI / `docs/claw-research/free-claude-code` |

---

## 1. LiteLLM ↔ OpenRouter (provider adapter)

Docs: `https://docs.litellm.ai/docs/providers/openrouter` · `https://docs.litellm.ai/docs/completion/input` · `https://docs.litellm.ai/docs/completion/drop_params`

- **Slug shape:** `openrouter/<author>/<model>` → e.g. `openrouter/qwen/qwen3-coder:free`. Key `OPENROUTER_API_KEY` (or per-deployment `api_key: os.environ/OPENROUTER_KEY_N`). Base defaults to `https://openrouter.ai/api/v1` (override `OPENROUTER_API_BASE`).
- **`:free` variant** = zero-cost model instance (OR "Free Variant"). Structural free guard — a `:free` slug has no billing path. **Every solo OR slug MUST carry `:free`.**
- **Random free router:** `openrouter/openrouter/free` (double prefix — bare `openrouter/free` makes LiteLLM send `model="free"` → 502). Response `.model` field reveals which free model actually served. This is the `free-any` group.
- **OR-native passthrough params** (accepted directly by `litellm.completion(...)`): `transforms`, `models`, `route`. Plus provider-routing block `provider={...}` (see §2).
- **`reasoning` param** (unified thinking control) passes through to OR — see §4.

### 1.1 drop_params — THE free-guard-enabling fact

Config has `litellm_settings: drop_params: true`. Verbatim from the drop_params doc:

> **This ONLY DROPS UNSUPPORTED OPENAI PARAMS.** LiteLLM assumes any non-openai param is provider
> specific and passes it in as a kwarg in the request body.

**Consequence (resolves spec RES-1):** an OR `provider` block (e.g. `max_price`, `sort`, `order`, `only`)
is a *non-OpenAI* param → **NOT dropped**; it is forwarded into the OR request body. So `provider.max_price:{prompt:0,completion:0}`
is a *viable* belt-and-suspenders free guard. Remaining unknown = exact YAML placement in `litellm_params`
(top-level vs `extra_body`) — verify at impl.

### 1.2 OpenRouter capabilities beyond text (reference only — NOT used by free-coder path today)

- **Embeddings:** `openrouter/openai/text-embedding-3-small` via `litellm.embedding(...)`.
- **Image gen/edit:** `openrouter/google/gemini-2.5-flash-image` via `image_generation()` / `image_edit()`; `size`→`aspect_ratio`, `quality`→`image_size` (1K/2K/4K). Cost tracked in `response._hidden_params`. **NOT free — skip for free pools.**

---

## 2. OpenRouter provider routing (`provider` block)

Docs: `https://openrouter.ai/docs/guides/routing/provider-selection` · `.../model-fallbacks` · `.../auto-exacto` · `.../model-variants/free`

Sent in request body as `provider: { ... }`. Fields (free-tier-relevant subset):

| Field | Type | Use for solo free models |
|---|---|---|
| `max_price` | `{prompt, completion, request, image}` USD/M | **`{prompt:0, completion:0}` = hard free guard** (rejects any nonzero-price endpoint). Bonus L5. |
| `sort` | `"price"`\|`"throughput"`\|`"latency"` | `"throughput"` picks fastest free endpoint. Shortcut: append `:nitro` (throughput) / `:floor` (price) to slug. |
| `order` | `string[]` provider slugs | pin an upstream host of an OR model (rarely needed for free). |
| `only` / `ignore` | `string[]` | allow/skip specific upstream providers. |
| `allow_fallbacks` | bool (dflt true) | `false` = only the top provider, else fail. |
| `require_parameters` | bool | only providers supporting all request params. |

- **Default routing** = price-weighted load-balance across providers that host the model (inverse-square-of-price weighting; 30s outage avoidance). Setting `sort` or `order` **disables** load-balancing (strict order).
- **Auto Exacto** (default on tool-calling requests): reorders providers by real tool-call success rate + throughput. Opt out with `sort:"price"` / `:floor`.
- **Model-level fallbacks:** `models: [primary, fb1, fb2]` array (OpenAI SDK: in `extra_body`) OR Anthropic Messages `fallbacks: [{model}]` (≤3, `model`-field-only, can't combine with `models`). **NOTE:** for SOLO groups we do NOT want cross-model fallback — leave these OFF; LiteLLM router handles resilience via in-group deployments only.

---

## 3. NVIDIA NIM (`nvidia_nim/`)

Docs: NIM raw (operator-supplied) · endpoint `https://integrate.api.nvidia.com/v1/chat/completions` (OpenAI-compatible).

- **LiteLLM slug:** `nvidia_nim/nvidia/<model>` → e.g. `nvidia_nim/nvidia/nemotron-3-super-120b-a12b` (live-verified 2026-07-06 in `free-util`).
- **Key shape:** `nvapi-...` (distinct from OR's `sk-or-v1-...`; user-flagged). Env `NIM_KEY_1..2` (KEY_2 spare per memory).
- **Free by construction:** `integrate.api.nvidia.com` dev tier requires no card → all listed NIM models free. Structural free guard L2.
- **Candidate model ids (⬜ live-probe before config):**
  - `nvidia/nemotron-3-super-120b-a12b` — ✅ live (already in `free-util`).
  - `nvidia/nemotron-3-ultra-550b-a55b` — ⬜ from NIM raw docs (550b), UNVERIFIED under `nvidia_nim/`.
- **Reasoning params NIM accepts:** `reasoning_effort` (`"high"`...), `reasoning_budget`, plus standard `temperature/top_p/max_tokens/seed/stream`. OpenAI-compatible SSE (`choices[].delta.content`).
- **OR↔NIM overlap (the reason solo pool = OR+NIM):** nemotron family (120b super, 550b ultra) is the sweet spot — same model reachable via both providers with different keys → dual-provider solo groups get provider failover while staying one model.

---

## 4. Reasoning-token control (OpenRouter unified `reasoning` param)

Docs: `https://openrouter.ai/docs/use-cases/reasoning-tokens`

```json
"reasoning": { "effort": "high", "max_tokens": 2000, "exclude": false, "enabled": true }
```

- `effort`: `max|xhigh|high|medium|low|minimal|none` (OpenAI-style; ~95/80/50/20/10% of max_tokens). `max_tokens`: Anthropic-style budget. Use ONE, not both.
- `exclude:true` = model reasons internally, trace omitted from response. `enabled:true` = default medium.
- Per-model support surfaced in `GET /v1/models` → `reasoning:{supported_efforts, default_effort, mandatory, supports_max_tokens}`. `openrouter/free` + non-reasoning models omit `reasoning`.
- **Preserve reasoning across tool turns:** pass back `message.reasoning` (string) or `message.reasoning_details` (array; required for encrypted/summarized). Consecutive reasoning blocks must match original order.
- **Relevance to solo:** nemotron / deepseek-r1 / qwen-thinking are reasoning models — a solo group can be driven at a fixed `effort` for big-task depth. Legacy alias: `include_reasoning:true`.

---

## 5. LiteLLM routing / reliability (the rotation substrate)

Docs: `https://docs.litellm.ai/docs/routing` · `.../proxy/load_balancing` · `.../proxy/reliability` · `.../wildcard_routing` · `.../proxy/timeout` · `.../proxy/health_check_routing`

### 5.1 Routing strategies (`router_settings.routing_strategy`)
| Strategy | Behavior |
|---|---|
| `simple-shuffle` (default) | random even distribution |
| `usage-based-routing-v2` **(ours)** | lowest current RPM/TPM deployment |
| `least-busy` | fewest active requests |
| `latency-based-routing` | fastest responder |
| `cost-based-routing` | lowest cost |

### 5.2 Reliability primitives
- **Cooldown:** a deployment failing → cooled `cooldown_time` s. **All deployments cooled → filter bypassed, traffic keeps flowing** (native fail-open precedent; mirrors guard fail-open).
- **`num_retries`** + exponential backoff on RateLimitError; `retry_after` min-wait.
- **`RetryPolicy`** (per-exception retry counts) + **`AllowedFailsPolicy`** (N tolerated, cooldown on N+1; counter TTL must exceed health-check interval).
- **`fallbacks: [{group: [fb1, fb2]}]`** — general / `context_window` / `content_policy` types. Fires AFTER `num_retries` exhaust. Runtime mgmt endpoints: `POST/GET/DELETE /fallback` (needs `STORE_MODEL_IN_DB`). **Solo groups intentionally omitted from this map.**
- **Timeouts:** `router_settings.timeout` (whole call) + per-model `timeout` / `stream_timeout` (first-chunk).
- **`enable_pre_call_checks: true`** — gates the router filter hook the rotation-guard rides. Do NOT remove (guard filter goes silent).

### 5.3 Wildcard routing (evaluated, NOT adopted for solo)
`model_name: "openrouter/*"` routes any `openrouter/...` without pre-listing. **Rejected for solo** — wildcard can request a PAID slug, defeating free-only. Solo groups pre-list concrete `:free` ids so the config linter can enforce free-form.

---

## 6. LiteLLM `lite` CLI — first-party Claude-Code front-end

Docs: `https://docs.litellm.ai/docs/proxy/management_cli`

The `lite` CLI (thin laptop install, no proxy runtime) runs coding agents **through** the proxy:

```bash
lite claude                              # Claude Code → proxy
lite claude --model litellm/solo-nemotron-ultra   # PIN a specific gateway group
lite codex ;  lite opencode              # other agents
```

- **What it wires:** sets `ANTHROPIC_BASE_URL` = proxy root (Claude appends `/v1/messages`), `ANTHROPIC_AUTH_TOKEN`; clears stray `ANTHROPIC_API_KEY` so proxy token wins; **verifies the key against the proxy pre-launch** (bad creds fail fast), then execs the agent. `--skip-verify` to bypass the check. Anything after the agent name is forwarded untouched (`lite claude --resume`).
- **Model pin:** `lite claude --model <group>` OR export `ANTHROPIC_MODEL` / `ANTHROPIC_SMALL_FAST_MODEL`. Whatever it requests must exist on the proxy (`/v1/messages`). **This IS the singular-selection UX, first-party.**
- **Env:** `LITELLM_PROXY_URL`, `LITELLM_PROXY_API_KEY`. Also full CRUD: `lite models/keys/credentials/users/teams`, `lite chat completions`, `lite http request`.
- **vs FCC:** FCC (`docs/claw-research/free-claude-code`, third-party, reference-only) provides a local **UI + built-in smoke tests**; `lite claude` provides succinct first-party passthrough + model-pin + pre-launch key check, no UI. For "plug in keys, run Claude Code" `lite claude` is strictly simpler → **preferred front-end**; FCC kept documented for its UI/smoke niche. (Decision recorded in the solo spec; FCC-retirement deferred to impl.)

---

## 7. LiteLLM features noted (deferred / not in free-MVP)

| Feature | Verdict |
|---|---|
| Provider budget routing (`budget_limit` USD) | **Rejected for free** — USD-based, $0 spend never crosses (see VERBATIM ref §8). |
| Budget fallbacks (per-key `model_max_budget` → reroute) | deferred; USD-gated. |
| Dynamic TPM/RPM allocation (`dynamic_rate_limiter_v3`) | deferred (multi-tenant priority; single-user now). |
| Separate ITPM/OTPM (`enforce_model_rate_limits`) | deferred (provider split limits; free tiers don't publish these). |
| Prompt caching (`cache_control` / OR `X-OpenRouter-Cache`) | future win for repeated queries; adds header complexity. |
| Server tools (OR `openrouter:web_search/advisor/subagent/fusion`) | out of scope; agent supplies its own tools. |

---

## 8. Source index (fetch before load-bearing use)

OpenRouter: provider-selection · model-fallbacks · auto-exacto · model-variants/free · free-models-router-playground · reasoning-tokens · features/tool-calling · features/response-caching · features/server-tools(+advisor/subagent) · body-builder · classifiers.
LiteLLM: providers/openrouter · completion/input · completion/drop_params · routing · proxy/load_balancing · proxy/reliability · proxy/health_check_routing · proxy/dynamic_rate_limit · io_token_rate_limits · wildcard_routing · proxy/timeout · proxy/budget_fallbacks · proxy/management_cli · completion/prompt_caching.
NIM: `integrate.api.nvidia.com/v1` (OpenAI-compatible); model catalog at build.nvidia.com.
