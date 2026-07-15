# Quick Wiring Plan: free-claude-code to CanonClaw LiteLLM

## Verdict

Point free-claude-code at CanonClaw's LiteLLM endpoint first. Do not put A0/KAME, CC Switch, or New-API in the critical path for this setup.

Immediate no-code path:
- Boot CanonClaw LiteLLM on `http://127.0.0.1:4000/v1`.
- Configure free-claude-code to use its existing `lmstudio` OpenAI-compatible provider as a local shim:
  - `LM_STUDIO_BASE_URL=http://127.0.0.1:4000/v1`
  - `MODEL=lmstudio/free-coder`
  - `MODEL_SONNET=lmstudio/free-coder`
  - `MODEL_HAIKU=lmstudio/free-util`
  - `ENABLE_MODEL_THINKING=false`

Clean follow-up patch:
- Add a first-class `litellm` provider to free-claude-code and use `MODEL=litellm/free-coder`. This avoids overloading the LM Studio provider name and supports `LITELLM_API_KEY`.

## Endpoint Shape

free-claude-code receives Claude Code Anthropic traffic at its normal proxy:

```text
Claude Code -> fcc-server /v1/messages
```

free-claude-code then converts to OpenAI Chat Completions and calls LiteLLM:

```text
POST http://127.0.0.1:4000/v1/chat/completions
Authorization: Bearer ${LITELLM_API_KEY:-sk-noauth}
Content-Type: application/json

{
  "model": "free-coder",
  "messages": [{"role": "user", "content": "..."}],
  "stream": true
}
```

LiteLLM owns rotation/cooldown through `infra/litellm/litellm-config.yaml` virtual model groups:
- `free-coder`
- `free-chat`
- `free-util`
- `free-any`

## CanonClaw Files To Reuse

Use only these CanonClaw pieces for the quick setup:
- `infra/litellm/litellm-config.yaml`: canonical free-pool gateway config.
- `.env.example`: expected LiteLLM env names for `OPENROUTER_KEY_*`, `GROQ_KEY_*`, `CEREBRAS_KEY_*`, `GEMINI_KEY_*`, and `LITELLM_KEY`.
- `scripts/check-api-keys.ts`: secret-safe key health, masked fingerprints, provider counts, KAME/A0 patching if needed later.
- `scripts/lib/secretLoader.ts`: masking and format-validation helpers.
- `src/ash-core/inference/liteLLMAdapter.ts`: evidence of CanonClaw's OpenAI-compatible LiteLLM contract, not required in the FCC critical path.

Avoid `scripts/parse-keys.ts` for model-context work. It emits raw shell exports and only covers part of the provider set. If Fable needs key-file automation, make it a local writer that reports provider/count/fingerprint only.

## free-claude-code Seams

No-code shim:
- `docs/claw-research/free-claude-code/config/settings.py`: already supports `LM_STUDIO_BASE_URL`, `MODEL`, and `MODEL_*`.
- `docs/claw-research/free-claude-code/providers/lmstudio/client.py`: already calls OpenAI Chat Completions against a configurable base URL.
- `docs/claw-research/free-claude-code/cli/launchers/claude.py`: already launches Claude Code with `ANTHROPIC_BASE_URL` pointed at FCC. Do not change it.

Clean provider patch:
- `config/provider_catalog.py`: add `litellm` descriptor with OpenAI-chat transport.
- `config/settings.py`: add `litellm_api_key`, `litellm_base_url`, and optional `litellm_proxy`.
- `providers/litellm/client.py`: small OpenAI-chat provider using `build_openai_chat_request_body`.
- `providers/litellm/__init__.py`: export provider class.
- `providers/runtime/factory.py`: add provider factory and `PROVIDER_FACTORIES` entry.
- `.env.example`: add `LITELLM_BASE_URL`, `LITELLM_API_KEY`, `LITELLM_PROXY`, and examples for `MODEL=litellm/free-coder`.
- Tests: add focused provider/config/router/admin manifest coverage.

## Env Wiring

CanonClaw LiteLLM env:

```dotenv
OPENROUTER_KEY_1=
OPENROUTER_KEY_2=
OPENROUTER_KEY_3=
OPENROUTER_KEY_4=
OPENROUTER_KEY_5=
OPENROUTER_KEY_6=
GROQ_KEY_1=
GROQ_KEY_2=
GROQ_KEY_3=
CEREBRAS_KEY_1=
CEREBRAS_KEY_2=
CEREBRAS_KEY_3=
CEREBRAS_KEY_4=
CEREBRAS_KEY_5=
GEMINI_KEY_1=
GEMINI_KEY_2=
GEMINI_KEY_3=
LITELLM_KEY=sk-noauth
```

free-claude-code no-code shim env:

```dotenv
LM_STUDIO_BASE_URL=http://127.0.0.1:4000/v1
MODEL=lmstudio/free-coder
MODEL_SONNET=lmstudio/free-coder
MODEL_HAIKU=lmstudio/free-util
ENABLE_MODEL_THINKING=false
PROVIDER_RATE_LIMIT=60
PROVIDER_RATE_WINDOW=60
PROVIDER_MAX_CONCURRENCY=3
ANTHROPIC_AUTH_TOKEN=freecc
```

free-claude-code clean provider env:

```dotenv
LITELLM_BASE_URL=http://127.0.0.1:4000/v1
LITELLM_API_KEY=sk-noauth
MODEL=litellm/free-coder
MODEL_SONNET=litellm/free-coder
MODEL_HAIKU=litellm/free-util
ENABLE_MODEL_THINKING=false
PROVIDER_RATE_LIMIT=60
PROVIDER_RATE_WINDOW=60
PROVIDER_MAX_CONCURRENCY=3
ANTHROPIC_AUTH_TOKEN=freecc
```

## Minimal Test Path

1. Validate key health without printing secrets:

```bash
bun run keys:check --keys-file /mnt/c/_DEVELOPMENT/.secret/accs_n_keys_AI.txt --deep --coding --json
```

2. Boot LiteLLM:

```bash
set -a
source .env
set +a
.venv/bin/litellm --config infra/litellm/litellm-config.yaml --port 4000
```

For first smoke, prefer `simple-shuffle` in `infra/litellm/litellm-config.yaml` if `usage-based-routing-v2` asks for Redis. Keep `cooldown_time`, `allowed_fails`, and `num_retries`.

3. Check the LiteLLM model list:

```bash
curl -fsS http://127.0.0.1:4000/v1/models \
  -H "Authorization: Bearer ${LITELLM_KEY:-sk-noauth}"
```

4. Send one direct LiteLLM completion against `free-coder`.

5. Start `fcc-server`, then run `fcc-claude`. Confirm Claude Code's `/model` picker shows the FCC gateway model for `lmstudio/free-coder` or `litellm/free-coder`.

6. Send one harmless prompt through `fcc-claude`; confirm LiteLLM logs show a selected downstream provider/model and no key values.

## Out Of Scope

- No KAME Python edits.
- No CC Switch runtime routing.
- No New-API primary gateway.
- No key values in prompts, docs, logs, or generated handoffs.
- No broad CanonClaw rebuild.
