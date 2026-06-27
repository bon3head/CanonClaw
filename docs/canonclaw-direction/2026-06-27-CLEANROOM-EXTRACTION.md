# Clean-Room Extraction — subagent-ready context package (free-llm-gateway PRIMARY + KAME rotation)

**Date:** 2026-06-27 · **Mode:** clean-room (read freely; encode PSEUDOCODE; reimplement fresh in TS/Bun
tuned to our pillars — NO copied code). **Purpose:** an independent Opus agent reads THIS doc and is
equipped to build the optimal CanonClaw inference gateway from the extracted DNA. Companion atoms live in
`2026-06-27-IDEA-B-VALIDATION-LEDGER.md`; donor pointers in its "Machine-wide DNA" + this §0.

## §0 — Provenance, framing, caveats
- **DONOR A (PRIMARY) — `free-llm-gateway`** at `docs/claw-research/free-llm-gateway/` (github MrFadiAi/free-llm-gateway).
  A Python, **vibe-coded** (Claude-authored, messy commit history) OpenAI-compatible gateway for 24+ free
  providers / 260+ models. It is ~80% of "Idea B" already shipped. **Correctness must be VERIFIED per
  algorithm — do not assume.** repomix single-file pack: `$CLAUDE_JOB_DIR/tmp/flg-repomix.md` (56 files,
  191,530 tokens). Repo map in §1.
- **DONOR B (rotation engine, focused) — `KAME`** at `docs/claw-research/kame-api-engine/kame_engine.py`
  (v1.0.3, 1714 ln; canonical copy — the live A0 plugin is older v1.0.2). KAME is **an Agent Zero plugin
  whose job is improving round-robin key rotation** — fold its selection/classification/health logic into
  the gateway's router. Deeper prior extraction: `2026-06-26-KAME-ROTATION-EXTRACTION.md`.
- **Licence:** user states all code is free to use for clean-room. We reimplement; we do not vendor.
- **What we already have in TS (do NOT re-port):** `inference/{inferencePort,liteLLMAdapter,quotaTracker,
  freeOnlyGuard}.ts`, `vault/zeroizable-string.ts`, `audit/merkle-chain.ts`, KAME 7-class classify (ported concept).

## §1 — free-llm-gateway repo map (core = ~25 top-level modules; `.claude/worktrees/…` is a duplicate refactor-in-progress, ignore)
| Module | LOC | Role | Maps to |
|---|---|---|---|
| `main.py` | 2206 | FastAPI app; `/v1/chat/completions`; SSE streaming + mid-stream error handling; request lifecycle | A3/D3, lifecycle |
| `config.py` | 656 | settings, provider/model config load | config |
| `router.py` | 472 | penalty-decay routing, fallback chain, round-robin | B2/B4 |
| `format_translator.py` | 523 | request/response format normalization | E3 |
| `request_db.py` | 419 | SQLite request log + analytics | B5/B8 |
| `health.py` | 376 | key health validation (test all keys) | B4/B8 |
| `rate_tracker.py` | 362 | per-(provider,model,key) RPM/RPD/TPM/TPD rolling windows + cooldown + pre-flight | B4/B7 ✅read |
| `oauth_manager.py` | 321 | provider OAuth | auth |
| `providers.py` | 319 | provider registry / call dispatch | providers |
| `sync_providers.py` | 300 | auto-discover free models (awesome-free-llm-apis) | E (discovery) |
| `tool_call_translator.py` | 296 | OpenAI↔Gemini functionDeclarations | E3 |
| `quota_tracker.py` | 291 | quota tracking | B7 |
| `smart_router.py` | 222 | model aliases/tiers/families/capability routing | B2 ✅read |
| `smart_default.py` | ~210 | default-model picking | routing |
| `key_encryptor.py` | 180 | AES-256-GCM key-at-rest store | B3/B6 ✅read |
| `sticky_sessions.py` | ~200 | 30-min provider affinity | E5 |
| `gateway_auth.py` | ~250 | fgk- gateway keys, roles, timing-safe compare | B6/B5 |
| `request_queue.py` | ~210 | batch fan-out | batching |
| `token_estimator.py` / `token_compressor.py` | ~250 | pre-flight token estimate / compression | E4 |
| `cache.py` / `custom_combos.py` / `tracking.py` / `key_manager.py` / `rate_limiter.py` / `benchmark.py` / `auto_update.py` / `provider_guides.py` / `smart_default.py` | — | supporting | misc |
| `models.yaml` | 57866 B | model registry (260+) | discovery |
| `templates/` `static/` | — | 18-tab dashboard | UI (extract Keys/RateTracking/Logs/Fallbacks) |

## §2 — Feature inventory (✅=encoded below by main agent; ⏳=clean-room subagent in flight)
| Feature | their file | verdict | pillar layered |
|---|---|---|---|
| AES-256-GCM key-at-rest store | key_encryptor.py | 🔧 PORT-IMPROVED | + ZeroizingString + never-in-agent-ctx + OS-keychain master |
| Smart model resolution (alias/tier/family/capability) | smart_router.py | ✅ PORT-AS-IS | free-only filter |
| Per-key RPM/RPD/TPM/TPD tracker + pre-flight | rate_tracker.py | ✅ PORT-AS-IS (over our quotaTracker) | observability port |
| Penalty-decay routing + fallback | router.py | ⏳ | fold KAME selection |
| SSE passthrough + mid-stream error handling | main.py | ⏳ | retry-pre-first-chunk (A4↔D3) |
| Gateway keys (fgk-) + roles + timing-safe | gateway_auth.py | ⏳ | governance/immutability bind |
| SQLite request log + analytics | request_db.py | ⏳ | replace w/ MerkleChain tamper-evidence |
| Health validation | health.py | ⏳ | |
| Tool-call OpenAI↔Gemini translation | tool_call_translator.py | ⏳ | |
| Sticky sessions | sticky_sessions.py | ⏳ | |
| Token pre-flight estimate | token_estimator.py | ⏳ | |
| Model auto-discovery | sync_providers.py | ⏳ | |
| KAME round-robin selection + carousel | kame_engine.py | ⏳ | the rotation brain |

## §3 — Pseudocode blocks

### AES-256-GCM key-at-rest store — `key_encryptor.py:26-179`
- **What:** encrypt API keys at rest in `data/encrypted_keys.json`; AES-256-GCM (authenticated); per-key unique nonce.
- **PSEUDOCODE:**
  1. `KeyEncryptor(master_secret)`: `key = SHA256(master_secret)` (32 bytes) → `AESGCM(key)`.
  2. `encrypt(pt)`: `nonce = urandom(12)`; `ct = AESGCM.encrypt(nonce, pt, aad=None)`; return `base64(nonce ‖ ct)`.
  3. `decrypt(b64)`: split first 12 bytes = nonce, rest = ct; `AESGCM.decrypt(nonce, ct)`.
  4. `EncryptedKeyStore`: holds `{provider → [{key, validated, added_at}]}`; `_load` decrypts all into RAM on init; `_save` re-encrypts each on write; `list_keys` masks as `****<last4>`; `get_keys(provider)` returns RAW plaintext list.
- **Correctness:** HIGH for the AEAD primitive (standard AESGCM, 96-bit nonce). **Weaknesses:** master key = SHA256(secret) (no KDF/salt → no work factor, but acceptable for a high-entropy master); **all keys decrypted into a long-lived in-RAM dict** (no zeroization) — and `get_keys` hands out RAW plaintext to callers. nonce via urandom (fine; GCM nonce-reuse risk only if RNG fails).
- **Port verdict:** 🔧 PORT-IMPROVED → keep AES-256-GCM-at-rest, but (a) decrypt JUST-IN-TIME per call, not a resident dict; (b) wrap plaintext in `vault/ZeroizingString` + dispose after the upstream call; (c) never expose `get_keys` to anything in agent reach; (d) consider OS-keychain/DPAPI for the master secret instead of env. **Pillars 2+4.**

### Smart model resolution — `smart_router.py:115-221`
- **What:** resolve a requested model name → an available canonical model via alias → prefix/family → tier-equivalent → fallback.
- **PSEUDOCODE (`resolve(name)`):**
  1. exact match in `available` → return.
  2. `MODEL_ALIASES[name.lower().strip()]` (e.g. "gpt-4"→"gpt-oss-120b", "claude"→"nemotron-super-120b") → if resolved in `available`, return (record alias_used).
  3. prefix/family match: for each `MODEL_FAMILIES[family]`, if `name` startswith family or vice-versa, return first family model in `available`; else any available model whose name is a prefix of (or prefixed by) `name`.
  4. tier-equivalent: scan `MODEL_TIERS` (frontier/fast/code/reasoning/vision/chat/embedding); if name matches a tier member substring, return first available member of that tier; else first available `frontier` model; else first available at all.
  5. `find_model_with_capability(cap, prefer)`: return first model whose `capabilities.<cap>` is true (supports_tools/vision/streaming).
- **Correctness:** HIGH (pure lookups). Note: alias targets are hardcoded to specific OSS models — for us, the alias MAP is config, and the targets must pass `freeOnlyGuard`.
- **Port verdict:** ✅ PORT-AS-IS (data-driven; move ALIASES/TIERS/FAMILIES into config). **Pillar 6** (free-only filter on every resolution result).

### Per-key rate tracker (RPM/RPD/TPM/TPD) — `rate_tracker.py:16-362`
- **What:** rolling-window request+token counters per `(provider, model, key-suffix)`; cooldown set; pre-flight token-limit check; provider free-tier limit table.
- **DATA:** `RateBucket{requests, tokens, timestamps[], token_timestamps[(t,tok)], lock}`; `RateLimits{rpm,rpd,tpm,tpd}` (0=unlimited); maps `_buckets`, `_limits`, `_cooldowns{key→expiry_epoch}`; key id = `f"{provider}:{model}:{key[-8:]}"` (suffix only — privacy).
- **PSEUDOCODE:**
  1. `record_request(p,m,k,tokens)`: append `now` to timestamps; if tokens>0 append `(now,tokens)`.
  2. `prune(window)`: drop timestamps ≤ now-window; recompute requests/tokens.
  3. `is_limited`: prune(DAY); check rpm over 60s, rpd over 86400s, tpm/tpd token sums over those windows; return `(bool, reason)`.
  4. `would_exceed_token_limit(est)`: pre-flight — if `tpm_used+est > tpm` or `tpd_used+est > tpd` → True (skip this key BEFORE sending).
  5. `set_cooldown(dur=30s default)`: `_cooldowns[k] = now+dur`; `is_on_cooldown`: true if now<expiry else delete+false.
  6. `cleanup_expired(max_age=2d)`: drop idle buckets.
  - `PROVIDER_FREE_LIMITS` table (values to reuse): groq rpm30/rpd14400/tpm6000; cerebras rpm30; github rpm15; openrouter rpm20; google_gemini rpm15/rpd1500/tpm1e6 (flash-lite rpm30); cohere rpm20; mistral/nvidia/together/fireworks/sambanova/siliconflow rpm10; deepseek rpm30.
- **Correctness:** HIGH (clean rolling-window math; per-bucket lock). Minor: `get_all_usage` reconstructs a "dummy full_key" from suffix (cosmetic). O(n) scans per check — fine at this scale.
- **Port verdict:** ✅ PORT-AS-IS, layered OVER our `quotaTracker` (which already does daily+minute atomic). Add TPM/TPD + the pre-flight `would_exceed` + the provider-limits table. **Pillar 5** (expose usage via control-plane), **Pillar 1** (usage is provenance).

## §4 — What BOTH donors LACK (our moat — concretely evidenced)
Neither FLG nor KAME has any of these; each maps to a CanonClaw pillar:
1. **Server-side key custody** — both pass RAW key strings into the upstream call (FLG: `Bearer {provider.api_key}` in httpx headers; KAME: `api_key=key` into `acompletion`). FLG keeps a **resident decrypted dict** + a raw `get_keys()`. Neither zeroizes; neither keeps keys out of agent reach. → **Pillar 2** (`vault/ZeroizingString` JIT-decrypt, never-in-agent-context).
2. **Tamper-evidence** — FLG's audit is a plain **mutable SQLite** table (`DELETE/UPDATE` undetectable). → **Pillar 3** (`audit/MerkleChain` SHA256(prev‖row)).
3. **Fact Sheet / hallucination control** — neither has spec↔code↔test provenance or an un-fakeable gate. → **Pillar 1** (wholly ours).
4. **Governance the agent can't override** — neither isolates a semi-trusted (prompt-injectable) agent from the key vault / config / egress. → **Pillar 4** (categorical-superiority: key-exfil, egress, token-forgery, prompt-injection).
5. **Agent-orchestratable control plane** — FLG has a human HTML dashboard; neither exposes a scoped, **secret-free, agent-drivable** control API. → **Pillar 5**.
6. **Determinism/correctness** — unlocked module-level global mutable state (both); FLG tumbling-window TOCTOU; unstable `hash()` session/tool IDs (PYTHONHASHSEED). → we use class instances + explicit locks + sliding windows + stable BLAKE2/SHA-256 IDs.

### §4.1 — Novel pillars surfaced by the 2026-06-27 iterative research (perplexity↔sequentialthinking, web+scholar)
> Method: Q1 broad scan → Q2 provider-response trust → Q3 quota-economy + control-plane confused-deputy → synthesis (arbiter rule: perplexity + gentleman-book → sequentialthinking before this write). These extend the moat from 6→9. Each is absent from BOTH donors AND from the surveyed LLM-gateway security literature — i.e. forward-looking IP, not just a donor gap. Citations are anchors to ground the thesis, not copied designs.

7. **Untrusted-provider RESPONSE containment — a TWO-WAY trust boundary.** Every surveyed secure gateway (Emergence "agents are untrusted execution environments / all model access brokered"; *Enterprise Secure AI Execution Engine*, IEEE 11510713; *SAGA*, arXiv 2504.21034; *Countermind*) treats the trust boundary as one-directional: the **agent/user** is untrusted, the **provider** is trusted. In a FREE-TIER rotation across 25+ anonymous, unaccountable, swappable providers, that assumption inverts — **the provider is a rotating adversary** and its response is untrusted input that must be contained BEFORE it reaches the autonomous coding agent. **Moat (project-specific):** because we already fan out across many providers, **cross-provider consensus + canary/fingerprint model-substitution detection is nearly free** — rotation (our cost) becomes a security ASSET a single-provider enterprise gateway structurally cannot replicate. Sub-mechanisms: (a) response-as-data scrub (completion is never instructions — kills response-side prompt injection); (b) deterministic canary probes interleaved to fingerprint the live model → detect **silent model-swap / quiet quality downgrade**; (c) sampled cross-provider consensus on a fraction of calls; (d) SSE stream as exfil/covert channel → per-chunk schema + entropy/length anomaly gate (composes with our existing **pre-first-chunk-only re-rotate** `safe_stream` rule, §6); (e) provenance tag `{provider, model_claimed, attestation_state, trust_level}` carried into the Fact Sheet + MerkleChain. Composes with → **Pillars 1 (Fact Sheet), 3 (audit), 4 (governance)**; sits as an inbound containment adapter on `InferencePort`. Cite: arXiv 2510.27140 (mobile agents under adversarial prompts from untrusted third-party channels), 2410.21218 (LLM supply chain), 2504.21034 (SAGA), Countermind.

8. **Bounded delegation / confused-deputy containment for the agent-driven control plane.** Resolves the standing TENSION between **Pillar 4** ("agent can't override governance" — *static* immutability) and **Pillar 5** ("agent CAN orchestrate the control plane"). When the agent is permitted to drive the control plane (change routing policy, enable/disable keys, adjust budgets), it becomes a **confused/compromised deputy** wielding delegated authority. Neither donor exposes an agent-drivable control plane at all, so neither hardens one. Mechanisms: macaroon-style **caveated capability tokens** (narrow scope + context caveats), **JIT least-authority** short-TTL grants, **signed action attestation → MerkleChain** (non-repudiation), **watchdog + automatic revocation** on anomalous control actions, **dual-control / HITL** for privileged ops, **decision-plane / enforcement-plane split** (a compromised agent that proposes a change cannot enact it), and the **control plane rate-limiting itself**. Composes with → **Pillars 3, 4, 5** (it is the *dynamic* layer between 4 and 5). Cite: Hardy "The Confused Deputy" (1988), Macaroons (Birgisson et al.), OAuth 2.1 fine-grained scopes, SAGA (2504.21034).

9. **Quota-as-ledgered-economy.** The scarce resource is not dollars but a **depleting/replenishing pool of free-tier quota** (RPM/RPD/TPM/TPD across dozens of keys). Structurally distinct from enterprise dollar-budget FinOps: **resource-centric not cost-centric; immediate deny/throttle enforcement not post-hoc billing optimization; cross-provider unified accounting not a single billing account.** FLG/KAME track rate limits operationally but treat quota as a transient counter, never as a first-class economic ledger. **CanonClaw move:** the SAME tamper-evident **MerkleChain that audits facts becomes the append-only quota ledger**; **WFQ/DRR fair-queueing** across competing internal agent callers; **horizon / burn-down planning against per-provider daily-reset boundaries**; admission control + graceful degradation as the pool nears exhaustion. Composes with → **Pillars 3 (audit ledger reused), 5 (control plane), 6 (deterministic accounting)**. Cite: arXiv 2503.17691 (market economy for planet-scale compute provisioning), 2309.07363 (quota mechanisms: finite-sample optimality), WFQ/DRR fair-scheduling.

## §5 — Unified port plan (consolidated)
- **PORT-AS-IS** (algorithm → TS, free-only filter applied): smart-router resolution (alias/tier/family), `rate_tracker` sliding-window + pre-flight `would_exceed_token_limit`, `token_estimator` (~4 chars/tok), `response cache` (default **OFF** for agents; `X-Cache-Bypass`), `custom_combos` (= our `free-coder|free-chat|free-util|free-any` group aliases), `request_queue` (bounded + `[5,15,30,60]s` backoff; fix leak + shared client).
- **PORT-IMPROVED** (concept, our hardening): KAME `_classify_error`/`_extract_retry_delay`/per-kind backoff/`_get_best_key`/`_thaw_server_cooled_keys`/carousel → TS `KeySelector`+`classifyError` (single source of truth) wrapping keys in `ZeroizingString` + audit per iteration; FLG `PenaltyTracker` (provider-level decay); `safe_stream` (mid-stream guard + `got_any_chunk`); `gateway_auth` (fgk- + hmac.compare_digest + Fernet-at-rest, **separate enc key**, async write, rotation API); `request_db` (+`hash`+`session_id` columns → Merkle chain); `health` (cheap single-token probe not `/models`, lock `disabled_keys`); `format_translator`/`tool_call_translator` (stable IDs, fix merge); `sticky_sessions` (SHA-256 id); `token_compressor` (null-content guard, rename strat-4 "context_windowing").
- **OURS-ALREADY** (don't re-port): `quota_tracker` (our `quotaTracker.ts` = sliding atomic, theirs is tumbling/TOCTOU — but steal their free-tier limit CONSTANTS), `key_encryptor` (our `vault` — but keep the AES/Fernet-at-rest pattern for persisted stores).
- **REJECT**: `oauth_manager` (we use static keys; their Claude-Pro/Cursor OAuth endpoints are speculative), HTML dashboard (we use Bubbletea TUI — keep its API surface as control-plane layout reference).

## §6 — Open questions / vibe-coded correctness risks to verify
- key_encryptor: resident decrypted dict + raw `get_keys` = custody gap (we fix via JIT+zeroize).
- Confirm whether `router.py` does TRUE round-robin or penalty-priority (subagent).
- Confirm SSE mid-stream: **RESOLVED** — FLG `safe_stream` passes chunks through and on exception emits a terminal
  `data: {"error":...}` + `data: [DONE]`; KAME's `got_any_chunk` guard re-raises (does NOT re-stream) once a chunk
  emitted. ⇒ our rule: **re-rotate ONLY pre-first-chunk; after first chunk, fail clean** (A4 low-latency passthrough
  preserved; D3 retry confined to connect time). B2 own-transport confirmed (FLG uses no LiteLLM).

---

## §3-cont — Full per-feature PSEUDOCODE (clean-room extraction subagent `aaee37206b4d93902`, 2026-06-27)
> Reimplementation reference for an independent Opus agent. Cite-as: `free-llm-gateway/<file>:L…`. Vibe-coded →
> each block carries a correctness-confidence. Constants are reproduced with values.

### Request lifecycle — `main.py:L274-443` (PORT-IMPROVED, conf MED)
```
1 verify auth: hmac.compare_digest(master) OR sha256-hash lookup for fgk- gateway key
2 pydantic validate (roles∈{system,user,assistant,tool}; assistant needs content|tool_calls; tool needs tool_call_id)
3 detect_format → translate_to_openai if claude/gemini/vertex   (detection in format_translator)
4 if len(messages)>=6 and RTK_COMPRESSION!=false: compress_messages (4-strategy)
5 smart_router.resolve(model)  (alias→family→tier→fallback)
6 if tools requested and !model.supports_tools: find_model_with_capability("supports_tools") else 400
7 cache check (non-stream): key=sha256(json({model,messages,temperature},sort_keys))[:32]
8 sticky: extract conversation_id → preferred (provider,model)
9 result,provider,pmodel = router.route_request(model, body, client)   # AllRateLimited→queue/429
10 update sticky + per-key rate tracker + usage + quota_tracker.record + request_db.log
11 non-stream: cache response
12 stream→StreamingResponse(safe_stream(...)) headers{Cache-Control:no-cache,X-Accel-Buffering:no,X-Provider,X-Routed-Via}
   non-stream→JSONResponse(result, headers{X-Provider,X-Cache,X-Routed-Via})
```
`safe_stream` (L219-246): `for chunk in stream: yield chunk` / `except: yield data:{"error":{type:"stream_error"}}; yield data:[DONE]`.
`_handle_rate_limited` (L446-477): stream→429; else enqueue→(id,wait); BLOCKING wait≤120s else 202+poll_url.
⚠ FLG defects here: `_sync_keys_to_config()` + `global config` reassignment unlocked (races); raw key reaches httpx headers.

### Provider PenaltyTracker (decay) — `router.py:L36-100` (PORT-IMPROVED, conf MED)
```
PENALTY_PER_429=3  MAX_PENALTY=10  DECAY_INTERVAL_S=120  DECAY_AMOUNT=1
record_hit:  penalty=min(penalty+3,10); last_hit=now
record_success: penalty=max(penalty-1,0); if 0 del
get_penalty: steps=floor((now-last_hit)/120); penalty=max(penalty-steps,0); last_hit=now; return penalty
```
### Provider selection + retry — `router.py:L164-434` (PORT-IMPROVED)
```
_select_provider: estimated=estimate_request_tokens(payload)
  candidates = fallbacks where: enabled & provider.api_key & !rate_limiter.is_limited & health.is_available
    & !per_key.is_limited & !per_key.would_exceed_token_limit(estimated) & !per_key.is_on_cooldown
  if >1: sort by penalty_tracker.get_penalty; round-robin: idx=rr_index[model]%n; rotate list; rr_index[model]+=1
route_request: MAX_RETRIES=10 providers; per-provider RETRY_MAX_ATTEMPTS=2; BACKOFF_BASE=1.0
  for (provider,model) in candidates[:10]:
    for attempt in 0..2:
      send; on success→penalty.record_success; return
      on timeout(status0)→break to next provider
      on 429→ if retry_after & attempt<max: sleep(retry_after);continue; else rotate_key; penalty.record_hit; per_key.set_cooldown(30s); break
      on 5xx→ if attempt<max: sleep(1.0*2^attempt); continue
      on 401/403→ rotate_key; fall through
  if all errors were 429→ raise AllRateLimitedError else RuntimeError
```
⚠ `_rr_index` unlocked; classification duplicated here vs health vs KAME (consolidate to one classifyError).

### KAME `_classify_error` — `kame_engine.py:L812-859` (PORT-IMPROVED, conf HIGH — best in either codebase)
```
timeout (asyncio.Timeout|"timeout") → (3,"timeout")
5xx STATUS WINS over body text: status∈{500,502,503,504,529} or msg has "service unavailable"/"bad gateway"/... → (5,"server",status)
429 or rate-limit indicator:
  parsed=_extract_retry_delay(exc)
  if daily/account markers in msg {"perday","per day","/day","rpd","daily","insufficient_quota",...}:
     kind = "insufficient_quota" if "insufficient" in msg else "daily"; delay=max(parsed, DAILY_COOLDOWN=3600); → (delay,kind)
  else → (parsed,"per_minute")
else → (20,"other")
```
### KAME `_extract_retry_delay` — `kame_engine.py:L739-809` (conf HIGH)
```
priority: exc.retry_after(float) → exc.retry_delay(Google RetryInfo .seconds/.nanos) → headers["retry-after"]
  → regex on msg: r'(?:retry[_\s-]*(?:after|delay|in)|try\s+again\s+in)[:\s"\']*([0-9][0-9hms\.\s]*)'
  parse compound "6m 11.52s"/"2h 30m"/"90s"; accept 0<v<=86400; default 20
```
### KAME `_mark_key_health` (per-kind adaptive backoff) — `kame_engine.py:L614-696` (conf HIGH)
```
success: last_used=now; sick_until=0; request_log.append(now){double-count→even dispersion}; consecutive_rl=consecutive_server=0
fail(kind,delay):
  daily|insufficient_quota: consecutive_rl++; applied=max(delay, min(20*2^(rl-1), 3600))
  per_minute: consecutive_rl++; if rl>=2: applied=max(delay, min(20*2^(rl-2), RL_CAP=300))   # trust hint on 1st strike
  server: consecutive_server++; applied=max(delay, min(5*2^(sv-1), SERVER_CAP=90))            # 5→10→20→40→80→90
  sick_until=now+applied; last_sick_at=now
```
### KAME `_get_best_key` (RPM-aware LRU + anti-dogpile/herd) — `kame_engine.py:L1040-1093` (conf HIGH)
```
LOCK: prune request_log<now-60 for all keys
 healthy=[k where sick_until<now]; if none: return min(all,key=sick_until),"EXHAUSTED_RETRY"
 if "Compress" ctx and len(healthy)>1: fresh=[k where last_sick_at==0 or now-last_sick_at>5]; if fresh: healthy=fresh
 best=min(healthy,key=(len(request_log), last_used))           # fewest-in-60s, LRU tiebreak
 best.last_used=now            # ANTI-DOGPILE (mark used before unlock)
 best.request_log.append(now)  # ANTI-THUNDERING-HERD (looks busier to concurrent selectors)
 return best,"SUCCESS"
```
### KAME `_thaw_server_cooled_keys` — `kame_engine.py:L699-736` (conf HIGH)
```
# on success after a full-pool sleep: only SHORTEN server-cooled keys, never daily/quota/auth, never extend
for i,(k,kd) in keys: if k!=success_key and kd.consecutive_server>0 and kd.sick_until>now:
   target=now+3.0+(i%5)*0.4; if target<kd.sick_until: kd.sick_until=target
```
### KAME eternal carousel — `kame_engine.py:L1289-1541` (conf HIGH)
```
loop: key,status=_get_best_key
  EXHAUSTED_RETRY: eta=min(sick_until-now); sleep(min(eta+0.5,60)+jitter) in 1s slices honoring intervention; continue (NEVER call with sick key)
  try acompletion(api_key=key, stream); if stream: for chunk: got_any_chunk=True; (empty→mark 3s "other"; continue)
      mark success; if slept: _thaw_server_cooled_keys; return
  except A0-passthrough: raise; except (got_any_chunk): raise   # don't re-stream
  except terminal(400/404/422/content_policy): raise
  except auth(401|invalid-key text): mark(3600,"auth"); continue   # quarantine, next key
  except other: delay,kind=_classify_error; mark(delay,kind); sleep(0.05); continue
```
### gateway_auth — `gateway_auth.py:L72-265` (PORT-IMPROVED, conf MED)
```
generate: "fgk-"+secrets.token_urlsafe(32)
validate(raw): if !startswith("fgk-"):None; h=sha256(raw); for stored: if hmac.compare_digest(h,stored): ok
  if !enabled:None; touch last_used/count; return key{permissions:{allowed_models[],allowed_providers[],max_rpm,max_tpm,is_admin}}
store: data/gateway_keys.json, Fernet(master) at rest    ⚠ sync-write every validate; enc key == auth key (fix: separate)
```
### request_db (audit substrate) — `request_db.py:L25-415` (PORT-IMPROVED → MerkleChain, conf MED)
```
schema requests(id,timestamp,model,provider,provider_model,success,error,latency_ms,prompt/completion/total_tokens,attempt)
  PRAGMA journal_mode=WAL; index(timestamp,provider,model,success)
queries: summary | by_model | by_provider | timeline(strftime hour|day) | errors(CASE-WHEN text categorize)
OUR CHANGE: + hash=sha256(prev_hash‖row) + session_id + request_id; move error-categorize to app layer
```
### Supporting (concise): 
- `health.py:L1-377` 2-threshold (2 fail→down, 3 auth-fail→auto-disable key); 180s cycle alternating provider/key; cooldown 300s. FIX: probe cheap completion not `/models` (a daily-dead key still 200s on /models); lock disabled_keys.
- `request_queue.py:L1-221` bounded(100), workers retry `[5,15,30,60]s`, blocking(≤120s)|202-poll. FIX: shared client, expire pending, audit on completion.
- `format_translator.py:L1-523` OpenAI canonical ↔ claude/gemini/vertex (role+finish_reason maps). FIX: claude-detect add `&& messages present`.
- `tool_call_translator.py:L1-297` OpenAI tools ↔ Gemini functionDeclarations (type map STRING/NUMBER/.../OBJECT/ARRAY). FIX: stable IDs (not hash(name)), per-group merge.
- `sticky_sessions.py:L1-216` conv_id→(provider,model) TTL 1800s, cleanup 300s. FIX: SHA-256 id (their hash() is PYTHONHASHSEED-unstable).
- `token_compressor.py:L1-197` 4 strat (merge_system, dedup_consecutive, whitespace, context_window keep_recent=20). FIX: null-content guard; strat4 is truncation not summary.
- `token_estimator.py:L1-71` chars//4 + len(msgs)*4 + tools//4 + 10. PORT-AS-IS.
- `cache.py:L1-121` OrderedDict LRU, TTL 1800s, max 1000, key=sha256({model,messages,temperature})[:32]. PORT-AS-IS (default OFF for agents).
- `custom_combos.py:L1-199` named fallback chains (weight desc) → ModelConfig. = our free-* group aliases.
- `quota_tracker.py:L1-291` tumbling RPM/RPD/TPM/TPD — ⚠ TOCTOU + boundary 2× burst. OURS-ALREADY (steal free-tier constants only).
- `oauth_manager.py` PKCE — REJECT (static keys; speculative endpoints).

## §7 — COMBINED TARGET ARCHITECTURE (the build target — two complementary layers + our pillars)
**Insight (arbiter-validated vs gentleman-book "separation of concerns/hexagonal"):** FLG = PROVIDER layer, KAME = KEY layer. Compose both behind our `InferencePort`:
```
inbound /v1/chat/completions
 → fgk/master auth (hmac) → validate → format-detect/translate → (compress if>=6) → smart-resolve+capability-route
 → cache(off-default) → sticky-lookup
 → PROVIDERROUTER  [FLG]: 7-gate filter + penalty-decay sort + round-robin + pre-flight token gate + queue-on-all-429
   → for chosen provider, KEYSELECTOR [KAME]: RPM-aware LRU + anti-dogpile/herd + eternal carousel
     → vault.decrypt → ZeroizingString(key) → upstream (rent LiteLLM transport OR direct httpx)
     → on error: classifyError() [ONE KAME-based fn for router+health+selector] → adaptive cooldown + thaw
     → SSE safe_stream passthrough (re-rotate only pre-first-chunk; got_any_chunk→fail clean)
 → record → MerkleChain audit + SQLite analytics → response (+X-Routed-Via/X-Provider/X-Fallback headers)
```
Layered pillars: vault custody (2), MerkleChain audit (3), Fact-Sheet checkpoints per step (1), agent-can't-override governance + egress (4), scoped agent control-plane API (5), free-only guard at resolve (6).

## §8 — Top-8 EXTRACT / Top-5 AVOID
**Extract:** (1) KAME classify+extract_retry+per-kind backoff; (2) KAME _get_best_key carousel+anti-dogpile/herd; (3) KAME _thaw_server_cooled_keys; (4) FLG PenaltyTracker decay (provider-level); (5) FLG safe_stream mid-stream guard; (6) gateway_auth fgk+hmac+Fernet-at-rest; (7) rate_tracker sliding-window + pre-flight would_exceed; (8) request_db schema+WAL+5 analytics (→Merkle).
**Avoid:** (1) raw keys flowing through app/headers; (2) module-level global mutable state w/o locks; (3) tumbling-window TOCTOU quota; (4) plain mutable SQLite audit (no tamper-evidence); (5) tripled/divergent error classification.

## §9 — KAME (key layer) vs FLG router (provider layer) divergence
| Dim | FLG router | KAME |
|---|---|---|
| Granularity | per provider+model (keys aggregated) | per KEY within provider:model identity |
| Selection | penalty-sort → round-robin | RPM-aware LRU (fewest-in-60s, LRU tiebreak) |
| Cooldown | flat 30s after any 429 | per-kind adaptive (min→300, daily→3600 floor, server 5→90, auth 3600) |
| Pool exhaustion | raise AllRateLimited→queue | eternal ETA-driven sleep (never raises) |
| Fast recovery | none (cooldowns expire individually) | _thaw server-cooled to now+3s+stagger on first post-outage success |
| Daily vs minute | not distinguished | strictly separated (markers + ignore misleading retryDelay) |
| Anti-dogpile/herd | round-robin only | mark used + append-at-selection |
**Combine:** FLG provider-penalty + pre-flight + queue at the routing layer; KAME key-carousel + classify + adaptive backoff + thaw at the key layer; ONE classifyError shared.
