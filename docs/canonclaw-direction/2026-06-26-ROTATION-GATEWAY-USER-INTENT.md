# Rotation Gateway — encoded user intent (anchor for the architecture work)

**Captured:** 2026-06-26 from operator (Justin) direction. This is the requirements anchor the
architecture-options doc must satisfy. Treat as the DONE-WHEN source for the rotation epic. If a
proposed design conflicts with a MUST here, the design is wrong, not the intent.

---

## North star
Make the **free-inference key-rotation system genuinely good** — robust enough to drive sustained
agent loops across **25+ API keys** spanning every provider in
`/mnt/c/_DEVELOPMENT/.secret/accs_n_keys_AI.txt`, without burning the paid Claude budget and
without collapsing the free-tier pool under rate limits. First make the dev environment tight
(done — see `2026-06-26-DEVOS-STATE-AUDIT.md`), then make rotation provably work.

## Runtime candidates (operator's stated read)
| Runtime | Operator's note |
|---|---|
| **Agent Zero** | Slow, but currently the **best rotation** because it pairs with the KAME API engine. |
| **Crush** | "A bit too style-heavy." Disfavored. |
| **OpenCode** | **Favored.** OpenCode docs MCP is installed; has a LiteLLM plugin; multiple research docs exist; extensible. |

**Leading hypothesis (operator's own):** the most robust integration for 25+ keys is a
**clean-roomed port of KAME's (Agent Zero plugin) LiteLLM rotation engine into an OpenCode
extensible tool** — less clunky than Agent Zero, commandable by a Claude agent, and usable
standalone or with other agents.

## What to extract from KAME first (the IP worth porting)
KAME's value is not "swap keys" — it is a **dynamic state machine that tracks *why* a key failed**:
- **Cooldown tracker:** per-key `timestamp + cool_down_duration`, logged on a 429; the structure
  that decides "is this key usable right now?" (dict vs local SQLite).
- **LiteLLM hook:** where it **dynamically rewrites `litellm.api_key` / wraps `completion()` on the
  fly** instead of relying on LiteLLM's static `config.yaml`.
- **Failure classification:** distinguishes **total exhaustion** (long/permanent benching) vs
  **temporary cooldown** (short rate-limit) vs auth/transient.
→ Extracted in `2026-06-26-KAME-ROTATION-EXTRACTION.md`.

## Requirements for the rotation gateway (MUST / SHOULD)

**MUST**
1. **Universal** — one surface that rotates across ALL providers + 25+ keys (not provider-specific
   hacks). Provider set ≥ what's in the keys file (Gemini, OpenRouter, Groq, Cerebras, SambaNova,
   Mistral, NVIDIA NIM, …).
2. **Mid-stream retry** — a failure (429 / drop) re-routes to a fresh key/provider and continues;
   ideally without losing an in-flight streamed response.
3. **Proper auth serving for security** — keys never leak to the client/agent; the gateway holds
   secrets and serves a single local credential/endpoint. Keys masked in logs.
4. **Token-frugal** — "won't just eat away at tokens." The control plane (rotation/health) must not
   itself consume model tokens; no chatty LLM calls just to decide routing.
5. **NOT an MCP server** — operator considers an MCP server inefficient for this. Other
   gateways/proxies/middleware are on the table; the exact middleware shape is open.

**SHOULD**
6. Commandable by a Claude Code agent **and** usable standalone or by other agents (OpenCode, etc.).
7. State-machine cooldown with provider-aware reset windows (KAME-style), not naive round-robin.
8. Observability: which key/provider served, current cooldowns, exhaustion state (for `dash`).
9. Compose with the existing `infra/litellm/litellm-config.yaml` rather than fork a second router,
   unless a tradeoff analysis shows native LiteLLM can't meet MUST #1–#4.

**Open questions the operator flagged**
- "Unsure how this will manifest as middleware." → the architecture doc must present concrete
  middleware shapes (LiteLLM custom hooks/callbacks · sidecar proxy · OpenCode plugin/tool · thin
  HTTP shim) with tradeoffs, not a single prescription.
- Native LiteLLM router vs a KAME-style custom layer: prior CanonClaw stance is "KAME ≡ LiteLLM
  native router, don't rebuild" (`CLAUDE.md` §0, `KAME-ROUTING.md`). The operator is now asking
  whether a KAME-style port is *more robust* than native LiteLLM for 25+ keys + failure-class
  awareness. The architecture doc must take this head-on (argue, then recommend).

## Process constraints (how to work this epic)
- **Spec-first**, record everything as you go (Solo Dev OS P1; `facts_arc_operating_directives`).
- Ground architecture options with **sequential-thinking + Perplexity MCP + gentleman-book MCP**.
- Respect all CanonClaw invariants (free-only, no key literals, no `.facts`/hooks edits, push only
  on explicit auth).
