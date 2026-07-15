# Rotation Decision

## NOW: LiteLLM

Use LiteLLM as the rotation authority for free-claude-code.

Reasons:
- CanonClaw already has `infra/litellm/litellm-config.yaml` with virtual model groups, fallbacks, cooldowns, and retries.
- free-claude-code already has an OpenAI-chat transport family that can call an OpenAI-compatible upstream.
- Claude Code stays pointed at FCC; FCC points at one rotated upstream; LiteLLM rotates keys/providers behind that.
- This preserves the current reconciled architecture: LiteLLM is the canonical gateway seam and OpenCode remains CanonClaw's primary executor path.

Immediate operator path:

```text
Claude Code -> fcc-server -> LiteLLM :4000 -> Groq/OpenRouter/Cerebras/Gemini/etc.
```

## LATER: A0/KAME

Treat A0/KAME as an optional later consumer of the same key/provider pool, not the component free-claude-code is built around.

Reasons:
- A0/KAME is the facts-ratified builder lane, but `src/ash-core/executor/a0Adapter.ts` explicitly ignores `proxyBaseUrl`; A0 runs its own inference lane.
- `scripts/check-api-keys.ts` already knows how to inspect and patch A0/KAME env slots using masked fingerprints.
- KAME rotation is useful inside Agent Zero, but adding it between FCC and LiteLLM would create stacked cooldown state and make failures harder to reason about.

Later integration shape:

```text
LiteLLM owns the general free gateway.
A0/KAME may reuse the same provider inventory or remain an independent builder-lane consumer.
```

Do not edit KAME Python internals for this wiring pass.

## NEVER: CC Switch In Runtime Routing

CC Switch stays launch-time tooling only. It does not belong between FCC and LiteLLM for this setup.

Reasons:
- The reconciled CanonClaw architecture places CC Switch in ops/launch behavior, not model routing.
- free-claude-code already controls the Claude Code launch env.
- Runtime routing should stay in LiteLLM/FCC provider code, where requests and retries are visible.

## NOT PRIMARY: New-API

Do not make New-API the primary gateway.

Possible future use:
- Conditional Claude relay aggregator only.
- Outside the free builder pool.
- Only after relay account procurement and model-identity checks are live.

Current use case:
- Not needed.
- Adds another gateway layer.
- Duplicates LiteLLM rotation and complicates cooldown behavior.

## External Rotator

An existing external rotator can replace LiteLLM only if it is OpenAI-compatible at `/v1/chat/completions`, exposes stable virtual model names, and has clearer cooldown behavior than LiteLLM.

For this repo state, that condition is not met strongly enough to displace LiteLLM.

## Secret Handling

Secret material remains local:
- Key file path: `/mnt/c/_DEVELOPMENT/.secret/accs_n_keys_AI.txt`.
- Allowed outputs: provider name, key count, status, masked fingerprint.
- Disallowed outputs: raw keys, env dumps, prompts containing key material.

Use `scripts/check-api-keys.ts` for health and masked reporting. Avoid handing raw key-file contents to Fable or any model.
