# CanonClaw — MASTER-INDEX (navigation entry point)

> **Deliverable #3** of the KG-Organization pass. The single place to start. From here, reach any
> file's *purpose · owner · graph-neighborhood · why* in ≤3 hops.
> **Generated:** 2026-06-28 · **HEAD:** `fa02a5e` · Companions: [`REPO-TREE.md`](REPO-TREE.md) ·
> [`WHY-LEDGER.md`](WHY-LEDGER.md) *(Phase 3, pending)* · [provenance ledger](2026-06-28-KG-ORGANIZATION-LEDGER.md).

---

## ░ Hop 1 — where do I go?

| I want to… | Go to |
|---|---|
| understand the product code | [REPO-TREE §1 `src/ash-core`](REPO-TREE.md#1-srcash-core--the-product-24-subsystems-109-files) |
| know *why* a unit exists | `WHY-LEDGER.md` (Phase 3) · or `dg why <id>` for decisions |
| see what a change breaks | `code-review-graph` MCP `get_impact_radius_tool` (blast radius) |
| find the decision behind X | §Governance below · `docs/decisions/` · `dg` (Phase 3) |
| live project state / next action | `docs/CONTEXT.md` · `docs/EXECUTION-FRONTIER.md` |
| the rules of working here | `CLAUDE.md` (law) · `docs/SOLO-DEV-OS.md` (workflow) · `AGENTIC_CONTRACT.md` |
| rebuild the graphs | §Build (below) |

---

## ░ Subproject registry

| Subproject | Lang | Path | Status | Graph community |
|---|---|---|---|---|
| **ash-core** (the harness/product) | TS | `src/ash-core/` (24 subsystems) | active | `bash-parser-parse` (src/ash-core) |
| **ash tests** | TS | `tests/ash/` (117) | active | `contract-=>` (tests/ash, 687 nodes) |
| **memory-stack** (memory subsystem) | Py | `memory-stack/` | active, near-standalone | `retrieval-search` (memory-stack/src) |
| **facts pipeline + lint** | TS | `scripts/`, `scripts/lib/` | active | `scripts-keys`, `lib-parse` |
| **tier5 enforcement** | TS | `tests/tier5/`, hooks | active | `tier5-facts` |
| **ai-hub-manager** (LiteLLM hub) | Py | `stack/ai-hub-manager/` | ⚠️ skip-worktree (not on disk in WSL) | *(not graphable here)* |
| **infra / free-inference proxy** | YAML | `infra/litellm/` | active | — |

---

## ░ God-nodes (highest graph degree, test-assertion noise filtered)

From `code-review-graph` (344 files / 2,218 nodes / 19,195 edges). Raw top hubs are `bun:test`
assertions (`expect` 3135, `toBe` 1760, …) — **filtered out**. The real architectural hubs:

| Degree | Node | Why it's central |
|--:|---|---|
| ~1000+ | **`src/ash-core/safety/bash-parser/bashParser.ts`** (advance 323 · mk 236 · peek 204 · nextToken 140 · parseExpansionBody 128) | the gate's bash tokenizer — every shell-payload safety check flows through it |
| 172 | `scripts/check-api-keys.ts::main` | key-presence preflight used across scripts |

> The god-node doubles as the **#1 risk node** — see §Risk. This is the single most load-bearing file
> in the codebase: change it and the safety gate's blast radius is large. Treat edits as risky-refactor
> (Claude Code Pro lane + HITL, per SOLO-DEV-OS routing).

## ░ Communities (Leiden / directory-based)

| Size | Community | Maps to |
|--:|---|---|
| 687 | `contract-=>` | `tests/ash` |
| 414 | `bash-parser-parse` | `src/ash-core` |
| 253 | `tests-returns` | `memory-stack/tests` |
| 226 | `scripts-an` | `tests/scripts` |
| 182 | `retrieval-search` | `memory-stack/src` |
| 72 / 50 | `scripts-keys` / `lib-parse` | `scripts` / `scripts/lib` |
| 49 | `tier5-facts` | `tests/tier5` |

## ░ Critical execution flows

| Criticality | Flow | Size |
|--:|---|---|
| 0.85 | `deriveCapabilities` | 7 nodes / 4 files |
| 0.76 | **`approve`** | 113 nodes / 7 files |
| 0.76 | **`dispatch`** | 114 nodes / 7 files |
| 0.70 | `fetch` | 20 / 6 |

`approve` + `dispatch` are the big multi-file orchestration flows (the Plan-and-Execute gate path).

## ░ Risk / attention (CRG risk_index)

| Risk | Node | Signal |
|--:|---|---|
| 1.00 | `safety/bash-parser/bashParser.ts::nextToken` | 43 callers · security-relevant · god-node |
| 0.85 | `factsheet/semanticConsensus.ts::tokenize` | security-relevant |
| 0.70 | `scripts/check-api-keys.ts::maskSecrets` · `scripts/lib/secretLoader.ts::defaultReadSecret` | secret-handling |

> **Caveat:** CRG marks these "untested," but coverage edges for `bun:test`/TS are under-detected by CRG
> (its flow/coverage detection is strongest on Python). Treat "untested" as *verify-coverage*, not proof
> of a gap. (See ledger §6 — CRG README documents this limitation.)

---

## ░ Governance (decision layer — dg L3 owner)

| ADR | Title | Status |
|---|---|---|
| 0001 | Solo-Dev-OS adoption | Accepted |
| 0002 | Branch strategy | Accepted |
| 0004 | Rotation Gateway ("own the brain, rent the transport") | **Accepted** |
| 0005 | Execution Middleware | **Rejected** (CanonClaw owns no inner loop; `executorPort` is black-box) |
| 0006 | Hashline edit transport | **Rejected** as-written (research-gated, R-A) |
| 0007 | Evidence→.facts promotion | **Superseded by 0008** |
| 0008 | Evidence→.facts promotion (call-site) | **Proposed** — next ratification candidate (task #32) |

Gate: `docs/decisions/ADR-VALIDATION-PROTOCOL.md` + `docs/ADR-RATIFICATION-PROTOCOL.md`. Phase 3 of this
pass will load these into `dg` with supersession links (`0007 --superseded_by--> 0008`) and an orphan scan.

---

## ░ Build / query (graphs are gitignored — rebuild locally)

Scope is fixed by the committed `.code-review-graphignore` (active source only) and `.graphifyignore`
(whole first-party repo, reference + WIP excluded). Both code paths are **AST-only / zero-token**.

```bash
# L1 — code structure / blast-radius (active source; ~27s; MIT; zero-egress)
code-review-graph build
code-review-graph status

# L2 — orientation graph (code AST + free markdown link-graph; --force after scope changes)
graphify update . --no-cluster --force
graphify export callflow-html          # Mermaid architecture page

# L2 why-enrichment (docs⇄code semantics) — REQUIRES a backend (ledger §6 finding I):
#   local: --backend ollama  |  sovereign proxy: OPENAI_BASE_URL=<litellm>  |  --backend claude-cli

# L3 — governance graph (Phase 3) — ALWAYS opt out of telemetry (ledger §6 finding B):
DECISION_GRAPH_NO_TELEMETRY_NO_UPDATES=1 dg init
```

**Tooling:** graphify 0.9.0 · code-review-graph 2.3.6 · repomix 1.15.0 · dg 0.1.3 (all on PATH).
Licenses: graphify/CRG/repomix MIT; dg AGPL-3.0 (internal-CLI use only — never redistribute, keep
`dg serve` loopback). Full validation evidence: [ledger §6](2026-06-28-KG-ORGANIZATION-LEDGER.md).
