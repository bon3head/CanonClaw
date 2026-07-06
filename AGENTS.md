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

### `keys:check` — KAME's key/model introspection extension

**KAME** (the `api_rotation_by_kame` plugin in Agent Zero) is the *runtime rotor*:
it reads keys from `API_KEY_<PROVIDER>` in `/a0/usr/.env` (comma-separated),
rotates per call with RPM-aware health tracking scoped by `provider:model`, cools
down 429'd keys, and logs every rotation. **`keys:check` does not rotate** — it is
the *introspection/diagnostic* layer over KAME (for devs and the orchestrator) plus
the **operator-triggered** way to wire newly-provided keys into KAME's pools.

`bun run keys:check` smoke-tests every key per provider (Groq, OpenRouter, Cerebras,
Mistral, NVIDIA NIM, SambaNova, HuggingFace, **Gemini**), lists available + free
models, names the **active** model and its pool depth, and recommends the best model
— **FREE prioritized, paid clearly marked**. Recommendation is advisory (never
auto-switches).

```bash
bun run keys:check                 # default: read live keys from the A0 container .env (table + ACTIVE MODEL)
bun run keys:check --json          # machine-readable for agents (summary, providers, active, recommendation)
bun run keys:check --deep          # per-key: probe AND fetch each key's served models (catches auth-ok/0-models)
bun run keys:check --coding        # recommend a coding model (qwen3-coder, deepseek-v3, …) instead of reasoning
bun run keys:check --kame-log 60   # raw tail of KAME's runtime log (rotations/cooldowns) from docker logs
bun run keys:check --env           # use API_KEY_* from the shell env instead
bun run keys:check --keys-file <p> # check the operator key file
bun run keys:check --test-key <provider> [--json]   # probe ALL keys for one provider (Cerebras/OpenRouter/…)
# supply (operator-triggered — agents cannot source keys you have not provided):
bun run keys:check --patch --keys-file <p> --dry-run     # preview which ALIVE, UNUSED keys would be added
bun run keys:check --patch --keys-file <p>               # apply (additive, deduped; KAME hot-reloads, no restart)
bun run keys:check --prune-dead --dry-run                # show CONFIRMED-dead keys (repeated 401/403 only)
bun run keys:check --prune-dead                          # remove them (never touches 429/5xx/timeout keys)
```

**Supply-side loop:** operator drops keys in the key file → `keys:check --deep` to
introspect → `--patch` to wire the alive ones into the right `API_KEY_<provider>`
slot → KAME rotates them at runtime → `--prune-dead` for hygiene when a key truly dies.

**Provider↔A0 mapping:** Gemini's A0 service is `google`, so its keys live under
`API_KEY_GOOGLE` (the script maps `gemini↔google` on both patch and read). Cerebras
and NVIDIA NIM are registered as custom A0 providers (`API_KEY_CEREBRAS` /
`API_KEY_NVIDIA_NIM`). Free logic: free-tier providers list all models; OpenRouter
shows every `:free` model (+ `openrouter/free`); HuggingFace is treated as paid.
OpenRouter meta-routers are cost-tagged: `auto`/`pareto-code` [PAID], `fusion` [$$$],
`free` [FREE]. Key values are never printed (fingerprints only).
Source: `scripts/check-api-keys.ts`.

---

## Knowledge graph — query instead of grepping

Before grepping the tree, consult the knowledge index. **When to use which graph:**
`docs/agent/knowledge-graph.md`. **Navigation entry point:** `docs/INDEX/MASTER-INDEX.md`
(god-nodes, flows, subprojects, governance) → `docs/INDEX/REPO-TREE.md` (annotated tree)
→ `docs/INDEX/WHY-LEDGER.md` (why each unit exists, traced to spec/ADR). Graphs are
gitignored/regenerable; rebuild commands live in knowledge-graph.md. Hard rules: reference
code never in CRG blast-radius; governance MD routes to dg+graphify, never CRG; run `dg`
with `DECISION_GRAPH_NO_TELEMETRY_NO_UPDATES=1`.

Respond terse like smart caveman. All technical substance stay. Only fluff die.

Rules:
- Drop: articles (a/an/the), filler (just/really/basically), pleasantries, hedging
- Fragments OK. Short synonyms. Technical terms exact. Code unchanged.
- Pattern: [thing] [action] [reason]. [next step].
- Not: "Sure! I'd be happy to help you with that."
- Yes: "Bug in auth middleware. Fix:"

Switch level: /caveman lite|full|ultra|wenyan
Stop: "stop caveman" or "normal mode"

Auto-Clarity: drop caveman for security warnings, irreversible actions, user confused. Resume after.

Boundaries: code/commits/PRs written normal.
