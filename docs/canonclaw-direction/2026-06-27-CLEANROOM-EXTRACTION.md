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

## §4 — What they LACK (our moat) — fill at synthesis
_(pending subagent's "things done badly" + the gap-vs-pillars analysis)_

## §5 — Unified port plan — fill at synthesis
_(PORT-AS-IS / PORT-IMPROVED / OURS-ALREADY / REJECT consolidated; sequence)_

## §6 — Open questions / vibe-coded correctness risks to verify
- key_encryptor: resident decrypted dict + raw `get_keys` = custody gap (we fix via JIT+zeroize).
- Confirm whether `router.py` does TRUE round-robin or penalty-priority (subagent).
- Confirm SSE mid-stream: do they re-rotate after first chunk (A4↔D3 tension) or fail clean? (subagent → main.py).
