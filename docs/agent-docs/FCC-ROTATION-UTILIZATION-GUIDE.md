# free-claude-code (FCC) + LiteLLM Rotation — Utilization Guide

**Purpose:** run free-claude-code end-to-end on the CanonClaw free-tier rotation stack.
Consolidates everything proven this session (arc commits `4a64df3..0b09020`). Companion
docs: `ROTATION-HARDENING-EXECUTION-FRONTIER.md` (rotation arc), `2026-07-06-OPENROUTER-
LEVERAGE-VALIDATION-LEDGER.md` (quota law), `docs/agent-docs/LITELLM-VERBATIM-ROTATION-
REFERENCE.md` (LiteLLM internals). Written 2026-07-06.

---

## 1. The stack in one picture

```
Claude-Code client (FCC, :8082)          "MODEL=litellm/free-coder"
        │  Anthropic /v1/messages  (SSE stream)
        ▼
free-claude-code server  (translates Anthropic <-> OpenAI, provider adapters)
        │  OpenAI /v1/chat/completions
        ▼
LiteLLM proxy  (:4000)   THE INFERENCE PORT — rotate / cooldown / fallback
        │  provider-native calls, one deployment per key
        ▼
Free providers: OpenRouter ×6 keys · Groq ×2 · Cerebras ×1 · SambaNova ×2 · Mistral ×1 · NIM ×1
                (each key = separate ACCOUNT = separate quota pool)
```

**Layer contract:** FCC owns Anthropic-protocol translation + client-side resilience
(sliding-window limiter 40/60s, exp-backoff ×5, early+midstream stream recovery ×5).
LiteLLM owns key rotation, per-deployment cooldown, group fallback. They are LAYERED,
not competing — proven correct this session (arbiter: harvest patterns, never merge).

---

## 2. The quota law (why this multiplies throughput)

THE load-bearing finding of the OpenRouter leverage arc:

- Free-tier limits bind **per ACCOUNT, not per key**. `is_free_tier` is a user property.
- OpenRouter: 50 req/day no-credits; **1000/day after $10 LIFETIME credits**; 20 RPM always.
- Per-key `limit` field = spend cap only. A **$0-cap, no-card key still serves free models**
  (proven live). Multi-key SAME account multiplies NOTHING. Multi-ACCOUNT multiplies everything.
- Operator confirmed: **every unique key = separate account**. So OpenRouter 7 accounts =
  **350 req/day free today**, **7000/day if $10×7**. Groq 2 pools, SambaNova 2, Cerebras 1,
  NIM 1, Mistral 1 — account fan-out already materialized across ALL providers.
- Dominant PRACTICAL constraint is not account caps but **per-model upstream congestion**
  (`qwen3-coder:free` "limited to 8 requests per minute — high demand"). The random
  `openrouter/free` router (group `free-any`) dodges congestion by selection = reliability
  anchor; pinned deployments are best-effort quality tiers above it.

**Generalization for any provider:** discover quota SCOPE first (per-key vs per-account vs
per-org). That single fact decides whether collecting more keys helps at all.

---

## 3. Prerequisites (verify before boot)

| Need | Check | Fix if missing |
|---|---|---|
| litellm installed | `.venv/bin/litellm --version` | `PYTHONPATH= uv pip install litellm` in `.venv` |
| FCC present | `ls docs/claw-research/free-claude-code/` | nested git repo, v3.4.0, own history |
| FCC has litellm provider | `grep -r "litellm/" docs/claw-research/free-claude-code/` | `MODEL=litellm/free-coder` = first-class |
| keys | operator re-supplies per session | inline env at boot ONLY — never write to disk |
| ports free | `ss -ltnp \| grep -E ':4000\|:8082'` | teardown by PID (see §7) |

**PYTHONPATH= prefix on EVERY python/litellm/uv command** — the shell profile poisons
3.14 venvs otherwise (memory-encoded trap).

---

## 4. Boot sequence (proven this session)

### 4a. LiteLLM gateway (:4000) — inline env, keys never on disk

```bash
PYTHONPATH= \
OPENROUTER_KEY_1='sk-or-...' OPENROUTER_KEY_2='...' OPENROUTER_KEY_3='...' \
OPENROUTER_KEY_4='...' OPENROUTER_KEY_5='...' OPENROUTER_KEY_6='...' \
GROQ_KEY_1='gsk_...' GROQ_KEY_2='gsk_...' CEREBRAS_KEY_1='csk-...' \
SAMBANOVA_KEY_1='...' SAMBANOVA_KEY_2='...' MISTRAL_KEY_1='...' NIM_KEY_1='nvapi-...' \
.venv/bin/litellm --config infra/litellm/litellm-config.yaml --port 4000 \
  > "$CLAUDE_JOB_DIR/tmp/litellm.log" 2>&1 &
```

Readiness poll (never assume up):

```bash
for i in $(seq 1 30); do
  g=$(curl -s --max-time 2 http://127.0.0.1:4000/v1/models -H "Authorization: Bearer sk-noauth" | grep -c free-coder)
  [ "$g" -ge 1 ] && break; sleep 2
done
ss -ltnp | grep ':4000' | grep -o 'pid=[0-9]*'   # CONFIRM port-owner PID
grep -o "Uvicorn running on [^\"]*" "$CLAUDE_JOB_DIR/tmp/litellm.log" | head -1  # check for silent port drift
```

### 4b. FCC server (:8082) — subshell cd so session CWD untouched

```bash
(cd docs/claw-research/free-claude-code && PYTHONPATH= \
  MODEL=litellm/free-coder \
  LITELLM_BASE_URL='http://127.0.0.1:4000/v1' LITELLM_API_KEY=sk-noauth \
  MESSAGING_PLATFORM=none FCC_OPEN_BROWSER=false VOICE_NOTE_ENABLED=false \
  uv run fcc-server) > "$CLAUDE_JOB_DIR/tmp/fcc.log" 2>&1 &
```

Bare `cd` persists across Bash-tool calls and breaks relative-path hooks — always
`(cd sub && cmd)` in a subshell (memory: CWD-drift trap).

### 4c. Smoke (one high-impact query end-to-end)

```bash
curl -s --max-time 300 http://127.0.0.1:8082/v1/messages \
  -H "x-api-key: freecc" -H "anthropic-version: 2023-06-01" -H "Content-Type: application/json" \
  -d '{"model":"claude-sonnet-4-5","max_tokens":1500,"messages":[{"role":"user","content":"Write a token-bucket rate limiter in Python with docstrings."}]}' \
  > "$CLAUDE_JOB_DIR/tmp/smoke.raw"
```

Parse the SSE stream FROM THE FILE with python — NEVER `echo "$var" | jq` (zsh `echo`
interprets `\n`/`\t` escapes inside JSON → literal control bytes → jq "control characters"
errors; a full session's "corruption" verdicts were this artifact, servers innocent):

```python
import json
txt=[]
for line in open("<path>/smoke.raw","rb").read().split(b"\n"):
    if not line.startswith(b"data: "): continue
    try: d=json.loads(line[6:])
    except: continue
    if d.get("type")=="content_block_delta" and d["delta"].get("type")=="text_delta":
        txt.append(d["delta"]["text"])
print("".join(txt)[:400])
```

---

## 5. The config (`infra/litellm/litellm-config.yaml`) — how rotation is expressed

- **Groups** = model_name aliases. FCC's `MODEL=litellm/free-coder` targets group `free-coder`.
  Groups today: `free-coder` (7 deep), `free-chat` (3), `free-util` (3), `free-any` (1 = random router).
- **One deployment per key.** `usage-based-routing-v2` rotates across deployments in a group.
- **Fallbacks** (config): free-coder→[free-chat,free-any], free-chat→[free-coder,free-any],
  free-util→[free-chat]. Group-level rescue when a whole group is exhausted.
- **free-any slug quirk:** `openrouter/openrouter/free` (double prefix). Bare `openrouter/free`
  makes LiteLLM send model="free" → 502. Response `.model` reveals which free model served.
- **Native reliability (rotation-guard arc, plan Task 3):** `retry_policy` +
  `allowed_fails_policy` per exception kind (auth cooldown immediately, rate-limit tolerant).
  Semantics: `AllowedFails: N` → cooldown on (N+1)th failure; counter TTL = `cooldown_time`.
- **HARD RULES:** no key literal (`os.environ/<VAR>` only); FREE models only; model-id drift
  is real — every id was hit live, re-verify before changing.

### Adding a provider/key (config-only leverage)

1. Live-verify the model id BEFORE adding (direct curl to provider; reject nonjson/error).
2. Add `- { model_name: <group>, litellm_params: { model: <provider>/<id>, api_key: os.environ/<VAR> } }`.
3. Add `<VAR>` to the boot env line. Reboot. Prove serving via direct per-deployment gateway call.
4. Wider groups = more rotation depth = fewer fallbacks under load (proven: widening dropped a
   16-wave from 6×429/24-cooldowns/30-fallbacks to ZERO churn).

---

## 6. Rotation-guard (the in-flight upgrade — spec'd, not yet built)

Native LiteLLM cooldown is KIND-BLIND on duration (fixed 60s or Retry-After). The
rotation-guard adds KAME's battle-tested escalation the platform lacks:

- **daily-quota awareness:** marker regex (perday/per day/rpd/insufficient_quota/
  free-models-per-day/…) → long cooldown (3600s floor) vs a burst 429 (short window).
  Same exception TYPE, only body differs — config can never express this; a CustomLogger
  adapter (`infra/litellm/rotation_guard.py`) can.
- **per-kind escalation ladders:** daily 3600→86400, minute 20→300, server 5→90.
- **thaw on success**, anti-dogpile lock, **fail-open** (all-blocked → serve anyway).
- Policy is DATA (`infra/litellm/rotation-policy.yaml`), tunable without code.
- Full plan: `docs/superpowers/plans/2026-07-06-rotation-guard-impl.md` (10 tasks, T1-T8).
- Once wired, FCC gains daily-vs-burst-aware rotation transparently — zero FCC change.

---

## 7. Teardown (the trap that cost a fix-verify cycle)

**NEVER `pkill -f "litellm\|fcc-server"`.** The Bash-tool wraps each command in a zsh
wrapper whose OWN cmdline contains the pattern → first pkill kills the wrapper → later
pkills never run → daemon survives → next boot finds :4000 busy and LiteLLM SILENTLY drifts
to a random port (observed :37629) while clients still hit :4000 = STALE config serves.

Correct teardown, by PID:

```bash
for port in 4000 8082; do
  pid=$(ss -ltnp 2>/dev/null | grep ":$port" | grep -o 'pid=[0-9]*' | cut -d= -f2 | head -1)
  [ -n "$pid" ] && kill -9 "$pid"
done
ss -ltnp | grep -E ':4000|:8082' || echo "ports free"
```

Before ANY smoke test, verify the port-owner PID matches the boot you just made.

---

## 8. Stress / validation recipe (how "it works" was proven)

- 51/51 client success pre-hardening (1 heavy + 10 sequential + 8 burst + 32 double-wave)
  while gateway internally absorbed 6×429, 24 cooldowns, 30 fallbacks.
- 16/16 post-hardening wave, zero internal churn.
- Serve-proof: direct per-deployment gateway call (`model:"sambanova/Meta-Llama-3.3-70B-Instruct"`)
  returns 200 + content + exact `.model` echo = deployment-level proof (not group-alias echo).
- Key leak scan every run: `grep -c '<key-prefix>' <log>` MUST be 0. It always was.
- Wave scoring: curl → file → python parse (never echo pipeline).

---

## 9. Failure decoder (fast triage)

| Symptom | Cause | Action |
|---|---|---|
| 2/6 e2e 401 on STREAMING only | dead deployment leaking through stream path (fallback rescues non-stream only) | strip/fix the dead deployment; historical gemini case |
| jq "control characters" / chars≈9 | zsh echo mangling JSON | parse from file with python |
| fix "fails" after it worked | stale gateway survived pkill self-match | teardown by PID, verify port owner |
| `zsh: ==X== not found` | unquoted `=`-label expansion | quote labels |
| PreToolUse hook "No such file" every call | session CWD drifted into subdir | `cd` back to repo root; use subshells |
| all provider-host greps 0 incl. known-good | log grep invalid at default verbosity | prove via direct per-deployment call, not log grep |
| `answer:null` from perplexity | tokenless mode | retry once, then abstain — don't loop |

---

## 10. Quick start (copy-paste order)

1. Operator supplies keys (this session; or wire chmod-600 gitignored `.env` — still unwritten).
2. Boot gateway §4a → poll ready → confirm PID.
3. Boot FCC §4b → poll `/` returns non-000.
4. Smoke §4c → parse from file.
5. Point real Claude-Code client at `http://127.0.0.1:8082` with `MODEL=litellm/free-coder`.
6. Work. Rotation/cooldown/fallback happen inside :4000 transparently.
7. Teardown by PID §7. Confirm 0 key leaks in logs.
