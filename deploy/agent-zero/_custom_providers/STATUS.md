# `_custom_providers` — Cerebras + NVIDIA NIM as A0 model providers

**Status: ✅ DONE — deployed and live.** The minimal conf-only plugin (`plugin.yaml` +
`conf/model_providers.yaml`) is deployed at `/a0/usr/plugins/_custom_providers/` in the running
container. `get_providers("chat")` returns `cerebras` + `nvidia_nim`; both are KAME-rotated live
(`Chat|gpt-oss-120b ✅` on Cerebras, `Util|llama-3.1-8b-instruct ✅` on NVIDIA). A0 HTTP 200.

**Root cause of the earlier boot hang: NOT the plugin.** It was a boot-time chat-model call stalling
on the 429-saturated Groq pool (KAME sleeping). Once the active chat model was moved to a fresh pool
(SambaNova, then Cerebras), the same minimal plugin booted clean in ~28s. Hypothesis 1 (plugin
structure) was wrong; hypothesis 2 (boot-time Groq-429) was correct.

**Redeploy after a container rebuild:**
```bash
docker exec agent-zero sh -c 'mkdir -p /a0/usr/plugins/_custom_providers/conf'
docker cp plugin.yaml             agent-zero:/a0/usr/plugins/_custom_providers/plugin.yaml
docker cp conf/model_providers.yaml agent-zero:/a0/usr/plugins/_custom_providers/conf/model_providers.yaml
docker restart agent-zero   # ensure the active chat model is on a non-429'd pool first
```

**Live generation confirmed (2026-06-16, not hallucinated):** ✅ Cerebras `gpt-oss-120b` and
✅ NVIDIA `meta/llama-3.1-8b-instruct` both returned HTTP 200 + valid `choices` from their endpoints,
and both rotated under KAME in A0 (`Chat|gpt-oss-120b ✅`, `Util|llama-3.1-8b-instruct ✅`).

**Known follow-up (NVIDIA free models):** `keys:check` flags all 121 NVIDIA models as free, but only
the **preview NIMs** (`nimType:nim_type_preview`, viewable at
https://build.nvidia.com/models?filters=nimType%3Anim_type_preview) are actually free. The OpenAI
`/v1/models` endpoint returns only `id/object/created/owned_by` — no preview flag — so accurate
filtering needs NVIDIA's build catalog or a curated preview allowlist. Not yet implemented.

---

## Historical: refined execution plan (kept for reference)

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

## Refined execution plan (de-risked)

The active **chat model is now `sambanova/DeepSeek-V3.1`** (not the 429-prone Groq), which removes the
boot-time Groq-429 confound. This lets us cleanly decide between the two hypotheses with one controlled
restart, and bounds the risk with an auto-revert (A0 ends healthy either way).

**Step 0 — pre-flight (no restart):** confirm `keys:check --from-container` shows chat = `sambanova:...`;
back up `/a0/usr/plugins/_model_config/config.json` and note `/a0/usr/.env` pool counts.

**Step 1 — boot-hang isolation test (the decisive step):** deploy the minimal conf-only plugin and
restart, with a safety harness — poll HTTP for ≤90s; if not ready, auto-remove the plugin and restart
to recover.
```bash
docker exec agent-zero sh -c 'mkdir -p /a0/usr/plugins/_custom_providers/conf'
docker cp plugin.yaml             agent-zero:/a0/usr/plugins/_custom_providers/plugin.yaml
docker cp conf/model_providers.yaml agent-zero:/a0/usr/plugins/_custom_providers/conf/model_providers.yaml
docker restart agent-zero   # then poll :5080 for HTTP 200; on failure rm -rf the plugin + restart
```
- **Boots clean (HTTP 200 + `Uvicorn running on :80`)** → the minimal plugin is fine; the earlier hang
  was boot-time Groq-429 (hypothesis 2). Go to Step 3.
- **Hangs again** → plugin-structure is the cause (hypothesis 1). Auto-revert, go to Step 2.

**Step 2 — full-structure plugin (only if Step 1 hangs):** scaffold via A0's own `a0-create-plugin`
skill (A0 chat is on SambaNova now, so the skill task won't stall on Groq-429), OR copy `_oauth`'s full
layout (`api/`, `extensions/`, `helpers/`, `default_config.yaml`) and bisect which file is required.
Redeploy + restart with the same safety harness.

**Step 3 — verify registration:**
`/opt/venv-a0/bin/python -c "from helpers import providers as p; ids=[x['value'] for x in p.get_providers('chat')]; print('cerebras' in ids, 'nvidia_nim' in ids)"` → both `True`.

**Step 4 — smoke-test KAME rotation:** point the **utility** model at `cerebras/gpt-oss-120b` (edit
`_model_config/config.json` — resolves at call time, no restart), trigger a turn, and watch
`bun run keys:check --kame-log 80` for `[KAME] Util|gpt-oss-120b ✅ k...` rotating the 5-key Cerebras
pool. Repeat for `nvidia_nim/<model>`. Restore the config afterward.

**Step 5 — make durable:** if it works, mark this STATUS DONE, commit, and consider switching chat to
`cerebras/gpt-oss-120b` (5 keys, fast, ~5M tok/day) — the biggest free pool.
