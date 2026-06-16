<!-- facts:start -->
## Fact-driven development

This project uses [facts](https://github.com/av/facts) for specification and documentation. All work flows through the fact sheet — it is the source of truth.

**Every change starts with a fact.** Facts are the spec — they define what "done" means. Code that isn't described by a fact is unverifiable and will be treated as incorrect. The skill `facts skills show facts` has the full format spec and command reference.

1. `facts list` — read the current spec to orient. Fact sheets can be large — use filters to focus: `--section "cli/init"`, `--tags "draft"`, `--file api.facts`, `--manual`. Read only the section relevant to your task, not the entire sheet.
2. `facts add` — write facts describing what should be true when done. Each fact is a testable claim. You are not ready to write code until this step is complete.
3. Implement the code to make those facts true
4. `facts check --tags "<tag>"` or `facts get <id>` — verify your changes. Never run bare `facts check` unless asked.
5. `facts edit <id> --add-tag implemented` — mark verified facts done

Step 4 only works if step 2 happened. If you skipped step 2, go back now — you cannot verify work that has no fact.

**Manual facts (`?` in check output):** these have no command, so you verify them by reading the relevant code. For each `?` fact: read what it claims, check the code, report PASS or FAIL with a one-line reason. Reporting "N manual" without verifying each one is not acceptable.

**Lifecycle:** `@draft` → `@spec` → `@implemented`

**Domain:** the `## domain` section in `.facts` defines the project's entities and relations — read it first to learn the vocabulary.

**Skills** (invoke via `facts skills show <name>`):
- `facts-refine` — sharpen `@draft` facts into `@spec` with the user
- `facts-discover` — scan the codebase and sync facts to reality (only when explicitly asked)
- `facts-implement` — implement `@spec` facts in code, verify, tag `@implemented`
<!-- facts:end -->

---

## Agent Zero — worker node (MCP)

Agent Zero (the framework on `localhost:5080`) is registered as the `agent-zero`
MCP server in Claude Code (user scope, streamable-http). **KAME** is the LiteLLM
key-rotation **plugin** running *inside* Agent Zero — not a separate server, no
endpoints of its own. The MCP token lives in
`~/.claude.json → mcpServers.agent-zero` and is **never committed** (it derives
from local dummy creds; treat it as a secret).

**Access** (token pulled from settings, never written here):
- MCP tool calls — Claude Code tools `mcp__agent-zero__send_message` /
  `mcp__agent-zero__finish_chat`.
- A2A delegation — `POST http://localhost:5080/a2a/t-<TOKEN>` (append
  `/p-<PROJECT>` for project-scoped context).
- External API — `POST http://localhost:5080/api/api_message` (header
  `X-API-KEY: <TOKEN>`).

**Dispatch rules:**
- MCP for single low-latency tool calls; A2A for multi-turn reasoning needing
  Agent Zero's own context window; External API for batch/harness scripts.
- Always `finish_chat` / `api_terminate_chat` after a task (512MB RAM envelope).
- Agent Zero may **read** `.facts` but must **never write** it — proposed changes
  return as prose for human authorization; the only writers are
  `bun run facts:stage / facts:promote / facts:demote`.
- No `git push`, no `--no-verify`, argv-only dispatch (`shell:false`). Agent
  recursion depth ≤ 2 (Agent Zero is Depth-1 from the orchestrator).

Operator manual (endpoints + token; kept OUT of the repo):
`/home/justin/output/KAME_AGENT_ZERO_INTEGRATION_MANUAL.md`.

### `keys:check` — provider key/model health (for rotation)

`bun run keys:check` smoke-tests every API key per provider (Groq, OpenRouter,
Cerebras, Mistral, NVIDIA NIM, SambaNova, HuggingFace), lists available + free
models, and recommends the best **reasoning** model — **FREE prioritized, paid
clearly marked**. Recommendation is advisory (never auto-switches the model).

```bash
bun run keys:check                 # default: read live keys from the A0 container .env (table)
bun run keys:check --json          # machine-readable, for agents (parse summary/recommendation)
bun run keys:check --env           # use API_KEY_* from the shell env instead
bun run keys:check --keys-file <p> # check the operator key file
# hot-swap: add only ALIVE, UNUSED keys into the A0 rotation (additive, never prunes)
bun run keys:check --patch --keys-file <p> --dry-run     # preview
bun run keys:check --patch --keys-file <p> --restart     # apply + reload A0
```

Free logic: free-tier providers list all models; OpenRouter shows every `:free`
model (+ the `openrouter/free` auto-router); HuggingFace is treated as paid.
OpenRouter meta-routers surfaced with cost tags: `openrouter/auto`/`pareto-code`
[PAID], `openrouter/fusion` [$$$], `openrouter/free` [FREE]. Key values are never
printed (fingerprints only). Source: `scripts/check-api-keys.ts`.
