# Knowledge-Graph routing reference (for agents)

> **When to reach for which graph instead of grepping.** Produced by the KG-Organization pass
> (2026-06-28). Entry point for humans = [`docs/INDEX/MASTER-INDEX.md`](../INDEX/MASTER-INDEX.md);
> WHY = [`docs/INDEX/WHY-LEDGER.md`](../INDEX/WHY-LEDGER.md); evidence/decisions =
> [`docs/INDEX/2026-06-28-KG-ORGANIZATION-LEDGER.md`](../INDEX/2026-06-28-KG-ORGANIZATION-LEDGER.md).

## Route by question type

| Your question | Use | Why this one |
|---|---|---|
| "What breaks if I change X?" (blast radius, callers/tests/impact) | **code-review-graph** (MCP `get_impact_radius_tool` / `query_graph_tool`) | git-tracked active source only; precise impact edges |
| "How is this codebase shaped? where does auth meet the gate?" (orientation) | **Graphify** (`graphify query "…"`) | whole first-party repo incl. doc-link graph |
| "*Why* does X exist in this shape?" | **WHY-LEDGER** first; then `graphify query` once the why-graph is backend-enriched | architectural basis, not implementation commentary |
| "What decision governs X? what supersedes what?" | `docs/decisions/ADR-*` + **dg** (`dg why/impact`, once adopted) | governance lifecycle / supersession |
| "Pull a reference repo's mechanism into context" | **Repomix** (`repomix --compress`; `--skill-generate … --skill-output docs/INDEX/ref-skills/`) | the 96k-file vendored corpus is never in the code graphs |
| One-hop "where is symbol Y" | plain `rg` / Glob | graphs win on multi-hop, grep wins on one-hop |

## The four graphs (scope + cost)

| Layer | Tool | Indexes | Cost | Egress |
|---|---|---|---|---|
| L1 structure | code-review-graph 2.3.6 (MIT) | active source (`.code-review-graphignore`) | AST, ~27s | none |
| L2 orientation/why | graphify 0.9.0 (MIT) | first-party code + docs (`.graphifyignore`) | code=AST(free); **docs why=LLM backend** | none (telemetry-free) |
| L3 governance | dg 0.1.3 (AGPL-3.0) | `docs/decisions/` | fast | ⚠️ telemetry unless `DECISION_GRAPH_NO_TELEMETRY_NO_UPDATES=1` |
| glue | repomix 1.15.0 (MIT) | any scope, on demand | fast | none |

## Build / refresh (graphs are gitignored — regenerate locally)

```bash
code-review-graph build                       # L1 (free, zero-egress)
graphify update . --no-cluster --force        # L2 code + free markdown link-graph
graphify export callflow-html                 # Mermaid architecture page
# L2 why-enrichment (docs⇄code semantics) — backend-gated; chosen path = LOCAL Ollama/LM Studio:
graphify extract . --backend ollama           # OLLAMA_BASE_URL / OLLAMA_MODEL (8GB-VRAM sovereign)
DECISION_GRAPH_NO_TELEMETRY_NO_UPDATES=1 dg <cmd>   # L3 (always opt out)
```

Hard rules (from the pass): reference code (`docs/claw-research/**`) is **never** in CRG blast-radius;
governance MD routes **L3→L2, never CRG**; `dg` always runs with the telemetry opt-out; Repomix ref-skills
always use `--skill-output` (never the active `.claude/skills/`).

---

## Build-gated proposals (OPERATOR DECISION required — NOT built this pass)

These are **candidates**, mirrored as `OPERATOR_GATED` items in
[`EXECUTION-FRONTIER.md`](../EXECUTION-FRONTIER.md). Each respects every invariant
(`.facts` read-only, no Husky, no source edits without authorization).

### P-1 · `.facts` provenance emitter (~120-line, READ-ONLY)
- **What:** a small script that *reads* `.facts` / `.facts.staging` and emits the spec→code→test→evidence
  DAG as a graph (JSON the L2 graph can union, or a standalone view). **Never writes** `.facts`.
- **Why:** the Fact Sheet is the DOMAIN/IP (WHY-LEDGER WR-2) but is invisible to the code graphs (it's
  excluded everywhere). An emitter makes provenance *queryable* alongside structure — "which test proves
  this `@implemented` fact, and what spec is it from?"
- **Gate (O-3):** it is **source work** (`scripts/`), so it waits behind the docs-only phase + operator
  build authorization. Must use only the sanctioned readers; the `protect-facts` hook still guards writes.
  *(Canonical gate map: O-1 = dg adoption · O-2 = Ollama why-backend · **O-3 = P-1/P-2 build** · O-4 = `stack/` skip-worktree.)*
- **DONE_WHEN:** read-only script emits a valid provenance graph for ≥1 fact cluster; zero `.facts` writes
  (verified by the hook staying silent); output unioned into the L2 graph or rendered standalone.

### P-2 · graph-refresh git hooks (`post-commit` / `post-checkout`)
- **What:** plain `.git/hooks/post-commit` + `post-checkout` (installed via the existing
  `scripts/install_hooks.ts` pattern) that run `code-review-graph update` + `graphify update . --no-cluster`
  incrementally after commits/checkouts. PID/resource-guarded; AST-only (zero-token) for code.
- **Why:** keeps the gitignored graphs fresh without a per-turn hook. Slots are **free** (ledger §3.2:
  `post-commit`/`post-checkout` unused).
- **Constraints:** **NO Husky** (it hijacks `core.hooksPath` and disables the audit chain). The doc
  why-layer is **not** refreshed automatically (backend-gated); only code AST. Must not slow commits
  perceptibly (background/guarded).
- **DONE_WHEN:** committing changes incrementally refreshes both graphs in the background; the commit-msg
  hotfix-audit chain still fires; no Husky; no measurable commit-time regression.

> Both are reversible and additive. Adopting `dg` (decision O-1, currently **propose-only**) is a third
> gated candidate — see WHY-LEDGER §Governance (note: `dg init` collides with `docs/decisions/`).
