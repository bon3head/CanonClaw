# Resume Primer — Option A (litellm-native Anthropic) + Hardening + SOLO

**Date:** 2026-07-08 (Opus). **Branch:** feature/tier5-agent-integration. **HEAD:** 64450c4. **NO push** (origin read-only, ~229 unpushed).

## Decision context (ratified this session)
- **FCC is NOT needed for the Anthropic side — CONFIRMED from source + official docs.** litellm's native
  `/v1/messages` routes through the Router (`route_llm_request.py:522` → `_ageneric_api_call_with_fallbacks:6003`
  → `async_callback_filter_deployments:7659` → **`async_filter_deployments:7684`**) AND bridges Anthropic→non-Anthropic
  backends (`LiteLLMMessagesToCompletionTransformationHandler`, handler.py:305). So Claude Code via
  `ANTHROPIC_BASE_URL=http://127.0.0.1:4000` keeps the rotation guard active. Context7 (code.claude.com) confirms
  `ANTHROPIC_BASE_URL`+`ANTHROPIC_AUTH_TOKEN` → POST `/v1/messages`, "treats gateway as Anthropic-format endpoint".
- **Option A chosen** (drop FCC from critical path; keep in-repo for smoke/UI). Rationale: fewer moving parts,
  guard intact, and it's the "lite-claude front-end" the SOLO spec assumes + Justin's own UI/TUI + harness/factsheet/agents roadmap.
- `lite` CLI installed (v1.91.0): `lite claude` automates the env wiring. `lite login` needs the proxy up on :4000.

## DONE this session
1. **rotation-guard arc COMPLETE** (prior turns): Tasks 6-10, T1-T8 green, guard wired to production config,
   live 16/16 e2e (guard fired 8x under load), facts 7/7 @implemented. Commits 332d7e4..625b798. FP-4 hook FP logged 5c6c04d.
2. **Option A §2 (env canonicalization) — commit 64450c4:**
   - `.gitignore` hardened: `.env-old`, `**/.env-old`, `docs/.tmp/` (keys files were git-visible — FIXED).
   - Canonical **`.env` built** (chmod 600, gitignored, untracked) from `docs/.tmp/.env-old` via
     `$CLAUDE_JOB_DIR/tmp/build_env.py` — 21 unique keys: OPENROUTER_KEY_1-6, GROQ_KEY_1-3, CEREBRAS_KEY_1-2,
     SAMBANOVA_KEY_1-4, MISTRAL_KEY_1, NIM_KEY_1-5.
   - `.env.example` regenerated to match live config (Gemini removed; NIM naming fixed; all real slots).
   - `litellm-config.yaml` model_list **+8 deployments** (GROQ_KEY_3, CEREBRAS_KEY_2, SAMBANOVA_KEY_3/4,
     NIM_KEY_2-5) → **22 deployments**, every slot backed by .env, zero gaps/spares. YAML parses.

## NOT DONE (resume here, in order)
1. **§1 LIVE GATE — ✅ DONE 2026-07-10 (Fable): RATIFIED.** Evidence: `docs/agent-docs/2026-07-10-option-a-live-gate-evidence.md`.
   Found+fixed `.env` bracket contamination (build_env.py strip bug — gateway first booted keyless). Guard fired live 8×; claude-CLI leg wiring proven, client hang routed to SOLO. Original spec below for reference:
   - Boot: `set -a && source .env && set +a && PYTHONPATH= .venv/bin/litellm --config infra/litellm/litellm-config.yaml --port 4000`
     (or reuse `$CLAUDE_JOB_DIR/tmp/run-fcc-stack.sh start` — but that also boots FCC; for Option A just need :4000).
     NOTE: keys now in `.env`, so DON'T need the inline-key stack script anymore.
   - Drive Anthropic path directly: `curl -s http://127.0.0.1:4000/v1/messages -H "x-api-key: sk-noauth"
     -H "anthropic-version: 2023-06-01" -H "content-type: application/json"
     -d '{"model":"free-coder","max_tokens":128,"messages":[{"role":"user","content":"Write add(a,b)"}]}'`
   - EXPECT: 200 + real content + a `rotation-guard action=` line in the litellm log. That ratifies Option A.
   - Optionally: `ANTHROPIC_BASE_URL=http://127.0.0.1:4000 ANTHROPIC_AUTH_TOKEN=sk-noauth claude -p "reply: connected"`.
   - Teardown by PID (`ss -ltnp | grep :4000`), never pkill -f. KEY RESCAN after (real keys now in .env — that's fine/gitignored; just confirm no leak to tracked files).
2. **§3 HARDENING (we know how; red-first per register policy):**
   - **FP-4 hook fix:** `protect-facts.sh:77` → `(^|[^-])>+[[:space:]]*[^[:space:]]*\.(facts|facts\.staging|facts\.evidence)`
     (perplexity-confirmed safe: keeps `2>`/`>>`/`1>>`, excludes `->`). Red-first in `tests/tier5/hooks/protect-facts.test.ts`;
     deny-cases must still deny, allow-case (message text `staging -> .facts`) must pass. Then mark FP-4 FIXED in register.
   - **F2 `_deadline` KeyError:** validate ladder leaf keys (`floor_s/cap_s/base_s/ceiling_s`) in `_load_policy`
     (`infra/litellm/rotation_guard.py`) → guard NO-OPs on malformed policy. Red-first.
   - **F3 lock-free read:** zero-risk today; add a code comment documenting the "no-await-in-locked-section" invariant. No lock.
3. **§4 SOLO config arc (then SP1):** spec = `solo_model_selection_spec` memory + its design doc. `solo-<model>` = 1 model × N keys,
   pure fallback pool, lite-claude front-end. NIM now has 5 keys = natural `solo-nim` pool. Execute its own TDD/facts flow. Then SP1 (the IP).

## SECURITY notes (this session)
- Justin pasted 5 NIM keys inline in chat (transcript exposure) + provided `docs/.tmp/.env-old`. All free/$0, "fair game."
  Keys read from FILE, never reproduced. `.env-old` + `docs/.tmp/` now gitignored.
- SELF DEFECT: a stack-script read used redaction `[A-Za-z0-9]+` which truncated at `_`/`-` and leaked one nvapi key
  cleartext earlier. Future redaction MUST be `[A-Za-z0-9_-]+`. Recommend Justin rotate that one leaked NIM key when convenient.
- `.env` holds real keys but is gitignored + chmod 600 — sanctioned under Option A. `docs/.tmp/.env-old` can be deleted once `.env` verified.

## Key files
- Canonical keys: `.env` (gitignored). Source holding file: `docs/.tmp/.env-old` (gitignored). Builder: `$CLAUDE_JOB_DIR/tmp/build_env.py`.
- Config: `infra/litellm/litellm-config.yaml` (22 deployments). Guard: `infra/litellm/rotation_guard.py`. Policy: `infra/litellm/rotation-policy.yaml`.
- Hook: `.claude/hooks/protect-facts.sh` (FP-4 at :77). Register: `docs/agent-docs/HOOK-FALSE-POSITIVE-REGISTER.md`.
- Memory: [[rotation-guard-sdd-arc]], [[inference-rotation-not-wired]], [[protect_facts_hook_false_positives]], [[solo_model_selection_spec]].
