# Option A Live Gate — RATIFIED (2026-07-10)

**Gate:** boot LiteLLM `:4000` from canonical `.env`, drive Anthropic `/v1/messages` `model=free-coder`,
expect 200 + real content + `rotation-guard action=` log line.
**Verdict: PASS** — chain proven end-to-end: `.env` (21 keys) → litellm 1.89.2 (22 deployments,
`callbacks: rotation_guard.guard_instance`) → native `/v1/messages` → rotation guard → free providers.

## Evidence (all fresh this session, Fable)

| Check | Result |
|---|---|
| Baseline parity | 21 `.env` vars ↔ 21 `os.environ/` config refs — IDENTICAL SETS; 22 deployments `{free-coder:10, free-util:7, free-chat:4, free-any:1}` |
| Keys loaded | `/proc/<gpid>/environ` — **21/21** key vars present post-fix |
| `/v1/messages` | HTTP 200, content `add = lambda a, b: a + b` (37c), `stop_reason=end_turn`, usage 51/15 |
| Serving deployment | `x-litellm-model-id` → `free-coder groq/llama-3.3-70b-versatile` |
| Guard live | 8-parallel burst: 8/8 200; guard fired 6× (`kind=minute` ×3 on 2 deployments, `kind=server` ×3 with strike escalation) + 2 more during Claude-CLI cascade |
| Fallback live | Groq 429 (TPM 12k < 67k req) → Cerebras 404 → hermes:free 404 (no tool-use) → **SambaNova 200** — router + guard cooperated under real failure |
| Teardown | by PID from `ss -ltnp`; port released |
| Key rescan | repo-wide sweep CLEAN (excl. gitignored `.env`/`docs/.tmp`) |

## DEFECT found + fixed at source: `.env` bracket contamination

`build_env.py` (job-scratch builder) did not strip the `<...>` wrapper from `.env-old`'s
`MASTER KEY: <comma,separated,keys>` format. Result: first value of each provider group had a
leading `<`, last had a trailing `>` (11 of 21 values). Unquoted `<`/`>` = zsh redirect =
`.env:6: parse error` = `source` aborted = **gateway booted with ZERO keys** on first attempt.

- Fix: stripped brackets in place (values validated `[A-Za-z0-9_-]+`, chmod 600 held, never printed);
  builder patched (`k.strip().strip("<>")`).
- Honest correction: the 2026-07-08 primer's ".env built (21 keys)" was **written-but-never-boot-verified**.
  This gate is what caught it. "Untracked ≠ done" applies to env files too: built ≠ sourced.

## Anomaly (bounded, unresolved)

First keyless boot returned ONE 200 with real content via 2 fallback hops (guard blocked
groq deployment `kind=server` first). Second identical request correctly 401'd
(Cerebras "Wrong API Key", OpenRouter "Missing Authentication header" — fallbacks exhausted).
Provider fingerprint erased by litellm's Anthropic adapter (regenerated UUID message id).
No path implicates guard/config; post-fix runs are fully key-attributed. Not chased further.

## Claude Code CLI leg (OPTIONAL per gate; wiring proven, client hang OPEN)

`ANTHROPIC_BASE_URL=http://127.0.0.1:4000 ANTHROPIC_AUTH_TOKEN=sk-noauth claude --model free-coder -p ...`
- Request **reached the gateway** (`POST /v1/messages?beta=true`) and gateway returned **200 OK**
  through the full rotation cascade (18s, SambaNova served).
- Client hung both attempts (timeout 90s/150s; one-retry rule honored). Suspects: claude CLI
  streaming expectations vs bridged non-Anthropic backends, 18s+ cascade latency, claude's ~67k-token
  system prompt vs free-tier TPM. **Routed to SOLO arc** (model-selection/lite-claude front-end is its scope).

## Security actions this session

- 4 real 73-char OpenRouter keys found cleartext in untracked
  `docs/agent-docs/ANTIGRAV_SESSION-ASH Audit Gaps — Independent Research.md` (session-paste artifact,
  lines 1450-1451 ×2). **Redacted in place (8 occurrences)**; 0 of 4 match live `.env` keys (old keys).
  Repo-wide sweep clean after.
- `docs/.tmp/.env-old` now safe to delete (canonical `.env` boot-proven). Operator chore.
- Standing: rotate the one transcript-leaked NIM key (2026-07-08 redaction bug).

## Open items routed forward

1. **Hardening (next, red-first):** FP-4 `protect-facts.sh:77`, F2 `_load_policy` ladder leaf validation, F3 lock comment.
2. **SOLO arc:** claude-CLI hang diagnosis + `solo-<model>` pools; NIM ×5 natural pool.
3. **Config fix candidate:** `cerebras/llama-3.3-70b` 404 "Model does not exist" — verify current Cerebras slug before touching.
4. hermes-3-405b:free rejects tool-use requests — fine (router skips), note for free-chat composition.
