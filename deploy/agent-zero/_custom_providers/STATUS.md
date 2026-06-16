# `_custom_providers` — Cerebras + NVIDIA NIM as A0 model providers

**Status: DEFERRED (not deployed).** The provider-registration *mechanism* is verified, but
deploying this as a conf-only plugin hung Agent Zero's boot. Do **not** `docker cp` these into a
running container without following the completion steps below.

## Goal
Register `cerebras` and `nvidia_nim` as OpenAI-compatible chat providers so KAME can rotate their
key pools (`API_KEY_CEREBRAS`, `API_KEY_NVIDIA_NIM`, already populated in `/a0/usr/.env`). They are
**not** native A0 providers (absent from `/a0/conf/model_providers.yaml`).

## Verified ✅
- YAML parses; schema matches the live catalog (`models_list` + `kwargs.api_base`), modeled on the
  built-in `/a0/plugins/_oauth/conf/model_providers.yaml` (the one proven conf-shipping plugin).
- With the plugin present, `/opt/venv-a0/bin/python -c "from helpers import providers as p; ..."`
  → `get_providers("chat")` **includes both `cerebras` and `nvidia_nim`**. The merge works.
- Key resolution confirmed: provider id → `API_KEY_<ID.upper()>` (`API_KEY_CEREBRAS` / `API_KEY_NVIDIA_NIM`).

## Blocker ⚠
Deploying `plugin.yaml` + `conf/model_providers.yaml` into `/a0/usr/plugins/_custom_providers/` and
restarting **hung the boot**: the log stalled after `Preload completed`, the web server never logged
`Uvicorn running on http://0.0.0.0:80`, and nothing bound to :80 (`run_ui` idle/blocked). Removing the
plugin and restarting recovered in ~24s.

Two unresolved hypotheses (not isolated — required interrupting the live instance to test):
1. **Structure** — a conf-only plugin may be insufficient; `_oauth` (proven) ships a full structure
   (`api/`, `extensions/`, `helpers/`, `default_config.yaml`, `plugin.yaml`).
2. **Boot-time 429** — the active chat model is `groq` (3 keys); during the failed boot the Groq pool
   was **429-saturated** (KAME logs showed all 3 keys cooling, sleeping 20→40s). If A0 makes a chat
   call at boot, KAME's sleep would stall `run_ui` exactly as observed — making the plugin innocent.

## Completion steps (do when ready)
1. Give the chat pool quota headroom: either wait for Groq to recover, or temporarily set the active
   chat model to a fresh pool (e.g. `google/gemini-2.5-flash`, now in rotation) via
   `POST /api/plugins/_model_config/model_config_set` or by editing `_model_config/config.json`.
2. Deploy the plugin — modeled on `_oauth`'s **full** structure, OR scaffolded by A0's own
   `a0-create-plugin` skill (run it when A0 is NOT throttled):
   ```bash
   docker exec agent-zero sh -c 'mkdir -p /a0/usr/plugins/_custom_providers/conf'
   docker cp plugin.yaml agent-zero:/a0/usr/plugins/_custom_providers/plugin.yaml
   docker cp conf/model_providers.yaml agent-zero:/a0/usr/plugins/_custom_providers/conf/model_providers.yaml
   docker restart agent-zero
   ```
3. Verify boot reaches `Uvicorn running on http://0.0.0.0:80` and HTTP 200 within ~60s. If it hangs,
   remove the plugin and restart (it recovers), and the cause is the plugin structure (hypothesis 1).
4. Verify providers: `get_providers("chat")` includes `cerebras` + `nvidia_nim`.
5. Smoke-test rotation: set the **utility** model to `cerebras/<model>` then `nvidia_nim/<model>`,
   trigger a turn (MCP `send_message`), and watch `bun run keys:check --kame-log 80` for
   `[KAME] ...cerebras...` / `...nvidia_nim...` rotation lines. Restore the model config afterward.
