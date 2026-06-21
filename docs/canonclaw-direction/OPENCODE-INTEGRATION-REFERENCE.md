# OpenCode Integration Reference (operator docs — SAVED, do not lose)

> Comprehensive capture of the OpenCode docs the operator pasted (CLI · server API · SDK · custom tools ·
> agents · ACP · MCP) + the plugin/project/agent catalogue with CanonClaw triage + the v2 adapter decision.
> OpenCode is the **PRIMARY executor** (e2e-proven 2026-06-21; `~/.opencode/bin/opencode` 1.17.9 in WSL).
> Optimal-driving highlights also in [`PROVIDER-MODELS-REFERENCE.md`](PROVIDER-MODELS-REFERENCE.md) §F.

## 1. CLI
- **Default:** `opencode` → TUI. **Headless:** `opencode run [message..]` (non-interactive).
- **`run` flags:** `--model/-m provider/model` · `--agent` · `--format default|json` (raw JSON events) ·
  `--continue/-c` · `--session/-s` · `--fork` · `--file/-f` · `--dir` (run dir / remote path) ·
  `--attach <url>` (attach to a running `serve` — avoids MCP cold boot) · `--share` · `--title` ·
  `--dangerously-skip-permissions` (auto-approve non-denied — needed for headless) · `--variant`/`--thinking`.
- **Commands:** `serve` (headless HTTP API), `web` (HTTP + browser UI), `acp` (Agent Client Protocol, stdin/stdout nd-JSON),
  `agent create|list`, `auth login|list|logout`, `mcp add|list|auth|logout|debug`, `models [provider] [--refresh]`,
  `session list|delete|...`, `stats`, `export`, `import`, `plugin <module> [-g]`, `attach <url>`, `github install|run`,
  `pr <n>`, `db`, `upgrade`, `uninstall`.
- **Key env vars:** `OPENCODE_CONFIG` / `OPENCODE_CONFIG_CONTENT` (inline JSON) · `OPENCODE_DISABLE_AUTOUPDATE` ·
  `OPENCODE_DISABLE_LSP_DOWNLOAD` · `OPENCODE_DISABLE_AUTOCOMPACT` · `OPENCODE_PERMISSION` (inline JSON) ·
  `OPENCODE_SERVER_PASSWORD`/`_USERNAME` (basic auth) · `OPENCODE_DISABLE_CLAUDE_CODE` (don't read ~/.claude) ·
  `OPENCODE_EXPERIMENTAL_*` (plan-mode, background-subagents, native-llm, etc.).

## 2. Server HTTP API (`opencode serve`, default :4096, OpenAPI at `GET /doc`)
- **Global:** `GET /global/health` `{healthy,version}` · `GET /global/event` (SSE) · `GET /event` (SSE bus).
- **Session:** `POST /session` (create) · `GET /session` · `GET /session/:id` · `DELETE /session/:id` ·
  `POST /session/:id/abort` · `POST /session/:id/fork` · **`GET /session/:id/diff?messageID=` → `FileDiff[]`** (clean diff recovery) ·
  `POST /session/:id/revert|unrevert` · `POST /session/:id/summarize` · `GET /session/:id/todo`.
- **Messages:** `POST /session/:id/message` (send + wait → `{info:Message, parts:Part[]}`; body `{messageID?, model?, agent?,
  noReply?, system?, tools?, parts, format?}`) · `POST /session/:id/prompt_async` (204, no wait) ·
  `POST /session/:id/command` · `POST /session/:id/shell` · `POST /session/:id/permissions/:permissionID` (respond).
- **Files:** `GET /find?pattern=` (grep) · `GET /find/file?query=` · `GET /find/symbol?query=` · `GET /file/content?path=` ·
  `GET /file/status`. **Config/provider:** `GET/PATCH /config` · `GET /config/providers` · `GET /provider`.
- **Other:** `GET /lsp` `GET /formatter` `GET /mcp` (+ `POST /mcp` add dynamically) · `GET /agent` · `POST /log` ·
  `PUT /auth/:id` · `POST /instance/dispose` · `/tui/*` (drive a TUI). Auth: `OPENCODE_SERVER_PASSWORD`.

## 3. SDK (`@opencode-ai/sdk`)
- `import { createOpencode } from "@opencode-ai/sdk"` → `{client, server}` (starts server+client; `server.url`, `server.close()`),
  or `createOpencodeClient({baseUrl, throwOnError?})` to attach to an existing server.
- Client surface (type-safe): `global.health()` · `session.create|list|get|delete|prompt|command|shell|abort|fork|revert|messages|message` ·
  `find.text|files|symbols` · `file.read|status` · `config.get|providers` · `app.log|agents` · `auth.set` · `event.subscribe()` (SSE).
- **Structured output:** `session.prompt({path:{id}, body:{parts, model, format:{type:"json_schema", schema, retryCount?}}})`
  → `result.data.info.structured_output` (validated JSON). Failure → `info.error.name === "StructuredOutputError"`.
- `session.prompt({body:{noReply:true,...}})` = inject context without an AI reply.

## 4. Custom tools (`.opencode/tools/*.ts`, or global `~/.config/opencode/tools/`)
`import {tool} from "@opencode-ai/plugin"` → `export default tool({description, args:{x: tool.schema.string().describe()}, async execute(args, context){...}})`.
Filename = tool name; multi-export → `<file>_<export>`. `tool.schema` is Zod (or import `zod` + plain object). A custom
tool with a built-in's name OVERRIDES it. `context.{agent, sessionID, messageID, directory, worktree}`. Can shell to ANY
language: `await Bun.$\`python3 ${script} ${a} ${b}\`.text()`. **CanonClaw use:** read-only helpers (e.g. `facts_context`) —
the Fact-Sheet GATE stays EXTERNAL (Sacred Principle: never a tool the agent controls/can fake).

## 5. Agents & permissions (opencode.json `agent`, or markdown in `.opencode/agents/`)
- Primaries: **build** (all tools) / **plan** (read-only, edits+bash=ask). Subagents: **general** / **explore** (read-only) / **scout** (deps).
- Config: `mode: primary|subagent|all`, `model`, `prompt:"{file:...}"`, `temperature`, `steps` (max iterations), `permission`,
  `tools` (deprecated → use permission), `hidden`, `color`, `top_p`, provider passthrough (`reasoningEffort` etc.).
- **Permission keys** (`ask|allow|deny`, or glob→action for read/edit/glob/grep/list/bash/task/external_directory/lsp/skill):
  `read, edit, glob, grep, list, bash, task, external_directory, todowrite, webfetch, websearch, lsp, skill, question, doom_loop`.
  Bash supports per-command globs (`{"*":"ask","git status *":"allow"}`, last match wins). `permission.task` gates which subagents.

## 6. ACP & MCP
- **ACP:** `opencode acp` = ACP server over stdin/stdout (Zed/JetBrains/Avante/CodeCompanion). All features work same as terminal.
- **MCP** (opencode.json `mcp`): local `{type:"local", command:["npx","-y","..."], environment, enabled, timeout}` or
  remote `{type:"remote", url, headers, oauth, enabled}`. Auto-OAuth (RFC 7591) for remote; `opencode mcp auth|list|debug|logout`.
  Disable per-tool/glob via `tools:{"name_*":false}`; per-agent enable. ⚠️ MCP tools add context — be selective.

---

## 7. Plugin / project / agent CATALOGUE + CanonClaw triage
Triage rationale: adopt only **grounding / context / safety / isolation / free-inference** plugins; reject workflow/
notification/memory noise (it would duplicate our loop or add failure surface). Plugins must be **optional/degradable**.

### ADOPT (configure as-is in the adapter's `.opencode/opencode.jsonc` `plugin`) — verify headless-compat on fetch
| Plugin | Lever | Note |
|---|---|---|
| **opencode-type-inject** | grounding | auto-inject TS/Svelte types into reads → fewer invented symbols (Layer-D, earlier). |
| **opencode-dynamic-context-pruning** | context | prune obsolete tool outputs → under the ~32k free wall. |
| **opencode-shell-strategy** | reliability | non-interactive shell guidance → no TTY hangs ("never fails"). |
| **opencode-vibeguard** (inkdust2021) | safety | redact secrets/PII before LLM → enforces no-key-leak. |
| **opencode-worktree** | isolation | per-task git worktrees → matches SWE-Hub isolation. |
| opencode-gemini-auth / antigravity-auth / google-antigravity-auth | free inference | use Gemini/Antigravity **free** plans → expands the free pool (eval OAuth). |
| opencode-pty (shekohex) | reliability | background/interactive procs → MAYBE (long test runs); inspect. |

### ⚠️ npm-VERIFIED 2026-06-21 (corrects the table above — "verify before pinning")
- ❌ **NOT on npm (can't adopt):** `opencode-type-inject`, `opencode-dynamic-context-pruning`,
  `opencode-shell-strategy` (404 — wrong name or unpublished; grounding/context fall back to OpenCode's
  **built-in LSP** + `oh-my-opencode` tools + our Layer-D + the gate).
- ❌ **TUI-only (not headless → drop):** `opencode-worktree` v0.4.1 (arturosdg) is "TUI for managing git
  worktrees" — our adapter already isolates with its own worktrees, so unneeded.
- ✅ **VERIFIED real:** `opencode-vibeguard` v0.1.0 (inkdust2021, secret/PII redaction) ·
  `opencode-gemini-auth` v1.4.15 (jenslys) · `opencode-antigravity-auth` v1.6.0 (NoeFabris — Gemini 3 Pro /
  Claude 4.6 via Google creds; **verify FREE tier**) · `opencode-google-antigravity-auth` v0.2.15 (shekohex,
  Gemini via Antigravity OAuth) · `opencode-pty` v0.3.4 (shekohex) · **`oh-my-opencode` v4.12.1**
  (code-yeongyu/oh-my-openagent — "Crafted LSP/AST Tools" + multi-model + background agents).
- **REVISED ADOPT set (verified):** `oh-my-opencode` (the grounding-tools bundle — clone+inspect which tools
  to enable; it's a harness so cherry-pick, don't enable wholesale) · `vibeguard` (secret safety) · one auth
  plugin (gemini-auth or antigravity-auth — *only if its tier is free*) · `pty` (maybe, for long test procs).

### INSPECT / CLONE for reference
- **oh-my-opencode** (code-yeongyu/oh-my-openagent) — pre-built LSP/AST/MCP tools + curated agents, Claude-Code-compatible. Richest tool bundle → study which tools to enable.
- **opencode-plugin-template** (zenobi-us) — scaffold for ONE custom CanonClaw tool (e.g. `facts_context`).

### REFERENCE-ONLY (do NOT adopt — would duplicate/fight our Plan-Execute loop, /goal, /loop, subagents)
- opencode-conductor (derekbar90: Context→Spec→Plan→Implement) · subtask2 (spoons-and-mirrors) · OpenCode-goal-plugin (willytop8) ·
  opencode-background-agents (kdcokenny) · OpenAgentsControl (darrenhinde) · Cluster444/agentic · micode · @plannotator/opencode.

### SKIP (noise for a headless automated adapter)
notify/notificator/notifier, wakatime, zellij-namer, md-table-formatter, daytona, devcontainers (athal7), scheduler (different-ai),
octto (vtemian), portal (hosenur), helicone-session, sentry-monitor, firecrawl, jfrog, supermemory (defer), skillful (defer),
websearch-cited, morph-fast-apply/morph-plugin (paid Morph API — skip unless free), opencode-workspace (full harness — we have ours).

### Projects (clients/UIs — not adapter-relevant now; note for SP4/UI later)
kimaki (Discord), opencode.nvim, portal (mobile/Tailscale), OpenChamber (web/desktop/VSCode), OpenCode-Obsidian, OpenWork
(Claude-Cowork alt), ocx (extension manager), CodeNomad (desktop/web/mobile client), ai-sdk-provider-opencode-sdk (Vercel AI SDK provider).

### Unlinked-but-promising (operator: paste URLs if you want them pinned)
The ADOPT plugins above marked without a URL (type-inject, dynamic-context-pruning, shell-strategy, worktree, the auth plugins,
morph) — resolve via the opencode.ai plugins directory / npm (`npm view <pkg> repository`).

---

## 8. v2 adapter decision (the "never-fails" leg) — to be specced/built
**`OpenCodeServerAdapter`** behind the existing `ExecutorAdapter` port (keep `OpenCodeAdapter` run-mode as fallback):
- Singleton server mgr: `ensureServer()` boots/attaches `opencode serve`, health-checks `/global/health`, reused (no cold boot); `dispose()`.
- `run(task, proxyBaseUrl)`: write `.opencode/opencode.jsonc` (proxy provider + curated `plugin[]` + permissions) → `session.create`
  → `session.prompt({parts, model, format?})` with timeout/AbortSignal → on ok `GET /session/:id/diff` → `{ok,diff,output}`;
  timeout→`session.abort`→`{ok:false}`; provider error→fallback `free-any`; ALWAYS `session.delete` cleanup.
- **Plugins optional/degradable:** adapter works with zero plugins; a plugin load failure must not fail the run (test both).
- Grounding: built-in LSP + type-inject (prevention) + the EXTERNAL gate (detection) + gate-failure output fed into the repair prompt.
- TDD: pure logic with an INJECTED SDK client (assert session/prompt/diff/abort/cleanup/plugin-tolerance); one live smoke separately.

## 9. Plugin loading & hooks (how to wire the curated set + a custom CanonClaw plugin)
- **Load mechanisms:** (a) npm via opencode.json `"plugin": ["opencode-vibeguard", "@scope/pkg"]` — auto-installed
  by Bun at startup, cached in `~/.cache/opencode/node_modules/`; (b) local files in `.opencode/plugins/` (project) or
  `~/.config/opencode/plugins/` (global) auto-loaded. **Load order:** global config → project config → global dir →
  project dir; all hooks run in sequence. External deps for local plugins → add `.opencode/package.json` (Bun installs at startup).
- **Plugin shape:** `export const P: Plugin = async ({project, client, $, directory, worktree}) => ({ ...hooks })`
  (`import type {Plugin} from "@opencode-ai/plugin"`). `client` = the OpenCode SDK; `$` = Bun shell.
- **Hooks available:** `tool.execute.before` / `tool.execute.after` (mutate args / block — e.g. throw to deny a `.env`
  read), `event` (session.idle|created|error|diff|status, lsp.client.diagnostics, permission.asked, file.edited, …),
  `shell.env` (inject env into all shell exec), `experimental.session.compacting` (inject/replace compaction context).
  Custom tools via `return { tool: { mytool: tool({description, args, execute}) } }`. Plugin tool name overrides a built-in.
- **CanonClaw opportunity (ONE custom plugin — gate stays EXTERNAL):** `tool.execute.before` to BLOCK secret/`.env`
  reads (defense-in-depth alongside vibeguard) + a read-only `facts_context` tool surfacing the active `@spec` fact
  (grounding/prevention) + `experimental.session.compacting` to persist CanonClaw task state across compaction. The
  agent must NEVER be able to run/fake the Fact-Sheet gate — that stays an external validator (Sacred Principle).
