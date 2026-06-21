# CanonClaw — Provider & Free-Model Reference (LIVE, 2026-06-21)

> Authoritative, **live-verified** catalogue of the free models + provider contracts CanonClaw's inference
> port (LiteLLM proxy) and the A0/KAME legacy path route across. Pasted by operator + smoke-tested this
> session. **NO key literals here** — keys live only in `/mnt/c/_DEVELOPMENT/.secret/accs_n_keys_AI.txt`
> (+ `GEMINI_API_INFO.txt`) and are injected as `os.environ/<VAR>` refs (see `infra/litellm/litellm-config.yaml`).
> Companion: [`ADOPTION-LEDGER.md`](ADOPTION-LEDGER.md), [`FINDINGS-LOG.md`](FINDINGS-LOG.md) Entry M/N.

## A. Google Gemini (high free-tier limits — 3 keys) — ✅ LIVE-VERIFIED
- **Endpoint (native):** `POST https://generativelanguage.googleapis.com/v1beta/models/<model>:generateContent`
  with header `X-goog-api-key: <key>` and body `{"contents":[{"parts":[{"text":"…"}]}]}`.
- **Verified working (2026-06-21):** `gemini-flash-latest` → PONG (chat); `gemini-flash-lite-latest` → ok (util).
- **Models available to these keys:** `gemini-3.1-flash-lite` · `gemini-3-flash-preview` · `gemini-2.5-flash` ·
  `gemini-flash-latest` · `gemini-flash-lite-latest` · `gemini-2.5-pro` · `gemini-3.1-pro-preview` · gemma-4-* …
- **KAME-dev pairing (use this):** **utility = `gemini-3.1-flash-lite`** (or `gemini-flash-lite-latest`),
  **chat = `gemini-flash-latest`** (the current flash). 3 keys = high aggregate free limits → prime rotation pool.
- **Via LiteLLM proxy:** provider `gemini/` — e.g. `model: gemini/gemini-flash-latest`, `api_key: os.environ/GEMINI_KEY_1`
  (one deployment per key under a shared `model_name` → router load-balances the 3 keys).
- **Via A0/KAME (legacy path):** add the 3 keys to A0 settings as a comma-list under the Gemini provider; pin
  per-project `_model_config` (chat=gemini-flash-latest, util=gemini-3.1-flash-lite); KAME rotates that pool.
  **KAME-dev tips:** errors surface on the *docket*, not the framework UI → **enable verbose mode in the KAME
  plugin config** and watch `docker logs agent-zero` to debug. (KAME stays reference-only — no Python edits.)
- 🔑 the curl key pasted in chat (`AQ.Ab8RN6…`) is **compromised → rotate**; never committed.

## B. OpenRouter free models (live list, 2026-06-21) — `:free` suffix or $0 pricing
**Coding (free-coder pool):**
- `qwen/qwen3-coder:free` — Qwen3-Coder 480B-A35B MoE, **1.05M ctx**, agentic coding/tool-use. *The* coder. (live; 429 under load)
- `openai/gpt-oss-120b:free` — ✅ 200 verified. · `qwen/qwen3-next-80b-a3b-instruct:free` — 262K ctx, agentic/RAG.
- `meta-llama/llama-3.3-70b-instruct:free` — 131K (live; 429 under load).
**Chat/general (free-chat pool):**
- `google/gemma-4-26b-a4b:free` — MoE 25.2B/3.8B-active, **256K ctx**, multimodal + native function calling.
- `nousresearch/hermes-3-405b-instruct:free` — frontier-level, 131K, strong function-calling.
**Small/util & reasoning:** `meta-llama/llama-3.2-3b-instruct:free` (131K) · `liquidai/lfm2.5-1.2b-instruct:free` ·
  `liquidai/lfm2.5-1.2b-thinking:free` (reasoning, 33K).
**Catch-all (elegant):** **`openrouter/free`** — random free-model router; **smart-filters for the features
  your request needs** (tool-calling/structured-output/image), then random-picks from the WHOLE current free
  pool. Response `.model` field reveals which model actually served. **This is the lever: `free-any` gives
  the entire rotating free pool without pinning every slug** (avoids the model-id-drift churn).
  **Via LiteLLM use `openrouter/openrouter/free`** (provider-prefix + model) — bare `openrouter/free` makes
  LiteLLM send model=`free` → 502. Free-pool snapshot 2026-06-21 (the router's selectable set): `gpt-oss-120b`/
  `gpt-oss-20b`, `qwen3-coder-480b`, `qwen3-next-80b`, `llama-3.3-70b`, `llama-3.2-3b`, `gemma-4-26b`/`-31b`,
  `hermes-3-405b`, cohere `north-mini-code`, poolside `Laguna M.1/XS.2`, nvidia `nemotron-3 nano/super/ultra`,
  liquid `lfm-2.5-1.2b`, venice `uncensored`. (Direct slugs drift — `gemma-4-26b-a4b:free` 400-invalid directly,
  but reachable via the router. Hermes direct slug = `nousresearch/hermes-3-llama-3.1-405b:free`.)
**Embed/rerank/safety (not for chat):** `nvidia/llama-nemotron-embed-vl-1b-v2`, `…-rerank-vl-1b-v2`,
  `nvidia/nemotron-3.5-content-safety` — for future RAG/guardrail layers.
- **DEAD on free now (404, do NOT pin):** `deepseek/deepseek-r1:free`, `deepseek/deepseek-chat-v3.1:free`,
  `google/gemini-2.0-flash-exp:free`, `z-ai/glm-4.5-air:free`. (Model-id drift — re-verify before pinning.)
- **OpenAI-compatible base:** `https://openrouter.ai/api/v1` (OpenCode/LiteLLM point here); optional ranking
  headers `HTTP-Referer` / `X-OpenRouter-Title`; `reasoning:{enabled:true}` + pass back `reasoning_details`.

## C. Other providers in the key file (for fleet spread)
Groq (3 keys — `llama-3.3-70b-versatile`, `llama-3.1-8b-instant`), Cerebras (5 keys — `llama-3.3-70b`),
NVIDIA NIM (1), SambaNova (1), Mistral (3), HuggingFace (2). Spread across these = all pools warm (DOD-6).

## D. A0 live access
- Funnel: `https://ccb0e06028b3.tail76011c.ts.net/` (X-API-KEY read at runtime from `~/.a0_api_key`; the token
  pasted earlier in chat is compromised → rotate). A0 = the **legacy executor adapter** (`A0Adapter`), KAME rotates its pools.

## E. OpenRouter integration surface (for the executor adapter)
- **3 ways in** (all OpenAI-compatible at `https://openrouter.ai/api/v1`): **REST** (`POST /chat/completions`,
  any lang); **Client SDK** (`@openrouter/sdk` TS / `pip install openrouter` — typed, thin); **Agent SDK**
  (`@openrouter/agent` — `callModel({model,messages,tools})` runs the multi-turn loop + `tool()` exec + state).
  Drop-in **OpenAI SDK** also works (set `baseURL`).
- **Function-calling + STRICT structured output are supported** — requests accept `tools:[{type:"function",
  function:{name,description,parameters:<JSON-schema>}}]` AND `response_format:{type:"json_schema",
  json_schema:{name,strict:true,schema}}`. **High value for the executor:** force the agent's edits/actions
  into a validated schema (deterministic parse — fewer hallucinated/malformed tool calls; pairs with the gate).
- **Latest-alias** `~provider/model-latest` (e.g. `~openai/gpt-latest`) auto-resolves newest — ⚠️ these are
  **PAID flagships**; for free use stick to explicit `:free` slugs or `openrouter/free` (freeOnlyGuard rejects `~…/gpt`).
- `GET /api/v1/models` → every slug (programmatic free-id discovery; pairs with `freeOnlyGuard`).
- **Skill pointer (fetch before building):** `github.com/OpenRouterTeam/skills/.../create-agent-tui` — reference
  for building an OpenRouter agent TUI (relevant to the `OpenRouterAgentAdapter` + SP4 Go/Bubbletea harness).
- App-attribution headers `HTTP-Referer` / `X-OpenRouter-Title` are optional (leaderboard only).

## F. Driving OpenCode (the PRIMARY executor) — optimal patterns
**e2e PROVEN 2026-06-21:** `opencode run --dir <wt> --model <prov>/<model> --format json
--dangerously-skip-permissions "<task>"` → implemented code on a FREE model via the proxy (cost 0) → gate GREEN
→ mutation-proven. OpenCode 1.17.9 in WSL `~/.opencode/bin/opencode` (NOT the Windows npm shim on `/mnt/c`).
- **Headless server (v2, optimal):** `opencode serve` → HTTP/OpenAPI on `:4096` (`GET /doc`). Drive via
  **`@opencode-ai/sdk`** `createOpencodeClient({baseUrl})`: `session.create`,
  `session.prompt({path:{id},body:{parts,model,format}})`, **`GET /session/:id/diff` → `FileDiff[]`** (clean diff
  recovery — REPLACES the git-snapshot hack), `session.abort`, `event.subscribe` (SSE). `opencode run --attach <url>`
  reuses a running server (no per-call cold boot). `OPENCODE_SERVER_PASSWORD` for basic auth.
- **Structured output:** `format:{type:"json_schema",schema}` → validated JSON (deterministic edits; retryCount 2;
  `StructuredOutputError` on fail). Pairs with the gate to make agent actions parse reliably.
- **Providers/auth:** opencode.json `provider` block (openai-compatible → our LiteLLM proxy), or `opencode auth login`
  / env keys / `.env`. `opencode models` lists ids; `OPENCODE_DISABLE_AUTOUPDATE`/`_LSP_DOWNLOAD` for clean headless.
- **Custom tools** (`.opencode/tools/*.ts` or global `~/.config/opencode/tools/`): `import {tool} from
  "@opencode-ai/plugin"` → `tool({description,args:tool.schema.*,execute})`; filename = tool name; multi-export →
  `<file>_<export>`; `execute(args,context)` with `context.{directory,worktree,sessionID}`; can shell to ANY language
  (`Bun.$\`python3 …\``). **CanonClaw use:** give OpenCode read-only helpers (e.g. `facts_check`, `run_tests`) — but
  the **Fact-Sheet GATE stays EXTERNAL** (Sacred Principle: the deterministic validator the agent must satisfy is
  never a tool the agent controls or can fake).
- **Agents/permissions:** `build` (full) / `plan` (read-only) primaries; `general`/`explore`/`scout` subagents;
  per-agent `permission` (edit/bash/webfetch = ask|allow|deny). ACP (`opencode acp`, stdin/stdout nd-JSON) embeds in editors.
