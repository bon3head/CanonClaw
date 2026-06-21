# LiteLLM Inference Gateway — runbook ([ENV] tasks, operator-gated)

The inference port for CanonClaw SP3. Replaces KAME's key-rotation role with a standalone, editable
OpenAI-compatible proxy. The TS side (`src/ash-core/inference/`) talks only to this proxy; the executor
(OpenCode) points its `baseURL` here. **These steps need live keys + the `litellm` binary — run them in
your environment.** Pure-TS units (guard, port, adapters, loop) are already built + unit-tested.

## Task 1.3 — boot + verify (DOD-4)
```bash
# 1. Keys in a chmod-600 .env as per-deployment env vars (NEVER inline in the yaml):
#    OPENROUTER_KEY_1=...  OPENROUTER_KEY_2=...  GROQ_KEY_1=...  CEREBRAS_KEY_1=...
chmod 600 .env && set -a && source .env && set +a

# 2. Boot the proxy
litellm --config infra/litellm/litellm-config.yaml --port 4000

# 3. Verify: only FREE ids are served
curl -s localhost:4000/v1/models | jq '.data[].id'      # expect only free-coder / free-util / free-reasoner

# 4. Verify free-only guard agrees (TS side)
bun test tests/ash/inference/freeOnlyGuard.test.ts

# 5. Cooldown/fallback smoke: hammer free-coder until a 429, confirm it cools down and the next
#    deployment serves (watch the /ui dashboard for live key health + active deployment).
```

## Task 2.4 — live OpenCode adapter smoke (folds the Phase-0 spike)
```bash
# In an ISOLATED git worktree (never the controller checkout):
git worktree add /tmp/cc-smoke -b sp3/smoke HEAD
# Drive the adapter against the live proxy on a FREE model; assert a non-empty diff + ok:true.
# OpenCode is configured via .opencode/opencode.jsonc (the adapter writes it):
#   provider.canonclaw-proxy = { npm:"@ai-sdk/openai-compatible", options:{ baseURL:"http://localhost:4000/v1", apiKey:env } }
LITELLM_KEY=$PROXY_KEY bun run scripts/sp3-smoke.ts   # (smoke harness to be added; see master plan §H Task 2.4)
# Record the working invocation in docs/claw-research/oss-harness/SPIKE-NOTES.md.
# Gate: if OpenCode can't drive the custom baseURL headless, escalate (fallback path in ADOPTION-LEDGER).
```

## Task 5 — fleet key-rotation / multi-pool (DOD-6)
```bash
# Run the plan-execute loop across >=2 distinct free provider:model identities (e.g. groq + openrouter)
# so all key pools stay warm; confirm rotation + 429 fallback under load, and that each job is gated in
# its own worktree (SWE-Hub stateless-per-candidate; confirms the ki-gate-tree-coupling fix at fleet scale).
```

## Whole-branch validation (criterion 7) — run before any "verified" claim
```bash
git grep -nIE "sk-or-v1-|<A0-TOKEN-redacted>|X-API-KEY *: *['\"][A-Za-z0-9_-]{8}" -- src tests infra   # = clean (only the known check-api-keys fixture)
bun run spec:lint
bun test tests/ash          # SP3 + factsheet green; pre-existing non-SP3 fails are environmental
```
Then an independent whole-branch review (AGENTIC_CONTRACT §5) + `superpowers:verification-before-completion`.
