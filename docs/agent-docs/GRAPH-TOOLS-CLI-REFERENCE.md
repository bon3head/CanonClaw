# Graph Tools CLI Reference (code-review-graph + graphify)

**Canonical, verified command surface** for the two knowledge-graph CLIs agents use in this repo. Captured live 2026-07-07 from `--help` (crg 2.3.6, graphify 0.9.0). This is the authority — if a brief or plan tells you a different subcommand, trust this file and re-check `--help`.

**Load-bearing correction:** there is **no `code-review-graph blast-radius`** and **no `graphify analyze`** subcommand. Those appear in older briefs and are wrong. Blast-radius is a *concept* delivered by `detect-changes` (crg) and `affected` (graphify), not a verb.

---

## code-review-graph (persistent SQLite graph; blast-radius, impact, review context)

Preflight proof: `code-review-graph --version`

| Command | What it does | Agent use |
|---|---|---|
| `detect-changes [--base BASE] [--brief]` | **Read-only** change-impact vs existing graph: risk score, affected flows, test gaps, review priorities. Does NOT re-parse. | The blast-radius answer. Default base `HEAD~1`; pass `--base <sha>` for a range. `--brief` = risk + token-savings panel instead of full JSON. |
| `update [--base BASE] [--brief]` | Re-parse **changed** files into the graph, then optional impact. | Run after edits so new/changed code is in the graph. `--brief` refreshes graph AND prints impact in one shot. |
| `build [--skip-flows] [--skip-postprocess]` | Full re-parse of all files. | Use when the graph is stale, a new language was added, or Python functions aren't showing up. |
| `status` | Graph statistics (node/edge/file counts). | Confirm the graph is populated and current. |
| `visualize [--format html\|graphml\|cypher\|obsidian\|svg] [--mode auto\|full\|community\|file] [--serve]` | Export/serve a graph view. | `--format obsidian` for notes; `--serve` opens localhost:8765. |
| `wiki [--force]` | Markdown wiki from community structure. | Broad architecture orientation. |
| `serve --http` / `mcp` | Start the MCP server (the `detect_changes`/`query_graph`/`semantic_search_nodes`/`get_impact_radius` MCP tools in CLAUDE.md come from here). | Prefer the MCP tools in-session; use CLI for scripts/CI. |
| `postprocess` / `embed` / `watch` / `daemon` / `eval` | flows+communities+FTS / vector embeddings / auto-update / multi-repo watch / benchmarks. | Maintenance + multi-repo; rarely needed inline. |

## graphify (AST+semantic knowledge graph; default `graphify-out/graph.json`)

Preflight proof: `graphify --version`

| Command | What it does | Agent use |
|---|---|---|
| `query "<question>" [--budget N] [--dfs] [--context C]` | BFS (or DFS) traversal of the graph answering a question. | Primary orientation query. `--budget` caps output tokens (default 2000). |
| `affected "X" [--depth N] [--relation R]` | Reverse traversal: nodes impacted by X. | graphify's blast-radius equivalent. |
| `explain "X"` | Plain-language explanation of a node + its neighbors. | Understand one symbol/module fast. |
| `path "A" "B"` | Shortest path between two nodes. | Trace how two pieces connect. |
| `update <path>` | Re-extract code files into the graph, **AST-only, no LLM/API cost**. | Run after code edits to keep the graph current cheaply. |
| `extract <path> [--mode deep] [--backend B]` | Full AST + semantic (LLM) extraction. | Use to **enrich Python coverage** (see caveat) or first-time build; `--mode deep` = aggressive inferred edges. |
| `tree` / `export callflow-html` | Collapsible-tree HTML / Mermaid call-flow HTML. | Visual architecture. |
| `diagnose multigraph [--json]` | Report same-endpoint edge-collapse risk. | Graph-quality check. |
| `reflect` / `save-result` | Aggregate work-memory outcomes / save a Q&A to the feedback loop. | Long-run graph feedback. |

---

## Caveats agents must know (each cost a session once)

- **graphify is TS-centric.** Python modules (`infra/litellm/*.py`) are graph-thin — a `query`/`affected` may return no node. Fall back to source-read, or run `graphify extract infra/litellm --mode deep` to enrich. Record the abstention; don't treat "no node" as "no code."
- **crg `detect-changes` may report 0 changed functions on a Python-only diff** — the Python tree-sitter nodes may be absent. A `risk_score: 0.00` on Python-only changes is a floor, not a proof of zero blast radius. Run `build` if Python coverage is needed.
- Both graphs **auto-update via git/PreToolUse hooks** in this repo; `graphify update .` and `code-review-graph update` are the manual refreshers (AST-only, no API cost).
- The repo enforces a PreToolUse hook: run `graphify query`/`explain`/`path` (or `code-review-graph detect-changes`) to orient **before** grep/Read of source; raw reads are for modifying/debugging specific known lines.

**Related:** `CLAUDE.md` §"MCP Tools" (in-session graph tools) + §9 (operating patterns); `docs/agent-docs/M3 + M4 Documentation & Context Research Brief.md` (uses these in the review flow); `docs/agent-docs/opus-to-fable-behavioral-governor.md` G2 (preflight + doc-drift).
