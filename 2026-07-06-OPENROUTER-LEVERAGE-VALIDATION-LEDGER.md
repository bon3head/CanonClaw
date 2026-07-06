# OpenRouter Leverage — Validation Ledger (2026-07-06, arc resumed session e02514ae)

Grounded-architecture-validation ultra. Research/docs only — NO CODE without operator approval.
Frontier doc: `OPENROUTER-ARC-EXECUTION-FRONTIER.md`. Mission: lock OpenRouter key-leverage
pattern first (operator has most keys there), then generalize to other providers.

## Atom table

| Atom | Claim (falsifiable) | Verdict | Crux | Source |
|------|--------------------|---------|------|--------|
| A1 | Fresh operator key alive; `GET /api/v1/key` returns limit/usage fields | ⬜ | Gates all live work | P3 smoke |
| A2 | No-card key completes against `openrouter/free` | ⬜ | Proves zero-cost inference lane end-to-end | P3 smoke |
| A3 | Free-tier rate limits bind per-ACCOUNT, not per-key | ⬜ | THE crux: decides whether N keys multiply throughput or only keys-across-accounts do | P4 FAQ + P3 key fields |
| A4 | Free catalog enumerable live via `GET /api/v1/models` (`:free` variants) | ⬜ | Feeds deterministic model pinning for free-coder group | P3 smoke |
| A5 | `openrouter-mcp` repo holds harvestable provider/rotation/rate-limit architecture | ⬜ | Reuse beats rebuild; may pre-answer A3 locally | P2 investigator map |
| A6 | FCC `open_router` provider passes `:free` model refs through unchanged (no code needed) | ⬜ | Direct-FCC lane viability | P2 read client.py |
| A7 | litellm-config expresses per-key OpenRouter entries; usage-based routing = native key rotation | ⬜ | Config-only leverage; W5 tag-routing isolation possible | P2 read config |
| A8 | create-agent-tui = build recipe (post-research, operator-gated), not research input | ⬜ | Scope guard | P4 README read |

## Open decisions (front-loaded, §8)

- D1 smoke key: operator key present in session transcript; inject via env at call time, masked output, NEVER written to tracked file. RESOLVED — proceed.
- D2 perplexity: tokenless; one preflight probe before P4; retry-once-then-abstain. PENDING probe.
- D3 caveman-init artifacts (6 new rule files + AGENTS.md append) uncommitted. PARKED — outside arc lane.

## Findings log

### Cluster P2-partial (local recon, Fable reads) — 2026-07-06

- **A6 ✅ (structural):** FCC `providers/open_router/client.py` = thin `AnthropicMessagesTransport`
  subclass; model ref passes through `build_native_messages_request_body` unchanged — `:free`
  suffix is opaque model-string content. NO code needed for free variants. Crux/caveat:
  `_extract_model_ids_from_model_list_payload` (client.py:69) filters advertised models to
  TOOL-capable only — free models without tool support won't surface for Claude Code use.
  Transport = native Anthropic passthrough (`anthropic-version: 2023-06-01` header), unlike
  litellm/groq openai_chat lane.
- **A7 ✅ (structural):** `infra/litellm/litellm-config.yaml` already expresses per-key
  OpenRouter entries: `OPENROUTER_KEY_1..6` env vars, `:free`-pinned models across
  free-coder (4 entries), free-chat (KEY_6), free-util (KEY_5), free-any =
  `openrouter/openrouter/free` (KEY_1; LiteLLM needs double-prefix slug). Leverage = fill env
  vars with live keys; usage-based-routing-v2 rotates across entries natively. Remaining ⬜
  half: whether per-key rotation buys throughput (depends on A3).
- **A5 🔧 (mapped, partial harvest):** openrouter-mcp = SINGLE-key client
  (`OPENROUTER_API_KEY` only, `client/openrouter.py:171` from_env) — NO multi-key/rotation
  logic to harvest. BUT: free-tier limits documented as constants
  (`config/constants.py:182` FREE_DAILY_LIMIT=50/day, `:184` FREE_MINUTE_LIMIT=20/min —
  verify freshness vs FAQ), 429 handler parses Retry-After clamped 3600s
  (`client/openrouter.py:53`), and `free/router.py` FreeModelRouter scores free models
  (context 40% / reputation 40% / features 20%) with per-model cooldown on rate-limit —
  scoring+cooldown pattern IS harvestable for smarter free-pool routing than LiteLLM's
  usage-based default.

### Cluster P3 (live smoke, 2 operator keys) — 2026-07-06

- **A1 ✅:** key1 (`sk-or-v1-b60...6a5`): alive, is_free_tier=true, usage 0, credit limit $1.
  key2 (`sk-or-v1-4ce...43e`): alive, is_free_tier=true, usage 0, credit limit $0.
- **A2 ✅:** BOTH keys completed via `openrouter/free`: key1 → `poolside/laguna-xs.2-20260421:free`
  (content clipped by max_tokens=10, no error), key2 → `nvidia/nemotron-3-nano-30b-a3b:free`
  (content returned). **Crux: $0-credit-cap key still serves free models** — cap gates paid
  spend only. Free lane fully open on no-card keys.
- **A4 ✅:** `GET /api/v1/models` public; 23 models carry `:free` suffix today.
- **A7 ✅ (dynamic half, live rotation+fallback proven with REAL keys):** LiteLLM booted :4000,
  both keys across OPENROUTER_KEY_1..6, dummies for gemini/groq/cerebras. 7/7 test calls
  returned a free completion. Observed: pinned `openai/gpt-oss-120b:free` served (real
  free-coder deployment, key2); most calls FELL THROUGH to free-any random router
  (`gemma-4`, `lfm-2.5`, `poolside laguna`, `cohere north-mini` — all `:free`). 36 fallback
  events in log; 0 raw keys leaked in log.
- **Failure forensics (new atom A9):** dominant free-tier constraint in practice =
  PER-MODEL upstream congestion, not account caps: `qwen/qwen3-coder:free` rejected with
  "High demand — limited to 8 requests per minute" + OpenRouter hint "add your own key
  [BYOK integration] to accumulate your rate limits". Popular pinned free models 429
  under load; the random `openrouter/free` router dodges congestion by selection.
  **Leverage implication: catchall lane (free-any) is the reliability anchor; pinned
  deployments are best-effort quality tiers above it.**

### Cluster P4 (external grounding) — 2026-07-06

- **A3 🔧 (resolved to working confidence):** FAQ: "50 free model API requests per day TOTAL"
  without credits; 1000/day with $10+ LIFETIME credits; 20 req/min ceiling always.
  Official limits page (openrouter.ai/docs/api/reference/limits, via perplexity citation):
  `is_free_tier` = whether the USER has paid — ACCOUNT property. Verdict: daily quota =
  per-ACCOUNT; per-key `limit` field = spend cap only. Multi-key same-account = NO quota
  multiplication. Leverage axes: (1) accounts, not keys; (2) $10 lifetime per account =
  20× daily quota; (3) rotation still smooths 20 RPM bursts + model congestion.
  Perplexity: first call null, retry answered (retry-once law satisfied).
- **A8 ✅:** create-agent-tui = scaffold generator (@openrouter/agent + TS + Zod + tsx,
  interactive checklist, emits runnable TUI agent project). Build recipe — operator-gated,
  deferred out of research arc.
- **awesome-openrouter:** no multi-key/rotation prior art listed; ecosystem = clients/agents
  (aider, cline, nanocode, roo). Nothing changes leverage plan. llms.txt skipped —
  specific targets sufficed.

### Cluster E2E (operator answered Q1-Q3, supplied full key inventory) — 2026-07-06

- Operator answers: Q1 two ACCOUNTS (2 session keys) → 100/day pool today. Q2 $10 unlock
  AFTER e2e+smoke confirmation (this cluster is that gate). Q3 fresh keys supplied:
  mistral×1, sambanova×4, cerebras×2, NIM×2, groq×3, openrouter×5-unique (list contained
  1 duplicate). All free-tier, authorized for direct use.
- **OPERATOR CONFIRMATION (2026-07-06): every unique key = SEPARATE ACCOUNT on its
  platform.** Quota math under A3 (account-scoped limits): OpenRouter = 7 accounts
  (5 new + 2 session) → 350 req/day free today, 20 RPM × 7 stacked; $10 × 7 accounts
  → 7000 req/day ceiling. Groq = 3 quota pools, SambaNova = 4, Cerebras = 2, NIM = 2,
  Mistral = 1 — account fan-out (lever L1) already materialized across ALL providers.
- **Key health: 15/15 ALIVE** (all HTTP 200 / key-endpoint ALIVE, masked probe). Inventory
  jumps 1/7 → 15/15. Keys NEVER written to disk — inline env injection only.
- **Gateway smoke 12/12:** 3 calls × 4 groups all answered. Multi-provider rotation live:
  Groq served (`llama-3.3-70b-versatile`), OpenRouter pinned + random-router served.
  30 fallback events (gemini dummies + congestion). 0 raw keys in logs.
- **FCC e2e PROVEN:** fcc-server :8082 (`MODEL=litellm/free-coder`) → LiteLLM :4000 →
  provider → Anthropic SSE stream back. `E2E OK` returned verbatim 4/6 calls.
- **DEFECT-class finding (config, not code):** 2/6 e2e failures = dead-gemini deployments
  (GEMINI_KEY_1..3 = dummies, referenced 7× across groups) leaking 401 through FCC
  STREAMING path — LiteLLM fallback chain rescued non-streaming gateway calls (12/12) but
  not streamed ones. Fix options (operator-gated): supply gemini keys, strip gemini
  entries from litellm-config, or per-group fallback tuning. Also: one dangling empty
  `os.environ/` ref in litellm-config.yaml — audit.
- Teardown clean: both ports released.

### Cluster GEMINI-FIX (operator-authorized config edit) — 2026-07-06

- Operator: "Remove gemini as well and continue" → stripped 7 gemini deployments from
  `infra/litellm/litellm-config.yaml` (free-chat ×4, free-util ×3) + header comment updated.
  Dangling `os.environ/` flag RESOLVED — comment artifact (line 11 `os.environ/<VAR>`), not defect.
- **False re-test caught (§7 blocker gate):** first post-fix smoke still showed 2/6 401s —
  evidence contradicted fix. Socket forensics: STALE gateway (old gemini config) survived
  teardown holding :4000 — `pkill -f "fcc-server"` matched the teardown command's OWN zsh
  wrapper, killed it, and the litellm pkill never executed; the new gemini-free gateway
  auto-shifted to :37629; FCC pointed at stale :4000. Killed by PID, rebooted clean.
- **VERDICT: streaming e2e 6/6 OK vs gemini-free gateway on verified pid.** Gemini removal
  = complete fix. E2E gate fully green.
- Rule adopted: teardown by PID (from `ss -ltnp`), never `pkill -f` with patterns that appear
  in the teardown command itself; verify port owner PID before smoke.

### Cluster CAVECREW-HARDENING (rotation integration arc, 90% freeze) — 2026-07-06

- 3 investigator maps (KAME 6/7 USEFUL, free-llm-gateway harvest-list, FCC resilience
  surface) + arbiter verdict: keep FCC→LiteLLM layers, harvest patterns not codebases.
- Stress: 51/51 client OK (incl. 32-parallel double wave); gateway ate 6×429/24
  cooldowns/30 fallbacks internally. Weakness = group depth, not machinery.
- Hardening shipped: litellm-config widened — sambanova Llama-3.3-70B (free-coder+chat),
  mistral-small-latest (free-chat), NIM nemotron-3-super (free-util); all 3 ids
  live-verified via direct curl; sambanova Llama-3.1-8B REJECTED (nonjson). 14
  deployments registered; 16/16 re-stress wave.
- Harness trap: zsh echo corrupts JSON escapes — FCC exonerated 474/474 byte-parse.
- OPEN DEBT: new deployments SERVE-proof inconclusive (log grep invalid at default
  verbosity). See `ROTATION-HARDENING-EXECUTION-FRONTIER.md` §4 + traces T13.

### Cluster SERVE-PROOF (frontier §4 executed, debt closed) — 2026-07-06

- **OPEN DEBT CLOSED.** Direct per-deployment calls through gateway (fresh boot, PID-verified,
  no port drift): `sambanova/Meta-Llama-3.3-70B-Instruct` HTTP 200 `SERVE OK`;
  `mistral/mistral-small-latest` HTTP 200 `SERVE OK`;
  `nvidia_nim/nvidia/nemotron-3-super-120b-a12b` HTTP 200 (reasoning-model preamble under
  max_tokens=10 — genuine generation). `.model` echoed exact deployment string per call —
  deployment-level proof, NOT group-alias echo (traces T13 caveat satisfied).
- **Final FCC wave: 16/16 OK** (16-parallel, streaming, `Upstream provider` scan + <20-char
  guard). Gateway log this run: 0×429, 0 fallbacks, 0 cooldowns — widened groups served the
  wave without internal churn (pre-hardening equivalent run needed 6×429/24 cooldowns/30
  fallbacks). 0 raw keys in log (7-prefix scan incl. new providers).
- Teardown by PID (`ss -ltnp` → `kill -9`), ports 4000/8082 verified free.
- Arc VERDICT: rotation-hardening 100% complete. 14 deployments registered, all 3 new
  providers proven serving, e2e green, $10 gate condition CONFIRMED MET.

## Session-state notes

- Preservation mission CANCELLED by operator 2026-07-06 (frontier doc exists untracked; docs
  snapshot never written; that is intentional, not loss).
- LiteLLM machinery live-verified prior session; upstream keys 1/7 alive; fresh OpenRouter key
  changes rotation math.
