# KAME Key-Rotation Engine — canonical code extraction (for a clean-room port)

**Date:** 2026-06-26 · **Source:** `docs/claw-research/kame-api-engine/kame_engine.py` (1714 lines;
the copy at `~/projects/kame-api-engine/` is byte-identical modulo CRLF/LF — no version ambiguity).
**Purpose:** the precise, file:line-cited reference for porting KAME's rotation IP out of Agent Zero.
Companions: `2026-06-26-INFERENCE-RUNTIME-DECISION.md`, `2026-06-26-KAME-PORT-ARCHITECTURE-OPTIONS.md`.

> **One-sentence architecture.** KAME is a single-file, **in-memory** (no DB/file) key-rotation
> engine that **monkey-patches Agent Zero's `LiteLLMChatWrapper.unified_call`**, keeps per-
> `provider:model` key-health dicts under a `threading.Lock`, **selects the least-loaded healthy key
> (RPM-aware + LRU, NOT round-robin)**, **injects it as a per-call `api_key=` argument to
> `litellm.acompletion()`**, and on failure **classifies the error into one of {timeout, server,
> per_minute, daily, insufficient_quota, auth, other}** to assign a class-specific cooldown (with
> adaptive exponential backoff), then rotates on an eternal carousel.

---

## 1. Key pool model

**Global registry** (`kame_engine.py:163-165`):
```python
_KAME_KEY_HEALTH = {}  # { "provider:model": { "keys": {key: {sick_until, last_used, request_log, last_sick_at, consecutive_rl, consecutive_server}} } }
_KAME_LOCK = threading.Lock()
```
Keys are grouped by an **identity** `provider:model` (`:1235-1237`) — "Identity-Aware Health": a 429
on `gemini:gemini-2.5-flash` does not affect `gemini:gemini-2.5-pro`.

**Per-key state record** — `_get_identity_state` (`:584-611`): `sick_until`, `last_used`,
`request_log` (timestamps in a 60s window), `last_sick_at`, `consecutive_rl`, `consecutive_server`.
(README lists 5 fields; code has 6 — it omits `consecutive_server` at `:604`.)

**Selection — RPM-aware predictive, NOT round-robin** — `_get_best_key` (`:1040-1093`):
- healthy iff `sick_until < now`;
- among healthy, pick `min` by 2-tuple `(len(request_log), last_used)` → fewest recent requests in
  the trailing 60s = most remaining RPM headroom; tie-break LRU for even spread;
- at pick time immediately write `last_used = now` (anti-dogpile) and append `now` to `request_log`
  (anti-thundering-herd) so concurrent threads diverge;
- if **no** healthy keys → return soonest-to-recover key with status `"EXHAUSTED_RETRY"` (caller
  sleeps, never calls the API with it).

**Pool source** — `_get_all_api_keys` (`:1157-1178`): keys are a **comma-separated list in ONE env
var**, tried as `API_KEY_{PROVIDER}` → `{PROVIDER}_API_KEY` → `{PROVIDER}_API_TOKEN`, then
`split(",")`. (Operator UX: paste comma-separated keys into A0 settings.)

---

## 2. Cooldown tracker

**Storage: in-memory only** — module-global `_KAME_KEY_HEALTH` under `_KAME_LOCK`. **No SQLite, no
file, no Redis**; lost on restart (`hooks.py:13-17`).

**The cooldown record** (per key): `sick_until` (epoch the key becomes usable again — the ONLY field
gating availability), `last_used` (LRU + anti-dogpile), `request_log` (60s sliding RPM gauge),
`last_sick_at` (drives the compression-fresh filter), `consecutive_rl` / `consecutive_server`
(separate adaptive-backoff counters; reset on success). No persisted `reason`/`fail_count` (the
failure "kind" is transient, used only to compute the cooldown).

**Writing a cooldown** — `_mark_key_health` (`:614-696`): on success → `sick_until=0`, both counters
reset; on failure → `sick_until = now + applied`, where `applied` = class base delay possibly
escalated by per-kind backoff (§3). Returns the actual applied delay (for honest logging).

**"Is this key available now?"** — a single `sick_until < now` comparison, used in selection
(`:1062`), `_next_recovery_seconds` (`:487-500`, ETA sleep), and snapshots (logging only). **Expiry
is lazy** — recomputed every selection; there is no background thread.

---

## 3. Failure-classification state machine (the IP)

**Cooldown constants:** `_KAME_DAILY_COOLDOWN_S=3600` (`:197`), `_KAME_HARD_DELAY_CAP_S=86400`
(`:201`), `_KAME_SERVER_BACKOFF_CAP_S=90` (`:212`), `_KAME_RL_BACKOFF_CAP_S=300` (`:218`).

**The classifier** — `_classify_error` (`:812-859`) returns `(delay, kind, status_code)`. **Order is
the state machine** (timeout → 5xx → 429/RL → other):

| Class | Trigger | Base delay | Escalation (`_mark_key_health`) | Cap |
|---|---|---|---|---|
| `timeout` | `asyncio.TimeoutError`/`CancelledError` or "timeout" in msg | **3s** | none | — |
| `server` | status 500/502/503/504/529 or 5xx text. **Status code wins over body** | **5s** | `5·2^(n-1)` | 90s |
| `daily` | 429/RL-indicator **and** a strict daily marker (not "insufficient") | `max(parsed, 3600)` | `20·2^(n-1)` | 3600s |
| `insufficient_quota` | daily-like but msg has "insufficient" (OpenAI out-of-credit) | `max(parsed, 3600)` | `20·2^(n-1)` | 3600s |
| `per_minute` | 429/RL-indicator, no daily marker | **provider-parsed retry-delay** (20s fallback) | from 2nd strike `20·2^(n-2)` | 300s |
| `auth` | real 401 **or** invalid-key text (Gemini packs `API_KEY_INVALID` in a 400) | **3600s** (long bench, not permanent disable) | none | — |
| `other` | anything non-terminal | **20s** | none | — |

**Critical v1.0.2 fix:** 5xx is checked **before** rate-limit text because Google packs
`resource_exhausted`/quota text into transient 503 bodies; the old order benched a healthy key for
an hour. "A real daily quota is a 429, never a 5xx, so the status code wins" (`:835-848`).

**Daily disambiguation** — `_is_daily_or_account_limit` (`:540-548`): overrides Google's misleading
`retryDelay:1s` on a daily-exhausted 429 (else KAME would re-probe a dead key once/sec for hours).

**Auth path** — `_is_auth_error` (`:1117-1130`): true on 401 OR invalid-key text; benches for the
full 1h, **rotates** (does not permanently disable). **Terminal vs transient** —
`_is_terminal_error` (`:1133-1154`): abort set = `{400, 404, 422, content_policy}` (rotating won't
help), with invalid-key 400s carved into the auth/rotate path first; rate-limit + auth always
"rotate, don't abort."

**Retry-delay parser** — `_extract_retry_delay` (`:739-809`): `exc.retry_after` → structured
`exc.retry_delay` (Google RetryInfo) → HTTP `Retry-After` header → regex on message; range `0 < v ≤
86400`; compound durations ("6m 11.52s" Groq-style) summed by `_parse_duration_to_seconds`
(`:551-579`).

---

## 4. LiteLLM integration

**Mechanism: monkey-patch A0's wrapper + per-call `api_key=` injection.** It does **NOT** use
LiteLLM's Router, does **NOT** mutate global `litellm.api_key`, does **NOT** touch `os.environ`, and
**bypasses LiteLLM's static `config.yaml` entirely.**

**The patch** — `apply_kame_patch` (`:1631-1662`): stashes `LiteLLMChatWrapper.unified_call` as
`_kame_original_unified_call`, replaces it with `_kame_unified_call`; also patches A0 compression
(`Topic.summarize_messages`, `Bulk.summarize`) and rate-limiters.

**Key injection at call time** (`:1383-1388`) — the load-bearing lines:
```python
current_call_kwargs = {**call_kwargs, "api_key": key, "stream": stream}
_completion = await acompletion(model=self.model_name, messages=msgs_conv, **current_call_kwargs)
```
Per-call, thread-isolated (no shared global key state) — *"passes `api_key` directly to LiteLLM (no
`os.environ` injection); thread-safe key isolation"* (CHANGELOG). When no multi-key list exists, it
falls through to `_kame_original_unified_call` (native single-key A0).

---

## 5. Mid-stream / retry behavior

**The eternal carousel** (`:1289-1541`): `while True:` → `_get_best_key` → if `EXHAUSTED_RETRY`,
interruptible ETA sleep + `continue`; else call. Retry = `continue` to re-select a *different* key
(the failed key's `sick_until` was just set). There is **no in-place per-key retry — failures always
rotate.**

**Critical mid-stream rule** (`:1390-1456`, `:1510-1541`): **KAME cannot recover mid-stream.** If a
stream fails **after** emitting any content (`got_any_chunk == True`) it **re-raises** rather than
rotating (rotating would regenerate + duplicate already-shown content) — mirroring vanilla A0 so the
turn restarts cleanly with intact history. **Only failures before the first chunk** (where 429/503
storms occur) are rotated. Empty-stream guard cools 3s + rotates.

**Exhausted-pool ETA sleep** (`:1302-1372`): when all keys are sick, sleep until soonest recovery
(capped 60s) + jitter, in ≤1s interruptible slices; never calls `acompletion` with a sick key.

---

## 6. Concurrency / freshness

- **Locking:** `threading.Lock` (not `asyncio.Lock` — deliberate, "Rate Limiter Deadlock Fix")
  guards every health-map read/write; `_patch_rate_limiters` (`:1592-1626`) rewrites A0's
  `RateLimiter` to a threading lock.
- **Anti-dogpile / thundering-herd:** optimistic — chosen key's `last_used`+pending timestamp set
  inside the lock so concurrent callers see it as busier and diverge; divergence is statistical.
- **Fast pool recovery** — `_thaw_server_cooled_keys` (`:699-736`): after an outage ends, pull all
  *other* 5xx-cooled keys forward to `now+3s` (staggered) so the pool snaps back at once instead of
  trickling over 90s. **Only ever shortens** a cooldown, only touches `server`-cooled keys, **never**
  clears daily/per-minute/quota/auth cooldowns.
- **Compression-fresh filter** (`:1069-1077`): for compression calls, de-prioritize keys that
  recovered in the last 5s iff a fully-rested key remains.

---

## 7. Auth / secret handling

- **Loading:** env via `helpers.dotenv.get_dotenv_value`, comma-split (§1).
- **Masking** — `_key_short_id`/`_key_display` (`:371-394`): default `key_log_style="fingerprint"`
  → 6-char SHA-256 (`k3f9a1`), never leaks the secret; `prefix8`/`full` for debug only.
- **In-memory exposure:** the raw secret **is the dict key** and is passed verbatim as `api_key=`;
  no at-rest encryption — masking is log-only.

---

## Portability notes (what to port vs replace)

**Agent-Zero-coupled (replace/stub):** the `unified_call` signature + `self.a0_model_conf`/
`self.model_name` access; `helpers.*` (dotenv, print_style, errors, rate_limiter, history); the
`models` module (`_parse_chunk`, `ChatGenerationResult`, `LiteLLMChatWrapper`); langchain message
types; A0 intervention plumbing; the entire monkey-patch/`hooks.py`/`extensions/**` install
machinery; the compression guard; the rate-limiter deadlock fix.

**Standalone reusable engine (PORT THIS — stdlib-only math on the health dict + an exception):**
state store + record shape (`:163-165`,`:591-605`); `_get_best_key`/`_get_identity_state`/
`_next_recovery_seconds`; `_mark_key_health` + `_thaw_server_cooled_keys`; the classifier set
(`_classify_error`,`_is_daily_or_account_limit`,`_is_auth_error`,`_is_terminal_error`,
`_extract_retry_delay`,`_parse_duration_to_seconds`); the constants + indicator tuples; the masking
helpers.

**Minimal TS/Bun surface (≈6 pure units + 1 driver):**
1. **State:** `Map<identity, Map<apiKey, KeyState>>`, `KeyState = { sickUntil; lastUsed;
   requestLog:number[]; lastSickAt; consecutiveRl; consecutiveServer }`. (JS single-thread event
   loop replaces the lock — keep mutations synchronous between awaits.)
2. **`selectKey(identity, keys)`** — port `_get_best_key`.
3. **`markHealth(identity, key, success, delay, kind)`** — port `_mark_key_health` incl. the 3
   escalation formulas + caps.
4. **`classifyError(err)`** — port `_classify_error` + helpers; the ONLY provider-specific part
   (adapt `err.status_code`/`retry_after`/`retry_delay`/`headers` to your client's error shape).
5. **`thawServerCooledKeys(identity, excludeKey)`** — optional fast recovery; safe to omit in v1.
6. **Carousel driver** (~40 lines): `while(true){ {key,status}=selectKey(); if EXHAUSTED sleep+continue;
   try{ resp=await llmCall({...opts, apiKey:key}); markHealth(true); return resp } catch(e){ if
   terminal throw; {delay,kind}=classifyError(e); markHealth(false,delay,kind); continue } }`.

**Single integration point:** step 6's `llmCall({apiKey})` — inject the selected key as a per-call
arg (mirroring `:1384`), never global/static config. Streaming `got_any_chunk` re-raise only matters
if you surface partial output mid-stream; a buffered/non-streaming tool can drop it (much simpler).

*Source: background extraction subagent reading the full `kame_engine.py` + `hooks.py` + extensions
+ README/CHANGELOG; all file:line citations are against `docs/claw-research/kame-api-engine/`.*
