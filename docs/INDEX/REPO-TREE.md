# CanonClaw — REPO-TREE (hyper-granular annotated file tree)

> **Deliverable #2** of the KG-Organization pass. Companion to [`MASTER-INDEX.md`](MASTER-INDEX.md)
> (navigation entry point) and the [provenance ledger](2026-06-28-KG-ORGANIZATION-LEDGER.md).
> **Generated:** 2026-06-28 · **HEAD:** `fa02a5e` · **Scope basis:** `git ls-files` (2,826 tracked) +
> code-review-graph build (344 on-disk active-source files) + graphify (6,662 nodes incl. doc-link graph).
>
> **Reading rule (Phase-3 prioritization):** the 2,088-file `docs/` tree and the 96k-file vendored
> reference corpus are **collapsed** here — they are navigated by graph hub/community, not brute-forced.
> Annotations carry *purpose · owner-tool · graph presence*. Graph artifacts themselves are gitignored
> (regenerable); rebuild with the commands in MASTER-INDEX §Build.

---

## 0. Top-level map (tracked-file counts + scope routing)

| Path | Tracked | Kind | CRG (L1) | Graphify (L2) | dg (L3) | Notes |
|---|--:|---|:--:|:--:|:--:|---|
| `src/` | 109 | active source (TS) | ✅ | ✅ | — | the product — `ash-core` (24 subsystems) |
| `tests/` | 157 | active source (TS) | ✅ | ✅ | — | `bun:test`; ash 117 · scripts 30 · tier5 5 · _helpers 5 |
| `stack/` | 104 | active source ⚠️ | ⛔* | ⛔* | — | **skip-worktree** — in git/HEAD, NOT on disk in WSL (see §5) |
| `memory-stack/` | 71 | active source (Py) | ✅ | ✅ | — | standalone memory subsystem (own pyproject/uv.lock/compose) |
| `scripts/` | 39 | active source (TS) | ✅ | ✅ | — | facts pipeline, lint rules, tdd-guard shim, hooks installer |
| `infra/` | 2 | config | ✅ | ✅ | — | `litellm/litellm-config.yaml` (the free-inference proxy) |
| `docs/` | 2,088 | docs + reference | ⛔ | ✅(gov) | ✅(decisions) | governance + specs + **claw-research** (1,952, collapsed §4) |
| `openspec/` | 4 | governance | ⛔ | ✅ | (candidate) | OpenSpec change/spec layer |
| `.claude/` | 19 | tooling/hooks | ⛔ | ✅ | — | hooks (protect-facts, tdd-guard, post-tool, stop) + commands |
| `.github/` | 11 | CI | ⛔ | ✅ | — | workflows (ci, promote-facts, code-review-graph) |
| `.agents/` | 8 | agent skills | ⛔ | ✅ | — | cross-framework agent skill files |
| `papers/` | 65 | research/generated | ⛔ | ⛔ | — | Paper2Code outputs (regenerable) |
| `design-extract-output/` | 66 | generated | ⛔ | ⛔ | — | design-extract artifacts |
| `newpaltz-models/` | 4 | WIP ⚠️ | ⛔ | ⛔ | — | OpenWebUI WIP — **carries a token file**; excluded everywhere |
| `deploy/` | 3 | config | ⛔ | (kept) | — | tiny deploy config |
| *(root files)* | ~40 | mixed | partial | ✅ | — | `CLAUDE.md`, `AGENTS.md`, `*.facts`, primers, configs |

\* `stack/` is excluded **only because it is not on disk** in this checkout (skip-worktree), not by policy.
On a checkout where it is materialized it is active source (CRG+Graphify) — it is **not** in the ignore files.

**Untracked-but-on-disk dirs deliberately kept OUT of every graph** (filesystem-walk hazard for Graphify):
`tools/` (412 on-disk, vendored bins), `dashboard-ui/` (5,422), `perplexity-space-staging/` (50),
`newpaltz-models/`, `.venv/`, `node_modules/`. See ledger §9.

---

## 1. `src/ash-core/` — the product (24 subsystems, 109 files)

Entry: `src/ash-core/index.ts`. The **architectural god-node** of the whole repo is
`safety/bash-parser/bashParser.ts` (highest graph degree + #1 risk node — see MASTER-INDEX §God-nodes).

| Subsystem | Files | Purpose (one line) |
|---|--:|---|
| `factsheet/` | 19 | the Agentic Fact Sheet — spec→code→test provenance + anti-hallucination layers (the IP) |
| `safety/` | 11 | **bash-parser** (god-node) + payload safety; the gate's tokenizer/analyzer |
| `contract/` | 9 | AGENTIC_CONTRACT enforcement surface |
| `orchestration/` | 8 | Plan-and-Execute loop glue (`approve`/`dispatch` flows live here) |
| `auth/` | 7 | JWE dual-token identity anchor |
| `executor/` | 6 | `executorPort.ts` black-box `run()→{ok,diff,output}` (no owned inner loop — ADR-0005) |
| `sandbox/` | 5 | OS isolation / sandbox boundary |
| `memory/` | 5 | in-core memory surface (distinct from `memory-stack/`) |
| `inference/` | 5 | inference port (free-inference proxy adapter) |
| `ko/` | 4 | KO Compiler |
| `isolation/` | 4 | zero-residue isolation |
| `elasticity/` | 4 | Dynamic Hardware Elasticity / Flex-MoE budget pruning |
| `audit/` | 4 | tamper-evident audit chain |
| `watchdog/` | 3 | runaway-loop / resource watchdog |
| `dwm/` | 3 | DWM POPCOUNT memory |
| `claims/` | 3 | claim verification |
| `vault/` | 2 | secret vault (schema-guarded) |
| *(single-file)* | 7 | `action-normalize` · `command-specs` · `path-resolution` · `prompt-sanitization` · `security` · `skill-schema` · `template-eval` |

---

## 2. `tests/` (157) · `scripts/` (39) · `memory-stack/` (71)

**`tests/`** — `bun:test` only. `ash/` (117) mirrors `src/ash-core`; `scripts/` (30) covers the facts
pipeline; `tier5/` (5) the GoldenClaw enforcement; `_helpers/` (5) shared fixtures. (Test-assertion
symbols `expect/toBe/...` dominate raw graph degree — filtered out of god-node ranking in MASTER-INDEX.)

**`scripts/`** — `lib/` (15) = facts stage/promote/demote + secretLoader + helpers; `eslint-rules/` (2);
plus `test-quality-lint.ts`, `spec-staging-lint.ts`, `tdd-guard-bun-reporter.ts` (the Phase-5 shim),
`run-contextlint.ts`, `openspec-to-facts.sh`, `install_hooks.ts`, `paper2code_*`.

**`memory-stack/`** — a near-standalone **Python** subsystem (own `pyproject.toml`/`uv.lock`/
`docker-compose.yml`): `src/` (33, the `retrieval-search` community), `tests/` (31), `scripts/` (2),
`bench_ingest.py`, `demo_recall.py`.

---

## 3. Governance & process (dg L3 owns; Graphify L2 mirrors; CRG never)

| Path | Role |
|---|---|
| `docs/decisions/ADR-0001…0008` | the decision ledger — see MASTER-INDEX §Governance for status (0004 Accepted · 0005/0006 Rejected · 0007→0008) |
| `docs/decisions/ADR-VALIDATION-PROTOCOL.md` · `RATIFICATION-2026-06-28-*.md` | the ratification gate + its record |
| `docs/CONTEXT.md` · `docs/EXECUTION-FRONTIER.md` · `docs/SOLO-DEV-OS.md` · `docs/ARCHITECTURE.md` | live state · action queue · workflow law · invariants |
| `openspec/` | pre-implementation spec layer (OpenSpec ↔ .facts protocol, CLAUDE.md §13) |
| `.facts` / `.facts.staging` | authoritative ledger (read-only; never in any graph; bespoke emitter is Phase-4 proposal) |
| `CLAUDE.md` · `AGENTS.md` · `AGENTIC_CONTRACT.md` | project law · facts workflow · per-phase contract |

---

## 4. `docs/claw-research/` — vendored reference corpus (COLLAPSED — 96,749 on-disk source files)

**Never in CRG blast-radius. Indexed only as Repomix skills / a separate Graphify community.**
Mostly **untracked** working copies; only `Claude-Code/` (1,943) is tracked. Composition:
`.ts` 51,657 · `.js` 37,342 · `.py` 3,588 · `.tsx` 2,859 · `.go` 835 · `.swift` 690 · `.rs` 468 …

Vendored sub-repos: `Claude-Code/` (tracked), `crush/`, `openclaw/`, `little-coder/`, `hermes-agent/`,
`hermes-agent-self-evolution/`, `free-llm-gateway/`, `kame-api-engine/`, `openrouter-mcp/`,
`oss-harness/` (gitignored), `datamotion_repos/`, `master_harness_dna/`. Plus synthesis KBs/dossiers
(`*_KNOWLEDGE_BASE.md`, `AGENTIC-HARNESS-RESEARCH-DOSSIER.md`, `MASSIVE_OPENCLAW_DECONSTRUCTION.md`, …)
— these `.md` are the genuine "why" sources, but excluded from the main orientation graph (heavy; need a
backend). Route via `repomix --compress --skill-generate <name> --skill-output docs/INDEX/ref-skills/`.

---

## 5. Working-tree integrity findings (surfaced, not "fixed")

- **`stack/` is skip-worktree** — all 104 files marked `S` in `git ls-files -v` (vs `src/` = `H`). Tracked
  in HEAD, absent on disk in this WSL checkout, and `git status` reports clean. The ai-hub-manager
  FastAPI backend + litellm/pipelines/searxng configs therefore cannot be graphed here. *Operator note:
  confirm this is the intended dual-env (Windows-primary) arrangement, not a stale skip bit.*
- **Root-level junk artifacts** (botched Windows-path writes) pollute a filesystem walk and should be
  cleaned (out of scope this pass — not created here): `C:PROJECTSLoom-DevCanonClawsrcash-core…security-extract.ts`,
  `.facts.staging_file.md`, `".contextlintrc -yml_file.md"`, `"C:\\Users\\…gateway.log"`, `"C:\\tmp\\…gateway.err.log"`.
- **Secret-bearing untracked dirs** excluded from graphs: `newpaltz-models/OpenWebUIToken.txt`,
  `PerplexityWebTokens.md`. (Graph artifacts are also gitignored, so nothing leaks via commit.)
