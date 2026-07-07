# OPUS HANDOFF — Rotation-Guard Arc (2026-07-07)

**Audience:** the Opus session inheriting Tasks 6-10 of the rotation-guard SDD arc. This doc is self-contained: state, evidence, exact remaining work, traps, and law. Read this + the plan file before touching anything.

---

## 1. State snapshot (verified fresh 2026-07-07)

| Item | State |
|---|---|
| Branch | `feature/tier5-agent-integration` (origin read-only — **NEVER push**) |
| Arc commits | `8110af4` Task 3 native policies → `2e3eaf4` Task 4 skeleton+T7 → `04a4a90` Task 4 review fix (loader validation) → `fc427b3` Task 5 T1/T6 → `fabb7e5` freeze docs → `8eae0c8` fail-open fix (master-review R5) |
| Rotation suite | **11 pass / 0 fail** (`bun test tests/tier5/rotation/`, 39.74s) — baseline T0, T7×3, T1, T6, fail-open, mock unit tests |
| Baseline repo suite | 201/201 at fc427b3 (known pre-existing flake: `check-api-keys.test.ts` timeout, unrelated) |
| Facts | **5/7 promoted** (`rotation-guard-preimpl-audit`, `-mock-upstream`, `-harness-baseline`, `-native-policies`, `-policy-and-adapter`). Staged, **DO NOT promote yet**: `rotation-guard-behavior-contract` (gate = T1-T8 ALL green → promote after Task 7), `rotation-guard-production-wired` (gate = Task 8 committed wire) |
| Master review | R0-R6 complete this session. Task-5 review gate CLOSED: Spec ✅, 1 Important (fail-open) fixed at `8eae0c8`, Minors below. Self-exam verdict: SOUND macro / IN-BETWEEN one micro. CHECK-3 disconnect: SOUND. |

**Files (the entire surface — self-contained, `code-review-graph detect-changes` risk 0.00):**
- `infra/litellm/rotation_guard.py` — guard v1: `_load_policy` (shape-validated, malformed→NO-OP), `_deployment_id`, failure hook (inline daily/minute classification, flat `strikes=1`, flat `floor_s`/`base_s` durations), filter hook (drops blocked; **fail-open when all blocked** honoring policy `fail_open`), crash containment on every hook. Module-level `guard_instance`.
- `infra/litellm/rotation-policy.yaml` — DOMAIN data: 12 daily markers, ladders daily{3600,86400} minute{20,300} server{5,90}, `fail_open: true`.
- `infra/litellm/litellm-config.yaml` — production: 15 deployments in 4 free groups + `retry_policy` + `allowed_fails_policy` + fallbacks. **NO `callbacks:` line yet — that IS Task 8.**
- `tests/tier5/rotation/proxy-harness.ts` — `startProxy({mockUrl, withGuard?, policyPath?})`, TEST_POLICY fast ladders (daily 5/5, minute 1/2, server 0.5/1), `chat()`, `readLog()`, spawn env `{PYTHONPATH:"", LITELLM_LOG:"INFO", ROTATION_POLICY_PATH}`.
- `tests/tier5/rotation/mock-upstream.ts` — scripted fault server, per-model phase queues, `hits()`, `/__script`, `/__reset`.
- `tests/tier5/rotation/rotation-guard.e2e.test.ts` — T0 baseline, T7×3 containment, T1 daily freeze, T6 unclassified-429, fail-open. Helpers: `thawAll()` (5.5s expiry + success-sticky + 200 asserts), `waitForLog()` (poll 200ms — **the F4 law: never fixed-sleep for ordering, always gate on log line**).

---

## 2. Live e2e evidence (2026-07-07, operator sandboxed free-tier keys)

Single guard-wired boot (temp config = production + `callbacks: rotation_guard.guard_instance`, production policy via `ROTATION_POLICY_PATH`), port 4000:

- Boot READY in ~6s; no port drift; policy loaded clean (no `policy load FAILED`, no traceback).
- **Wave 24/24 HTTP 200** (6 free-coder, 4 free-chat, 3 free-util, 1 free-any, 10-req burst) — **zero user-facing failures** while the log absorbed **86× 429** and **48× 401**.
- **8× live guard blocks**: `rotation-guard action=block kind=minute deployment=<sha> strikes=1 until=<ts>` on real deployments under natural free-tier 429s.
- **2× successful native fallbacks** free-coder→free-chat (`fallback_event_handlers.py:142`).
- Dead keys (OPENROUTER_KEY_5/6, MISTRAL_KEY_1 = dummy) fail-fast rotated around via `AuthenticationErrorAllowedFails: 0` — free-chat still served 200 via SambaNova.
- **FCC end-to-end**: `fcc-server` :8082 → gateway :4000 → free pools; `/v1/messages` high-impact query returned **3306 chars** of generated code (SSE parsed).
- Teardown by PID, ports verified free.

**Interpretation:** guard + native policies coexist and both fire live. MVP claim below rests on this + the mock suite.

---

## 3. MVP declaration (what is LOCKED vs NOT)

**IN the MVP (proven):** LiteLLM gateway with native retry/allowed_fails/fallback policies; rotation-guard v1 (daily/minute classification, per-deployment block, filter, fail-open, crash containment) — mock-proven 11/11 + live-proven under real free-tier fault load; FCC orchestrator path end-to-end.

**NOT in the MVP (Opus lane, Tasks 6-8):** Retry-After header honoring; strike escalation; thaw-on-success; server-kind classification; committed production wire. Until Task 8, production config runs native-policies-only unless booted with the temp-config method (§5).

---

## 4. Remaining work — Tasks 6-10 (SDD loop, red-first ALWAYS)

**Plan of record:** `docs/superpowers/plans/2026-07-06-rotation-guard-impl.md` (complete code per task).
**Transcription source for guard behavior:** `.superpowers/sdd/task-4-brief.md` **Step 4** — the full audited RotationGuard class. Tasks 6-7 = porting specific pieces of it, forced by red tests. Do NOT restructure the shipped file; ADD to it.

### Task 6 — T2/T3: Retry-After honoring + minute escalation
Red tests force: `_retry_after_seconds` 3-tier chain (`.headers` → `.response.headers` → `.litellm_response_headers` — mirrors `exception_mapping_utils.py:173-189`; RateLimitError sets `.response.headers`, never top-level) with retry-after override on minute strike 1; minute escalation `base_s * 2^(strikes-1)` capped at `ceiling_s`.
**MANDATORY with escalation:** per-deployment state becomes read-modify-write (`strikes += 1`) → introduce the state dict + `asyncio.Lock` from the Step 4 reference (current `_blocked_until: Dict[str, float]` single-assignment is race-benign; increments are NOT).
Also migrate the flat `strikes=1` log to real counts; daily duration becomes `min(max(floor_s, 20.0 * 2**(strikes-1)), cap_s)` (audit F3: test policy cap_s=5 bounds the hardcoded 20.0 base — keep the test daily window at exactly 5s).

### Task 7 — T4/T5/T8: thaw-on-success + server kind + remaining contract rows
`async_log_success_event` → reset state + `action=thaw` log (T4); non-daily/non-429 exceptions → `kind=server`, server ladder (T5); T8 row per spec. After ALL of T1-T8 green: `bun run facts:promote rotation-guard-behavior-contract` (paste output).

### Task 8 — Production wire
Add `callbacks: rotation_guard.guard_instance` inside `litellm_settings:` of `infra/litellm/litellm-config.yaml` (red test first: boot production config shape with guard, assert guard log presence — harness pattern exists). Then `bun run facts:promote rotation-guard-production-wired`.
Note: e2e this session already rehearsed exactly this wiring via temp copy — it works with the production policy file (daily floor 3600 loads clean).

### Task 9 — Operator e2e gate
Largely REHEARSED this session (§2). Re-run wave + FCC against the COMMITTED production wire with operator keys (request inline — **never disk/prompt-files**). Evidence bar: pasted wave table + guard/fallback log lines + FCC SSE extract.

### Task 10 — Close-out
`superpowers:verification-before-completion`: fresh `bun test tests/tier5/rotation/` full-line output, all 7 facts `@implemented` via scripts, key-material scan (`grep -rlE "sk-or-v1-|csk-|gsk_|nvapi-"` over touched files → must be empty), report to operator → S2 $10 OpenRouter gate decision.

---

## 5. Reusable e2e method (proven)

```
D="$CLAUDE_JOB_DIR/tmp/rg-e2e"; cp infra/litellm/litellm-config.yaml "$D/config.yaml"; cp infra/litellm/rotation_guard.py "$D/"
sed -i 's/^litellm_settings:/litellm_settings:\n  callbacks: rotation_guard.guard_instance/' "$D/config.yaml"
# boot: PYTHONPATH= <KEY_VARS inline> ROTATION_POLICY_PATH="$PWD/infra/litellm/rotation-policy.yaml" LITELLM_LOG=INFO \
#   .venv/bin/litellm --config "$D/config.yaml" --port 4000 > log 2>&1 &
# readiness: poll /v1/models grep free-coder 30×2s; PID via ss -ltnp; drift-check "Uvicorn running on"
# FCC: (cd docs/claw-research/free-claude-code && PYTHONPATH= MODEL=litellm/free-coder LITELLM_BASE_URL=http://127.0.0.1:4000/v1 LITELLM_API_KEY=sk-noauth MESSAGING_PLATFORM=none FCC_OPEN_BROWSER=false VOICE_NOTE_ENABLED=false uv run fcc-server) &
# smoke: curl :8082/v1/messages (x-api-key: freecc) → file → parse SSE with python file-read (NEVER echo|jq)
```
Env-var mapping convention: `OPENROUTER_KEY_1..6, GROQ_KEY_1..2, CEREBRAS_KEY_1, SAMBANOVA_KEY_1..2, MISTRAL_KEY_1, NIM_KEY_1`; unprovided → literal `dummy` (auth-fail rotation is itself evidence).

---

## 6. Review Minors backlog (from master review R1 — triage into Tasks 6-8, none block MVP)

1. `strikes=1` flat in log line → real count (lands with Task 6).
2. Daily duration flat `floor_s` → escalation formula (Task 6).
3. Unlocked `_blocked_until` dict → replaced by locked state dict (Task 6, MANDATORY).
4. `thawAll` fixed 5.5s sleep — expiry-based, legit; leave.
5. `mock-upstream.ts` handler lacks try/catch (malformed scripted body could 500 the mock itself).
6. mock `/v1/models` only lists already-scripted models (harmless today).
7. Temp-dir leaks: `mkdtemp` dirs never `rmSync`'d in harness + `writeTestPolicy`.
8. `_load_policy` ladders check uses `in` (a string like `"dailyminuteserver"` would pass shape check then TypeError downstream — contained by hook excepts, but tighten with isinstance dict checks).
9. `**_kwargs` filter signature — verified compatible with router.py:7684 named-arg call; keep (absorbs future params).

## 7. Grounded-arch verdicts to carry (do not re-derive)

- Router empty-filter behavior: router.py:10983 `len==0` → `async_raise_no_deployment_exception` → fallbacks attempted. Native cooldown has its own all-cooldown bypass (10925-10933) — fail-open is litellm-idiomatic.
- Hook call site router.py:7659-7708: named args, exceptions RE-RAISED → hook bodies must stay exception-contained (never remove the try/except).
- F4: hooks ride the decoupled GLOBAL_LOGGING_WORKER queue (utils.py:1195-1197) → state mutation NOT ordering-guaranteed vs next request → **waitForLog gates, never fixed sleeps**.
- F1: `verbose_proxy_logger` sits at WARNING by default → `LITELLM_LOG=INFO` in every spawn env or every log-grep silently fails.
- CHECK-3 (blind field check): guard-atop-router via official hook = field best practice; known caveat = dual cooldown state (native + guard) can only over-block, never wrong-serve — accepted, documented.
- Clean Architecture holds: DOMAIN `rotation-policy.yaml` (pure data) / APPLICATION guard logic (CustomLogger interface only) / INFRASTRUCTURE harness + config.

## 8. Environment traps (each cost a real session once)

`PYTHONPATH=` prefix on every python/litellm command · teardown by PID from `ss -ltnp`, NEVER `pkill -f` (self-match kills wrapper, daemon survives, port drifts silently) · `printf`-not-`echo` for JSON (zsh echo mangles escapes → fake "corruption") · bare `cd` persists across Bash calls → always `(cd sub && cmd)` subshell · boot takes 15-30s, poll don't sleep · commitlint header ≤120 chars · lint-staged/biome may reformat on commit (cosmetic, accept) · TDD Guard judge rejects code exceeding what red tests justify — ship minimal, land behavior red-first per task, refresh `bun run tdd-guard:report <testfile>` at each red/green step · graphify/crg session hooks demand `graphify query` orientation before raw file reads — comply or scope reads to specific known lines · `.facts` ONLY via `bun run facts:stage/promote/demote`.

## 9. Invariants (non-negotiable)

No `git push` without fresh per-instance authorization · no `git add -A` (explicit file lists) · TDD Guard stays `guardEnabled: true` · keys inline-env only, never on disk / in prompts / in tracked files · FREE models only in free pools (no paid ids, no latest-aliases) · KAME + claw-research reference-only (FCC lives there — run it, don't edit it) · no fact ever removed.

---

## 10. Grounding verification (2026-07-07, Opus independent pass)

Every load-bearing architectural claim in this handoff was re-grounded against **pinned `.venv` source (primary truth)** and **live LiteLLM docs (direct fetch)**. Verdicts with citations:

| Claim | Verdict | Evidence |
|---|---|---|
| Filter-hook call site, exceptions re-raised → containment mandatory | ✅ GROUNDED | `router.py:7659-7708` (`async_callback_filter_deployments`, `raise e` on hook exception) |
| Empty filtered list → no-deployment exception → fallbacks attempted | ✅ GROUNDED | `router.py:10983` `len==0` → `async_raise_no_deployment_exception`; native all-cooldown bypass precedent `10925-10933` |
| Retry-After 3-tier header chain (Task 6 / F2) | ✅ GROUNDED (source) / ⚠️ doc-thin | `exception_mapping_utils.py:173-189` `_get_response_headers`: `.headers` → `error_response.headers` → `.litellm_response_headers` — EXACT. Public routing doc does NOT headline Retry-After parsing. |
| Hooks ride decoupled logging queue (F4 → waitForLog law) | ✅ GROUNDED | `utils.py:1195-1197` `GLOBAL_LOGGING_WORKER.ensure_initialized_and_enqueue` |
| `async_filter_deployments` = official CustomLogger hook | ✅ GROUNDED (source) / ⚠️ doc-thin | `custom_logger.py:254-262` (base method, exact 5-arg signature); called at `router.py:7684`. **The public `docs.litellm.ai/docs/proxy/call_hooks` page lists only pre/post/moderation hooks — NOT this one.** |
| Native cooldown / allowed_fails / fallbacks semantics | ✅ GROUNDED | `docs.litellm.ai/docs/routing` (live): 429 → immediate per-deployment cooldown for `cooldown_time`; `allowed_fails` = fails/min before cooldown; cross-group `fallbacks`. Matches `litellm-config.yaml` §Native block. |
| fail-open when all blocked is litellm-idiomatic | ✅ GROUNDED | mirrors router's own all-cooldown bypass (`router.py:10925-10933`); confirmed correct by fail-open test at `8eae0c8` |

**⚠️ Load-bearing caveat for Opus (the one real finding):** two behaviors this arc depends on — `async_filter_deployments` and Retry-After header reading — are **grounded in pinned source but thin/absent on the public LiteLLM docs**. Consequence: these are NOT contract-stable across LiteLLM versions. Actions: (1) keep the guard pinned to the installed litellm version (currently in `.venv`); (2) the T7 crash-containment tests are the safety net if a version bump changes the hook signature — do not delete them; (3) when implementing Task 6's Retry-After chain, copy the exact 3-tier order from `_get_response_headers` and add a test that a `Retry-After` header overrides the ladder, so a silent upstream change is caught red.

**CHECK-3 corroboration (web):** independent gateway-architecture research (Portkey / Kong / LiteLLM circuit-breaker patterns) confirms the guard-atop-router-via-official-hook approach is field-standard; the only structural risk is dual cooldown state (native + guard) which can over-block but never wrong-serve — a conscious, documented trade-off, not a defect.

Method: grounded-architecture-validation loop — sequential-thinking query shaping → local DNA recon (`.venv` line verification + `graphify query` + `code-review-graph detect-changes` risk 0.00) → direct-link web fetch of primary docs. graphify's Python coverage of `rotation_guard.py` is thin (graph is TS-centric) → that node abstained, source-read substituted (recorded, not silently upgraded).
