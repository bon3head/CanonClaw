# KAME Routing — provider tiers over the LiteLLM proxy

How the Solo Dev OS "provider tier hierarchy" maps onto CanonClaw's **actual** inference port.

> **Reality check.** The framework research assumed a hand-rolled `kame-router.ts` with manual
> 429 backoff across `ai-hub-manager/model_inventory.yaml`. That file does not exist. The real
> inference port is **`infra/litellm/litellm-config.yaml`** — a LiteLLM proxy that already does
> rotate / cooldown / fallback **natively**. Per `CLAUDE.md` §0, *KAME ≡ a subset of LiteLLM's
> native Router* (commodity, reference-only). **We therefore do NOT build a competing TS
> router** — that would duplicate what LiteLLM gives for free and add a second failure surface.

## The port
Executor + orchestrator talk only to the LiteLLM proxy (one OpenAI-compatible endpoint). Model
ids are live-verified (`docs/canonclaw-direction/PROVIDER-MODELS-REFERENCE.md`). Boot:

```
source .venv/bin/activate && set -a && source .env && set +a \
  && litellm --config infra/litellm/litellm-config.yaml
```

## Native rotation (already configured — do not re-implement)
From `infra/litellm/litellm-config.yaml` → `router_settings`:

| Setting | Value | Effect |
|---|---|---|
| `routing_strategy` | `usage-based-routing-v2` | spreads load across the keys in a model group |
| `cooldown_time` | `60` | a key that errors is benched 60s (the framework's "60s on 429") |
| `allowed_fails` | `1` | one failure trips the cooldown |
| `num_retries` | `3` | retry within/across the group before surfacing an error |
| `fallbacks` | see below | cross-group failover when a whole group is exhausted |

```yaml
fallbacks:
  - { free-coder: [free-chat, free-any] }
  - { free-chat:  [free-coder, free-any] }
  - { free-util:  [free-chat] }
```

## Tier → real model-group mapping
The proxy exposes **four group aliases**. Call the alias — never a hardcoded provider/model id
(that is architectural drift; CI flags it). The response `.model` field reveals which member served.

| Framework tier / use case | Call this group | Backing members (live-verified, FREE only) |
|---|---|---|
| Boilerplate / scaffold / single-file codegen | **`free-coder`** | OpenRouter qwen3-coder / gpt-oss-120b / qwen3-next-80b / llama-3.3-70b · Groq llama-3.3-70b · Cerebras llama-3.3-70b |
| General chat / reasoning / second opinion | **`free-chat`** | Gemini flash-latest ×3 keys · Gemini 2.5-flash · OpenRouter hermes-3-405b |
| Fast/cheap util · triage · local adversarial check | **`free-util`** | Gemini 3.1-flash-lite ×3 keys · Groq llama-3.1-8b-instant · OpenRouter llama-3.2-3b |
| Last-resort overflow (random free model) | **`free-any`** | OpenRouter `openrouter/free` random router |

**Paid lanes stay out of the proxy** (free-only by construction; `freeOnlyGuard` is the second
line of defence). Per `docs/SOLO-DEV-OS.md` routing: Claude Code Pro = architecture/HITL;
Perplexity Pro = research; Gemini (Google One) = long-context. These are operator-side, not proxy groups.

## CI adversarial review (Phase 4) vs. the proxy
The GitHub Action calls **Groq directly** (`GROQ_KEY_1..3` as repo secrets) because CI runs on
`ubuntu-latest` with no access to the local proxy. This is the accepted ADR-0001 deviation
(PR diffs egress to Groq). Any **local** pre-commit adversarial check should instead go through
the proxy's `free-util` group.

## ⚠️ KEY NOTE — keys EXIST but are NOT wired to the proxy
`bun run keys:check` (2026-06-25) confirms live keys are present for **SambaNova, Mistral,
NVIDIA NIM, Gemini, Cerebras, OpenRouter** (and Groq). **However, only `GEMINI` / `OPENROUTER`
/ `GROQ` / `CEREBRAS` are wired into `infra/litellm/litellm-config.yaml` `model_list`.**
SambaNova / Mistral / NVIDIA NIM keys are therefore **dormant** — the proxy never routes to
them, regardless of the framework's tier table. This is a deliberate wiring gap, **not** a
missing-key gap.

To activate a dormant provider: append a FREE model id to the relevant group's `model_list`
with `api_key: os.environ/<VAR>` — never a key literal, never a paid id; the free-only guard
must still pass. Until then, treat SambaNova/Mistral/NVIDIA tiers in any doc as **aspirational /
not reachable through the port.** `keys:check` reporting a provider does NOT mean the executor
can use it.

## Keys (see `.env.example`; validate with `bun run keys:check`)
`GEMINI_KEY_1..3` · `OPENROUTER_KEY_1..6` · `GROQ_KEY_1..3` · `CEREBRAS_KEY_1..5`
— stored in a chmod-600 `.env` (NEVER committed). `scripts/check-api-keys.ts` (`keys:check`,
`dash`) probes presence/liveness.

## Cross-links
`docs/LITELLM_ARCHITECTURE.md` · `docs/KAME_ORCHESTRATION_STACK_GUIDE.md` ·
`docs/AVAILABLE_MODELS.md` · `infra/litellm/README.md` · `docs/SOLO-DEV-OS.md` (routing tree).
