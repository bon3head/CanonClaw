# Free-Inference Runtime — which one the plan operates under (OpenCode vs Agent Zero vs Crush)

**Date:** 2026-06-26 · **Method:** ingestion of CanonClaw's own adoption ledger + executor source +
design specs, cross-checked against the OpenCode docs MCP. Companion to
`2026-06-26-DEVOS-STATE-AUDIT.md` and `2026-06-26-KAME-PORT-ARCHITECTURE-OPTIONS.md`.

---

## VERDICT — the plan operates under **OpenCode** (HIGH confidence)

Code + ledger + design-spec all agree. One *unratified* counter-proposal (Crush) exists (§4).

**Strongest evidence** — `docs/canonclaw-direction/ADOPTION-LEDGER.md` (≈L13, L25–29):
> "opencode (sst) — MIT — **ADOPT (primary executor)** … ✅ **ADOPTED + e2e LIVE-PROVEN
> 2026-06-21.** OpenCode **1.17.9** installed in WSL (`~/.opencode/bin/opencode`) … Full chain
> proven: `opencode run --dir <wt> --model ccproxy/free-coder --format json
> --dangerously-skip-permissions` implemented `add.ts` on a FREE model via the proxy (**cost 0**)
> → gate GREEN → mutation. Unit adapter `openCodeAdapter.ts` (commit `4504931`)."

Corroborating:
- **Live code exists only for OpenCode + Agent Zero.** `src/ash-core/executor/` contains
  `openCodeAdapter.ts`, `openCodeServerAdapter.ts`, `opencodeClient.ts`, `writeOpencodeConfig.ts`,
  plus legacy `a0Adapter.ts` and the `executorPort.ts` port. **No Crush code anywhere**
  (`find src -ipath "*crush*"` → empty).
- `OPENCODE-INTEGRATION-REFERENCE.md:5`: "OpenCode is the **PRIMARY executor**."
- `FINDINGS-LOG.md`: OpenCode = "PRIMARY executor adapter (native stack)"; A0 = "Legacy executor
  adapter (keep; do not extend)."
- A live OpenCode-specific design spec: `docs/superpowers/specs/2026-06-21-opencode-server-adapter-design.md`.

There is **no checked-in `.opencode/` directory** — the OpenCode config is written per-task at
runtime by `src/ash-core/executor/writeOpencodeConfig.ts` (emits `.opencode/opencode.jsonc` into the
task worktree). "Operates under OpenCode" = via adapters + runtime-generated config.

**Agent Zero = demoted legacy fallback** (`a0Adapter.ts`, frozen). **Crush = proposal with zero
adopted code.**

---

## Decision matrix (cited)

| Dimension | OpenCode | Agent Zero | Crush |
|---|---|---|---|
| **Rotation / KAME fit** | KAME is **external**; OpenCode consumes a KAME/LiteLLM-selected endpoint as an OpenAI-compatible provider; does NOT rotate keys itself | **Tightest** — KAME *is* an A0 plugin that monkeypatches LiteLLM `unified_call` inside the A0 container; rotation/cooldown native (`KAME_AGENT_ZERO_RUNBOOK.md` §1) | Consumer of a KAME-selected endpoint (custom OpenAI-compatible provider); same external-rotation model as OpenCode |
| **Speed** | Fast, headless TS/Bun, cost-0 e2e proven | **Slow/heavy** — Docker `agent-zero` :5080, restart-to-clear stuck loops (matches operator's "slow") | Go/Bubbletea fast core, but automation only over REST+SSE |
| **Extensibility for a rotation tool** | **Richest + native** — `.opencode/tools/*.ts` + `.opencode/plugins/*.ts` with lifecycle hooks | A0 Python plugin system (KAME is the proof) but container-bound; "do not extend" | REST + `PreToolUse` hooks only; Go internals (`charm.land/fantasy`) private/not importable |
| **LiteLLM integration** | `provider.<id>.npm="@ai-sdk/openai-compatible"` + `options.baseURL/apiKey` → point at LiteLLM proxy | KAME *wraps* LiteLLM internally | Custom OpenAI-compatible provider config |
| **Style / overhead** | Low, headless-first | High (Docker, restarts, free-tier flakiness) | **"Too style-heavy"** (operator) — Bubbletea TUI + private `fantasy`; sub-agent calls bypass `PreToolUse` |
| **CanonClaw maturity** | **Highest** — adopted, e2e proven, 4 adapter files + v2 design spec | Medium — `a0Adapter.ts` frozen legacy | **Zero** — blueprint + validation report only; no adapter, no tests |

The operator's instincts are doc-supported: A0 slow-but-best-KAME-fit; Crush style-heavy; OpenCode
favored + most mature.

---

## OpenCode extensibility (for the rotation work)

Two registration surfaces (OpenCode docs MCP `/docs/custom-tools/`, `/docs/plugins/`):
- **Custom tool:** TS file in `.opencode/tools/` (filename = tool name); `export default tool({
  description, args: {…zod…}, async execute(args, ctx) })`; `ctx` has `{agent, sessionID, directory,
  worktree}`; can shell out via `Bun.$`.
- **Plugin:** file in `.opencode/plugins/` returning `{ tool:{…}, "tool.execute.before":…,
  "shell.env":… }`; context `{ project, directory, worktree, client, $ }`.

Wire a LiteLLM/OpenAI-compatible provider (OpenCode `/docs/providers/` "Atomic Chat" pattern):
```jsonc
{ "provider": { "litellm": {
    "npm": "@ai-sdk/openai-compatible",
    "options": { "baseURL": "http://127.0.0.1:4000/v1", "apiKey": "..." },
    "models": { "free-coder": { "name": "free-coder" } } } },
  "model": "litellm/free-coder" }
```
Model ids must match `GET /v1/models` on the proxy.

### ⚠️ Load-bearing constraint for the rotation design
OpenCode has **no native multi-key rotation/fallback** (docs MCP search: only single `apiKey` per
provider; `whitelist`/`blacklist` and load-priority control *selection*, not key rotation). And a
custom **tool/plugin cannot intercept the agent's own provider request to swap keys per call** —
`shell.env` injects env into *shell* commands, not the provider client. **Therefore rotation must
terminate at the proxy/provider layer; an OpenCode tool can only *report/select/drive*, never
transparently rotate the agent's inference.** This is the single most important input to the port
architecture (see `2026-06-26-KAME-PORT-ARCHITECTURE-OPTIONS.md`).

---

## Open questions the operator must resolve
1. **OpenCode vs Crush is genuinely unsettled in the docs.** The most *recent* research (the 6-23
   Crush Migration Blueprint + 6-24 validation report) argues `sst/opencode` is archived and Crush
   is the "canonical continuation," and proposes removing the OpenCode adapter — but **no ADR
   ratifies this** (`docs/decisions/` has only ADR-0001/0002, neither names a runtime). Until an
   ADR says otherwise, OpenCode is what's wired. → **Needs an ADR-0003 (runtime).**
2. **"OpenCode LiteLLM plugin" framing may be inaccurate** — there is no named OpenCode "LiteLLM
   plugin"; the integration is the `@ai-sdk/openai-compatible` provider config pointing at the
   proxy. Confirm the operator means that (likely), not a third-party plugin.
3. **Verify against the OpenCode SDK/source** (not just docs) that no plugin surface can swap the
   agent's per-call provider key — docs strongly imply proxy-only.
4. **Confirm headless `options.apiKey`** works without `/connect` (the e2e proof used
   `ccproxy/free-coder`, so likely fine).

*Source of this section: background research subagent over the cited files + OpenCode docs MCP.*
