# Fable Handoff Prompt

You are Claude Fable 5 working in the CanonClaw workspace. Execute only the free-claude-code wiring pass described below. Stay path-specific and diff-specific: exact files, exact seams, exact env vars, exact tests. Do not produce a master inventory or redesign the architecture.

## Mission

Wire free-claude-code to CanonClaw's existing LiteLLM rotation endpoint so Claude Code can keep running through FCC while Claude Pro is rate-limited.

Use neutral implementation framing: configuration, provider routing, retry behavior, env wiring, adapter seams, and tests.

## Architecture Constraints

- LiteLLM remains the canonical gateway seam.
- OpenCode remains CanonClaw's primary executor path.
- A0/KAME is later-only for this integration.
- Do not edit KAME Python internals.
- Do not route through CC Switch at runtime.
- Do not make New-API primary.
- Do not bypass `.facts`, `.facts.staging`, or `.facts.evidence`.
- Never print keys or dump env contents.

## First Decision

Implement the clean first-class provider unless the operator explicitly chooses the no-code shim.

No-code shim for manual smoke only:

```dotenv
LM_STUDIO_BASE_URL=http://127.0.0.1:4000/v1
MODEL=lmstudio/free-coder
MODEL_SONNET=lmstudio/free-coder
MODEL_HAIKU=lmstudio/free-util
ENABLE_MODEL_THINKING=false
```

Clean implementation target:

```dotenv
LITELLM_BASE_URL=http://127.0.0.1:4000/v1
LITELLM_API_KEY=sk-noauth
MODEL=litellm/free-coder
MODEL_SONNET=litellm/free-coder
MODEL_HAIKU=litellm/free-util
ENABLE_MODEL_THINKING=false
```

## Files To Touch In free-claude-code

Base path:

```text
docs/claw-research/free-claude-code
```

Touch only these unless a test proves another small catalog update is required:

```text
config/provider_catalog.py
config/settings.py
providers/runtime/factory.py
providers/litellm/__init__.py
providers/litellm/client.py
.env.example
tests/providers/test_litellm.py
tests/providers/test_provider_runtime.py
tests/config/test_config.py
tests/contracts/test_feature_manifest.py
tests/contracts/test_provider_catalog_order.py
tests/contracts/test_admin_provider_manifest.py
tests/api/test_model_router.py
```

## Implementation Shape

Add a `litellm` provider descriptor:

```text
provider_id: litellm
display_name: LiteLLM
transport_type: openai_chat
credential_env: LITELLM_API_KEY
credential_attr: litellm_api_key
default_base_url: http://127.0.0.1:4000/v1
base_url_attr: litellm_base_url
proxy_attr: litellm_proxy
capabilities: chat, streaming, tools, thinking, rate_limit
```

Add settings:

```text
litellm_api_key: default sk-noauth, env LITELLM_API_KEY
litellm_base_url: default http://127.0.0.1:4000/v1, env LITELLM_BASE_URL
litellm_proxy: env LITELLM_PROXY
```

Implement `LiteLLMProvider` as a thin `OpenAIChatTransport` subclass:
- `provider_name="LITELLM"`
- base URL from config/default.
- API key from config/default.
- request body via `build_openai_chat_request_body`.
- keep provider-specific policy minimal; do not add model routing logic outside the existing `ModelRouter`.

Expected model behavior:
- `MODEL=litellm/free-coder` routes to provider id `litellm` and upstream model `free-coder`.
- `MODEL_HAIKU=litellm/free-util` routes Haiku requests to upstream model `free-util`.
- FCC sends OpenAI Chat Completions to LiteLLM; LiteLLM handles downstream rotation/cooldown.

## CanonClaw Files To Reference But Not Rewrite

```text
infra/litellm/litellm-config.yaml
.env.example
scripts/check-api-keys.ts
scripts/lib/secretLoader.ts
src/ash-core/inference/liteLLMAdapter.ts
src/ash-core/executor/a0Adapter.ts
```

Use these only to preserve env naming and architecture boundaries.

## Key Handling

The operator key file is local:

```text
/mnt/c/_DEVELOPMENT/.secret/accs_n_keys_AI.txt
```

Do not read it into your response. Do not paste values. Do not print an env dump.

Allowed output shape:

```text
provider=openrouter total=8 alive=7 fingerprints=sk-o...abcd,...
```

Disallowed output shape:

```text
OPENROUTER_KEY_1=<raw value>
```

## Tests

Add or update focused tests only:

```bash
pytest tests/providers/test_litellm.py
pytest tests/providers/test_provider_runtime.py
pytest tests/config/test_config.py
pytest tests/contracts/test_feature_manifest.py
pytest tests/contracts/test_provider_catalog_order.py
pytest tests/contracts/test_admin_provider_manifest.py
pytest tests/api/test_model_router.py
```

Expected assertions:
- `litellm/free-coder` parses to provider `litellm`, model `free-coder`.
- provider factory returns `LiteLLMProvider`.
- config loads `LITELLM_BASE_URL`, `LITELLM_API_KEY`, and `LITELLM_PROXY`.
- provider catalog/admin manifest includes LiteLLM.
- request body preserves upstream model name `free-coder`.
- no raw secret values appear in logs or test output.

## Smoke Path

Assume LiteLLM is booted separately:

```bash
.venv/bin/litellm --config infra/litellm/litellm-config.yaml --port 4000
```

Then run FCC with:

```dotenv
LITELLM_BASE_URL=http://127.0.0.1:4000/v1
LITELLM_API_KEY=sk-noauth
MODEL=litellm/free-coder
ENABLE_MODEL_THINKING=false
```

Verify:
- `GET /v1/models` exposes the configured LiteLLM provider model.
- one Claude Code prompt through `fcc-claude` reaches LiteLLM.
- LiteLLM logs show provider/model selection, not key values.

## Do Not Do

- Do not integrate A0/KAME now.
- Do not edit KAME Python internals.
- Do not add CC Switch to runtime routing.
- Do not make New-API primary.
- Do not inspect or emit raw keys.
- Do not broaden this into a CanonClaw rebuild.
