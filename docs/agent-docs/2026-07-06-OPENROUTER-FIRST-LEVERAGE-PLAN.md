# OpenRouter-First Key-Leverage Plan (2026-07-06)

Product of grounded-architecture-validation arc. Evidence ledger:
`2026-07-06-OPENROUTER-LEVERAGE-VALIDATION-LEDGER.md` (atoms A1-A9, all cited).
**RESEARCH OUTPUT — no code shipped. Build steps below are operator-gated.**

## Core finding

**The leverage unit is the ACCOUNT, not the key.** OpenRouter free-tier daily quota
(50 req/day, or 1000 req/day once an account has $10 lifetime credits; 20 req/min always)
binds per account. A key's `limit` field is only a spend cap — and a $0-cap no-card key
still serves free models (proven live). Collecting keys within one account multiplies
nothing; collecting accounts multiplies everything.

## Three stacked levers

| Lever | Mechanism | Multiplier | Cost |
|---|---|---|---|
| L1 account fan-out | each account = independent 50/day pool | +50/day per account | free |
| L1+ credit unlock | $10 lifetime purchase per account | 20× that account (→1000/day) | $10 one-time |
| L2 congestion routing | pinned `:free` quality tier + `openrouter/free` catchall | reliability: 7/7 live calls answered despite pinned-model 429s | config only |
| L3 RPM smoothing | LiteLLM usage-based rotation across account-keys | stacks 20 RPM per account | config only |

Empirical caveat (A9): popular pinned free models (`qwen3-coder:free`) hit PER-MODEL
upstream congestion ("limited to 8 req/min — high demand") regardless of your quota.
The random free router dodges this by selection. **free-any is the reliability anchor;
pinned deployments are best-effort quality tiers above it.** Fallback chain absorbs the
difference — keep it.

## Wiring (config-only, no code)

1. `.env` (gitignored, never tracked): fill `OPENROUTER_KEY_1..6` from live keys.
   Group slots by ACCOUNT so LiteLLM cooldown maps to real quota exhaustion
   (e.g. account-A keys → slots 1-3, account-B → 4-6).
2. `infra/litellm/litellm-config.yaml` already correct in shape: per-key pinned `:free`
   entries + `openrouter/openrouter/free` catchall + fallback chain. Optional tune:
   demote `qwen3-coder:free` (congested) in free-coder ordering.
3. FCC lanes both live, zero code: `MODEL=litellm/free-coder` (rotation lane) or
   `MODEL=open_router/<model>:free` (direct Anthropic-passthrough lane; note FCC only
   advertises TOOL-capable models).
4. Refresh groq/cerebras/gemini keys to reactivate non-OpenRouter deployments
   (currently dummies → 36 fallback events per 7 calls).

## Generalization template (apply to next provider)

1. **Discover quota SCOPE first** (account vs key vs IP) from provider docs — decides
   whether key-collection helps at all. This one question is the whole pattern.
2. Pin quality models per group; ALWAYS add a catchall deployment beneath.
3. Env-slot keys into litellm-config grouped by quota pool.
4. Let the fallback chain absorb congestion; watch logs for per-model limits.

## Deferred (operator-gated)

- `create-agent-tui` build: scaffold generator (@openrouter/agent + TS + Zod), produces
  runnable TUI agent. Useful as OpenRouter-native agent lane — build only on approval.
- Harvest openrouter-mcp `FreeModelRouter` (scoring: context 40/reputation 40/features 20,
  per-model cooldown) as smarter free-pool router than LiteLLM usage-based default. Code.

## Open questions for operator

- **Q1:** Do the two supplied keys belong to TWO accounts or one? (Decides real quota math:
  100/day vs 50/day today.)
- **Q2:** $10 lifetime purchase per account acceptable? (20× multiplier, cheapest lever.)
- **Q3:** Refresh dead groq/cerebras/gemini/mistral keys now, or run OpenRouter-only pools?
