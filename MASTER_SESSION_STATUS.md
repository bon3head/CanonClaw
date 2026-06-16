# MASTER SESSION STATUS & RESUME — 2026-06-16

One-stop record of this (long) session: what was done, where everything lives, and
how to resume. Secret-free — credentials are referenced by **location**, never value.

---

## 0. TL;DR — four workstreams, all complete

| # | Workstream | State | Anchor |
|---|---|---|---|
| A | **Tier 5 Phase 5 + 6** (local lint scripts + CI workflows + CI annotations) | ✅ done, committed | rewritten history (`4150ae5`, `8cfeeb1`, …) |
| B | **OpenSpec × `.facts`** integration (facts-safe, audited) | ✅ done, committed | `9a6e69a` |
| C | **Agent Zero + KAME** integration (MCP + keys + working LLM) | ✅ done, working | container + `9a6e69a` (docs) |
| D | **`keys:check`** multi-provider key/​model tool | ✅ done, committed | `a0f0a33` |

Repo HEAD: **`a0f0a33`** on `feature/tier5-agent-integration`. Full suite **93 pass / 0 fail**.
`.facts` integrity hash `9fba7769…` unchanged all session.

---

## 1. Environments & dirs

- **Authoritative repo (WSL2):** `/home/justin/projects/CanonClaw` — branch `feature/tier5-agent-integration`. Bun, `bun:test`, strict tdd-guard ON.
- **Windows clone (stale baseline, read-only):** `C:\PROJECTS\Loom-Dev\CanonClaw`.
- **History note:** the branch underwent a `git filter-branch` rewrite mid-session (commit `184c7cf` REPOSITORY_PURGE_NOTICE). Earlier in-session Tier 5 commits live under rewritten hashes (`4150ae5`, `8cfeeb1`, `b488c0c`, …). Don't be alarmed that pre-rewrite SHAs aren't in `git log`.
- **Out-of-repo artifacts:** `/home/justin/output/` (the KAME/Agent Zero manual). Plan file: `/home/justin/.claude/plans/joyful-juggling-bentley.md`.
- **Memory:** `~/.claude/projects/-home-justin-projects-CanonClaw/memory/` (see `MEMORY.md`).

---

## 2. Workstream A — Tier 5 Phase 5 + 6 (CI integrity layer)

Local lint scripts + CI workflows that make `@implemented` facts provable. All TDD'd.
- Scripts: `scripts/{spec-staging-lint,check-staging-chronology,run-contextlint,test-quality-lint}.ts` + ESLint rules `scripts/eslint-rules/{no-trivial-literal-expect,require-expect-in-bun-test}.cjs`. Aliases: `spec:lint`, `spec:chronology`, `spec:contextlint`, `test-quality:lint`.
- CI: `.github/workflows/{spec-staging-lint,test-quality-lint}.yml`.
- **Deferred (next):** Phase 7 = CI **bot-promotion** workflow (`scripts/ci-promote-facts.ts` + `promote-facts.yml`) — needs `scripts/lib/evidenceBundle.ts` + human-only GitHub App/ruleset setup. Live ledger of deferred items: **`CURRENT_WORK_STATUS.md`**. Canonical resume: **`SESSION_RESUME_PRIMER.md`**.

---

## 3. Workstream B — OpenSpec × `.facts` (commit `9a6e69a`)

OpenSpec is the **pre-implementation proposal layer**; `.facts` stays authoritative.
- Install: `@fission-ai/openspec@1.4.1` (devDep). Dir: `openspec/` (`config.yaml`, `changes/`, `specs/`). Claude commands: `.claude/commands/opsx/` + skills `.claude/skills/openspec-*` → `/opsx:propose|apply|explore|archive|sync`.
- **Facts bridge (safe):** OpenSpec tasks call `bun run facts:stage` (→ `.facts.staging`); **never** writes `.facts` directly. `openspec/config.yaml` rules enforce this. `scripts/openspec-to-facts.sh` is **preview-only**.
- **Audit finding (don't repeat):** the prior Gemini plan used a fictional `.facts` format (`[id]\nstatus:`) + a script that appended `[SPECULATIVE]` straight into `.facts.staging` (corrupts `parseStaging`, bypasses protect-facts at runtime). Neutralized. Corrected spec: `docs/prompts-and-agent-specs/OPENSPEC_FACTS_INTEGRATION.md`; the old `OPENSPEC_FACTS_WORKFLOW.md` got a correction banner.
- **Real `.facts` format:** `@avcodes/facts` YAML — `- label: / id: / command: / tags: [implemented|spec]`. Mutated only via `facts:stage/promote/demote`.
- **OpenSpec docs:** https://github.com/Fission-AI/OpenSpec (README + `docs/opsx.md`).

---

## 4. Workstream C — Agent Zero + KAME (WORKING)

- **What's what:** **Agent Zero** = the framework (Docker container `agent-zero`, image `agent0ai/agent-zero:latest`) on `localhost:5080` (→ container :80), running `/a0/run_ui.py`. **KAME** = a plugin *inside* it (`/a0/usr/plugins/api_rotation_by_kame/kame_engine.py`) that rotates LLM API keys via LiteLLM. KAME has **no** endpoints; the MCP/A2A/API are Agent Zero's.
- **MCP registration (done):** `agent-zero` in Claude Code user scope, streamable-http → `http://localhost:5080/mcp/t-<TOKEN>/http`. **✔ Connected.** Tools: `mcp__agent-zero__send_message`, `mcp__agent-zero__finish_chat`. **Token lives in `~/.claude.json` → mcpServers.agent-zero** (derives from dummy creds `justin123/justin123`; treat as secret; not committed).
- **Root cause fixed:** chat model was `codex_oauth/gpt-5.5` + utility `github_copilot_oauth/gpt-4o` — **expired OAuth sessions** ("Your session has ended"). Switched to **`groq/llama-3.3-70b-versatile`** (chat) + `groq/llama-3.1-8b-instant` (utility) in `/a0/usr/plugins/_model_config/config.json`. Embedding stays HuggingFace. **Verified working** via External API (`KEYS_LIVE_OK`) + MCP round-trip.
- **Keys wired:** 17 provider keys into `/a0/usr/.env` as `API_KEY_<SERVICE>` (comma-separated → round-robin). OpenWebUI key **excluded** per instruction. `get_api_key()` (`/a0/models.py:203`) checks `API_KEY_<SERVICE>` first, then `<SERVICE>_API_KEY`.
- **Key model-config files:** settings `/a0/usr/settings.json`; model `/a0/usr/plugins/_model_config/config.json`; keys `/a0/usr/.env`.
- **Tailscale:** node `ccb0e06028b3` (`100.66.64.78`, `ccb0e06028b3.tail76011c.ts.net`), TLS cert present, **Funnel OFF** (`tailscale funnel status` = "No serve config"). LiteLLM `:4000` / CCR `:3456` not running (not needed — LiteLLM library keys from `.env`).
- **Operator manual (with token + endpoints — OUT of repo):** `/home/justin/output/KAME_AGENT_ZERO_INTEGRATION_MANUAL.md`. Token-free summary in repo `AGENTS.md`.
- **Docs:** Agent Zero https://www.agent-zero.ai/p/docs/ (+ `/p/docs/mcp-a2a/`); KAME https://github.com/Kame696/kame-api-engine.

---

## 5. Workstream D — `keys:check` tool (commit `a0f0a33` → updated)

`bun run keys:check` — smoke-tests every provider key, lists available + free models,
recommends the best **reasoning** model (FREE prioritized, paid clearly marked).
- File: `scripts/check-api-keys.ts` (+ tests `tests/scripts/check-api-keys.test.ts`). No new deps (Bun `fetch`). Hexagonal: pure core unit-tested, I/O shell live-integration-tested with real keys.
- **Modes:** default check (`--from-container` default | `--keys-file <path>` | `--env`); `--json` for agents; `--patch [--keys-file …] [--dry-run] [--restart]` adds **alive, unused** keys into `/a0/usr/.env` (additive, never prunes).
- **`--test-key <provider>` (NEW):** probes **all** keys for a single named provider (e.g. `--test-key openrouter`). Reads from `--keys-file` if provided, otherwise falls back to the hardcoded default operator key file (`/mnt/c/_DEVELOPMENT/.secret/accs_n_keys_AI.txt`, exported as `DEFAULT_KEYS_FILE`). Per-key detailed output: label, fingerprint, alive/dead, HTTP status, latency, model count. If alive, lists free models + total available models. Supports `--json`. Example: `bun run keys:check -- --test-key cerebras --json`.
- **Providers (verified registry, OpenAI-compatible `/v1/models` + Bearer; HF via `whoami-v2`; Gemini via `x-goog-api-key`):** Groq, OpenRouter, Cerebras, Mistral, NVIDIA NIM, SambaNova, HuggingFace, Gemini.
- **Free logic:** free-tier providers (groq/cerebras/sambanova/nvidia_nim/mistral/gemini) → all models free; OpenRouter → `:free` suffix or `pricing==0`; **HuggingFace = paid** (routes to paid providers).
- **OpenRouter meta-routers surfaced (cost-tagged, not auto-picked):** `openrouter/auto` [PAID], `openrouter/pareto-code` [PAID, best for coding], `openrouter/fusion` [$$$ EXPENSIVE], `openrouter/free` [FREE]. `openrouter/bodybuilder` excluded (it's a request builder).
- **Safety:** key values never printed (fingerprints only); recommendation is advisory (prints the apply one-liner; never auto-switches).
- **Last live result:** 25/25 keys alive across 8 providers (up from 23 — added Gemini key); recommended `mistral/magistral-small-latest [FREE]`.
- **Bugfix (this session):** added missing `import { readFileSync } from "node:fs"` — was used but never imported (latent bug in `--keys-file` path).

### Provider endpoints (for reference)
groq `api.groq.com/openai/v1/models` · openrouter `openrouter.ai/api/v1/models` (+ `/api/v1/key`) · cerebras `api.cerebras.ai/v1/models` · mistral `api.mistral.ai/v1/models` · nvidia_nim `integrate.api.nvidia.com/v1/models` · sambanova `api.sambanova.ai/v1/models` · huggingface `router.huggingface.co/v1/models` (validate `huggingface.co/api/whoami-v2`) · gemini `generativelanguage.googleapis.com/v1beta/models`.

---

## 6. Secrets & credentials — WHERE (never values)

- **Operator key file:** `/mnt/c/_DEVELOPMENT/.secret/accs_n_keys_AI.txt` (Windows). Annotated `## PROVIDER ##` + `Label: key -- used on: …`. 8 providers, 25 keys + 1 OpenWebUI (excluded). Keys marked `used on: A0` are in rotation; others are "unused/available".
- **Agent Zero rotation pool:** `/a0/usr/.env` inside the `agent-zero` container (`API_KEY_<SERVICE>`).
- **MCP token:** `~/.claude.json` → `mcpServers.agent-zero` (derives from `justin123/justin123` dummy creds).
- **Never** commit any of the above to git.

---

## 7. Tooling / MCP (verification vectors)

- **gentleman-book MCP** (user scope): architecture rubric. `docs/ARCHITECTURE-LENS.md` §7 = review checklist. Chapters: hexagonal-architecture, clean-architecture, ai-orchestration-patterns, software-architecture.
- **Perplexity MCP** (tokenless): `perplexity_ask`/`perplexity_search` — live web grounding before library/API decisions.
- **agent-zero MCP** (this session): `send_message`/`finish_chat`. Always `finish_chat` (512MB envelope).

---

## 8. Common issues + resolutions (this session)

| Issue | Fix |
|---|---|
| Agent Zero "Your session has ended. Please log in again" | chat model was a dead OAuth provider → switch to a key-based provider (Groq) in `/a0/usr/plugins/_model_config/config.json` |
| `get_api_key` ignored `<SVC>_API_KEY` | it checks `API_KEY_<SVC>` FIRST → wire that form |
| WSL non-interactive shell missing `curl`/`head`/`bunx` | use `bun -e`/`bun run`/`node_modules/.bin/<bin>`; PATH quirk `[[wsl2_path_setup]]` |
| OpenSpec init interactive prompt | `openspec init --tools claude < /dev/null` |
| tdd-guard "over-implementation"/"refactoring while red" | TDD truly minimal per test; for buggy first impl, `rm` + re-`Write`; new-module RED via dynamic-import/no-op fallback (`[[tdd_guard_workflow_techniques]]`) |
| protect-facts false-positive on `git commit` | write message to `/tmp/msg.txt`, `git commit -F` |

---

## 9. RESUME — what's next

1. **`keys:check`** is the KAME introspection extension (Phases 1-5 all done — see the KAME-integration block in §10). Modes: default check, `--deep`, `--coding`, `--kame-log`, `--test-key`, `--patch [--dry-run]`, `--prune-dead`. Open follow-up: NVIDIA free-model filtering (preview NIMs only).
2. **Agent Zero** runs **chat=`cerebras/gpt-oss-120b` (5 keys)**, utility=`groq/llama-3.1-8b` (3), embedding=hf. Cerebras + NVIDIA NIM are registered custom providers (plugin `/a0/usr/plugins/_custom_providers/`). 24 keys / 8 providers in rotation; Gemini now in the `google` pool. To change the active model: edit `_model_config/config.json` (no restart). Funnel off.
3. **Tier 5 Phase 7** (bot promotion) is the next major epic phase — see `SESSION_RESUME_PRIMER.md` + `CURRENT_WORK_STATUS.md`.
4. **OpenSpec** ready: `/opsx:propose "<feature>"` → review tasks.md → implement → `bun run facts:stage` → `facts:promote`.
5. Verify on resume: `git log --oneline -8` (KAME-integration Phases 1-5: `ba17ea3`→`2256099` + Phase-5-done commit); `bun test tests/scripts/ tests/tier5/hooks/ | tail -3` (106 pass / 0 fail); `bun run keys:check --from-container` (chat should show `cerebras:gpt-oss-120b` pool 5/5); `curl -s -o /dev/null -w "%{http_code}" http://localhost:5080/` (200); `cat .claude/tdd-guard/data/config.json` (`{"guardEnabled":true}`).

---

## 10. NEXT-SESSION INTENT — agentic API-key rotation roadmap

**Driving question to answer next session:** *"What is the best next step to ensure
this API-key rotator + key-surfacing script (`keys:check`) works robustly?"*

**Goal:** use as many API keys as possible, and eventually make key rotation **fully
agentic** — the harness/Agent Zero self-heals its own LLM access without human help.

**Roadmap (in order):**
1. **(current) Finish Agent Zero + KAME** — the rotation *engine*. Mostly done (running
   on Groq; 17 keys wired; KAME rotating). Still verify: does KAME actually cycle past a
   dead/quota'd key (`daily_quota_cooldown_seconds: 3600`)? Confirm behavior on 429/quota.
2. **Harden `keys:check`** — the *surfacing/health* layer. Candidate next steps:
   - Live-test `--patch --keys-file <p> --restart` end-to-end (it's only unit-tested via
     `mergeKeysIntoEnv`; the docker write path is untested live), then re-run `keys:check`
     to confirm the new keys are alive in rotation.
   - Add a scheduled health-check (cron/`/loop`) that flags newly-dead keys.
   - Wire an agent loop: `keys:check --json` → on a dead key, auto-run `--patch` from the
     key file (**the first agentic-rotation loop**).
   - Optional: surface per-key rate-limit/quota (OpenRouter `GET /api/v1/key` credits).
3. **Agentic account maker / key extractor** (the big step, its own epic): automate
   creating new provider accounts and extracting fresh API keys → append to the key file
   → `keys:check --patch` → rotation. This is what makes the key pool *unbounded*.
   Design TBD: per-provider signup automation, email/anti-bot handling, secure storage,
   provenance tagging in `/mnt/c/_DEVELOPMENT/.secret/accs_n_keys_AI.txt`.

**KAME-integration pass (HEAD `7816d24`) — `keys:check` is now KAME's introspection extension:**
- **Provider↔A0 mapping fix** (Phase 1, `ba17ea3`): Gemini's A0 service is `google`, so keys are
  written to / read from `API_KEY_GOOGLE` (`gemini↔google` mapped on both patch and `--from-container`).
  Before this the Gemini keys were invisible to the rotor.
- **`--deep`** (Phase 2, `0cc0767`): per-key probe + served-model list (catches auth-ok/0-models).
  **Active-model awareness**: report names the active `provider:model` (from `_model_config`) + pool depth.
  **`--kame-log <n>`**: raw tail of KAME's runtime rotation/cooldown log lines.
- **`--coding`** (Phase 3, `3dd1359`): coding-tuned recommendation (qwen3-coder/deepseek-v3/…), advisory.
- **`--prune-dead`** (Phase 4, `7816d24`): removes ONLY confirmed-dead keys (repeated 401/403; never
  429/5xx/timeout). **`--patch` now exercised live** — landed the alive Gemini key into `API_KEY_GOOGLE`
  (pool 0→1; dead `Gemini2Goog` excluded); KAME hot-reloads, no restart.
- **Live pool (container `/a0/usr/.env`, redacted):** groq 3, openrouter 6, mistral 3, sambanova 4,
  cerebras 5, google 1, nvidia_nim 1, huggingface 1. Recommendation: reasoning→`mistral/magistral-small`,
  coding→`openrouter/qwen3-coder:free`.
- **Phase 5 ✅ DONE** — Cerebras + NVIDIA NIM registered as custom A0 providers via the deployed
  plugin `/a0/usr/plugins/_custom_providers/` (repo copy: `deploy/agent-zero/_custom_providers/`).
  `get_providers("chat")` returns both; KAME rotates them live (`Chat|gpt-oss-120b ✅` Cerebras,
  `Util|llama-3.1-8b-instruct ✅` NVIDIA). **The earlier boot hang was boot-time Groq-429, NOT the
  plugin** — moving chat off the 429'd Groq pool let the same minimal plugin boot clean in ~28s.
- **NVIDIA free-model caveat (follow-up):** `keys:check` flags all 121 NVIDIA models as free, but only
  the **preview NIMs** (`nimType:nim_type_preview`, build.nvidia.com) are free. `/v1/models` exposes no
  preview flag → needs the build catalog or a curated allowlist. See STATUS.md. Router emoji-width still cosmetic.

**Live A0 model config (FINAL, this session):**
- **chat → `cerebras/gpt-oss-120b`** (5-key pool, fast, ~5M tok/day — biggest/best free pool),
  **utility → `groq/llama-3.1-8b-instant`** (3-key, fast, separate), **embedding → `huggingface`**.
  Path this session: chat moved Groq(3, 429-storming) → SambaNova(4) → **Cerebras(5, final)**; every
  step verified in the KAME log (`Chat|gpt-oss-120b ✅`, etc.). Cerebras completes turns the throttled
  Groq pool could not. Container backup: `config.json.bak-20260616-150809`; host copy of final:
  `/tmp/a0_final_config.json`.
- **Model selection is per-chat-context** (resolved at call time): existing/in-flight chats keep their
  old model; a switch applies to NEW chats. `get_plugin_config` reads config.json fresh (no cache) → a
  direct file edit + `docker cp` takes effect with no restart.
- **Models CONFIRMED working — live generation test (2026-06-16, real API calls, not hallucinated):**
  ✅ `cerebras/gpt-oss-120b` · ✅ `groq/llama-3.1-8b-instant` (→"OK") · ✅ `sambanova/DeepSeek-V3.1`
  (→"Ok") · ✅ `nvidia_nim/meta/llama-3.1-8b-instruct` (→"OK") · ✅ `gemini/gemini-2.5-flash`.
  All 5 returned HTTP 200 + valid `choices`. **`keys:check --kame-log` confirmed functioning** (exit 0;
  shows live `Chat|gpt-oss-120b ✅` Cerebras + `Util|llama-3.1-8b-instruct ✅` NVIDIA rotor lines).
  Re-run the check: `docker exec agent-zero` chat-completions probe per provider (keys stay in container).
- **Rotator VERIFIED working (2026-06-16, from live KAME log, `--kame-log 600`):** all 4 behaviors
  observed. Multi-key rotation — Groq `llama-3.1-8b-instant` cycled all 3 keys (`k007d1`/`k08bbb`/`k24203`),
  Groq `llama-3.3-70b` 3 keys, SambaNova `deepseek-v3.1` 2 keys (`k180d5`→`k87bdc`). 429 failover: **36**
  `429→next key` events. Pool-exhaustion sleeps: **28** "cooling" (sleeps instead of hammering).
  Recovery: **14** successful `✅` calls post-rotation. 1-key pools (NVIDIA/Gemini/HF) can't rotate by
  definition. Conclusion: RPM-aware rotation + 429 failover + adaptive backoff + pool-sick sleep all work.
- **Proving a key works — evidence ladder (weakest→irrefutable):** (1) format/prefix match → proves
  nothing; (2) auth 200 on `GET /v1/models` (`keys:check` `probeKey`) → key AUTHENTICATES only, NOT that
  it can generate — passes even at zero completion quota (the `gemini-2.0-flash limit:0` case); (3) real
  generation: `POST /chat/completions` → HTTP 200 + well-formed body with non-empty
  `choices[].message.content`/`finish_reason` and NO error JSON ← **the bar**; (4) in-situ via the real
  consumer: KAME picks the key by fingerprint and the turn succeeds (`[KAME] Chat|<model> ✅ <fp>`);
  (5) **irrefutable = isolation + real work + valid output + per-key fingerprint attribution + ≥2 repeats**.
  False positives defeated only at L3+: 200-on-`/models` with no gen quota, cached model lists, model 404,
  or 200 wrapping an error body. This session reached L4 for all 5 active models (see the live-generation
  + rotator records above; `keys:check probeKey`=L2, `--deep`=L2 per-key, the generation test=L3, KAME
  `✅ <fp>` logs=L4–5).
- **Relevant docs:** `MASTER_SESSION_STATUS.md` §10 (this block + model-confirmation + rotator + live
  config) · `deploy/agent-zero/_custom_providers/STATUS.md` (Phase-5 + Cerebras/NVIDIA live-gen proof) ·
  `AGENTS.md` (keys:check runbook) · `scripts/check-api-keys.ts` (`probeKey`/`fetchModels`/`--deep`) ·
  `tests/scripts/check-api-keys.test.ts` (no-key-leak + live tests).
- **Consumption pattern:** assign coding→one provider, reasoning→another, utility→a third,
  big-context→Gemini — separate free limits multiply effective daily throughput. Watch `keys:check
  --kame-log` for a pool stuck cooling (= that model overloaded → switch or deepen).

---

## 11. Daily Token Quota Analysis

Based on the 25 keys across 8 providers, here is the breakdown of the daily token capacities you can utilize. Because the keys map to separate email addresses (accounts/organizations), limits are calculated **per-key** rather than being pooled under a single account.

### Quota Breakdown by Provider

| Provider | Keys | Daily Limit per Account / Key | Total Daily Capacity | Key Constraints / Notes |
| :--- | :---: | :--- | :--- | :--- |
| **Groq** | 3 | • Large models: 1,000 RPD<br>• Small models: 14,400 RPD | **3,000 to 43,200 reqs/day**<br>(~12M to 172.8M tokens) | Shared organization-level limits. Subject to 12k TPM (large) / 30k TPM (small). |
| **OpenRouter** | 6 | • Unfunded: 50 RPD<br>• Funded (≥$10): 1,000 RPD | **300 to 6,000 reqs/day**<br>(~1.2M to 24M tokens) | Applies to free (`:free`) models. 20 RPM limit per key. |
| **Cerebras** | 5 | • 1,000,000 tokens/day (TPD) | **5,000,000 tokens/day** | Token bucket algorithm with continuous replenishment. |
| **Mistral** | 3 | • Rate limit: 1 RPS | **259,200 reqs/day max**<br>(~300k+ tokens practical) | No hard daily token limit on La Plateforme free tier. Subject to TPM/stability. |
| **NVIDIA NIM** | 1 | • ~1,000 reqs/day | **~1,000 reqs/day**<br>(~4M tokens) | Transitioned away from credit balance to 40 RPM + daily request volume limits. |
| **SambaNova** | 4 | • 200,000 tokens/day (TPD) | **800,000 tokens/day** | Free tier hard TPD limit. Upgrades to 20M TPD with billing method. |
| **HuggingFace** | 1 | • ~1,000 reqs/day | **~1,000 reqs/day**<br>(~4M tokens) | Serverless Inference API is request-volume limited (~50-100 reqs/hr). |
| **Gemini** | 2 | • 1,500 RPD / 1M TPM | **~150,000,000 tokens/day** | 1M TPM free tier limit. **Note:** Use `gemini-2.5-flash` (older `gemini-2.0-flash` is quota-capped at 0 on these keys). |

### Summary Totals

* **Standard / Conservative Daily Capacity:** **~177.3 Million tokens / day**
  *(Assumes large models on Groq, unfunded OpenRouter accounts, and Gemini keys used at standard high-context capacity).*
* **Maximum / High-Throughput Daily Capacity:** **~460.6+ Million tokens / day**
  *(Assumes small models on Groq, funded OpenRouter accounts, and high-frequency requests on Mistral/HuggingFace).*

