# CANONCLAW RESUME — POST KG-ORGANIZATION PASS
**Compact resume prompt · 2026-06-28 · Branch: feature/tier5-agent-integration**

> *Provenance: authored in-session 2026-06-28 at the close of the KG-Organization pass;
> materialized to disk + codified into the organized system (CONTEXT / EXECUTION-FRONTIER /
> KG ledger §9) on 2026-06-29. Operator gate decisions recorded this materialization pass:
> O-2 backend = local Ollama (confirmed); O-4 = pull `stack/` from laptop via Tailscale
> SSH/file-sync (planned, in progress); O-1 = name conflicts may be altered during migration.*

Resume the CanonClaw session from the exact close of the KG-Organization pass.
Do **not** restart research. Do **not** re-run any completed phase.
Treat this document as authoritative working memory.
Repository artifacts supersede this prompt where they conflict.

---

## 1. Completed Work — Do Not Repeat

The KG-Organization pass (Phases 0–4) is **COMPLETE**. 7 deliverables, 5 commits
(`7173d70 → 760ab5b`), working tree clean, not pushed.

| Phase | Deliverable | Commit |
|---|---|---|
| 0 | Provenance ledger opened + 4 KG tools installed on PATH | `7173d70` |
| 1 | Assumption validation (2 contradictions overturned, evidence-grounded) | `fa02a5e` |
| 2 | `.graphifyignore` + `.code-review-graphignore` + scoped graphs + `REPO-TREE.md` + `MASTER-INDEX.md` | `d0b1753` |
| 3 | `WHY-LEDGER.md` (architectural provenance, grounded) + `dg` model | `9f5869d` |
| 4 | `docs/agent/knowledge-graph.md` routing ref + P-1/P-2 proposals + `CLAUDE.md`/`AGENTS.md` §9 pointers | `760ab5b` |

**Graph state (built, gitignored as regenerable):**
- CRG: 344 files / ~2200 nodes / 19k edges — active source only, zero leak from `docs/` or `claw-research/`
- Graphify: 6662 nodes including a free markdown link-graph
- God-node (highest connectivity AND #1 risk): `src/ash-core/safety/bash-parser/bashParser.ts`

**Findings that overturned the integration plan (all evidence-backed, ≥2 sources for majors):**
- `dg` is **not** zero-egress → telemetry opt-out is mandated before any `dg init`
- `graphify update` is zero-token for code only — the docs/why-layer requires a backend; operator chose **local Ollama**
- CRG allowlist ignore syntax does not work empirically → denylist used instead
- `dg init` collides with existing `docs/decisions/` → `dg` remains propose-only; no in-repo workspace created
- `stack/` (`ai-hub-manager`) is **skip-worktree** — in HEAD, not on WSL disk → ungraphable in this environment
- Root junk and secret-bearing untracked dirs were flagged and excluded from all graphs

**Autonomous decisions applied this pass (no operator input required):**
- Phase 3 proceeded autonomously per the launch prompt's authorization
- `dg` = propose-only (no workspace created due to collision)
- Why-layer backend = local Ollama (documented in ledger, not yet wired)

---

## 2. Active Operator Gates — All Four, Fully Encoded

Nothing autonomous remains. Every residual item is operator-gated. Do not work around
any of these without explicit operator instruction. All four are mirrored as
`OPERATOR_GATED` entries in [`docs/EXECUTION-FRONTIER.md`](../EXECUTION-FRONTIER.md).

---

### Gate O-1 — Adopt `dg` as the governance ontology tool

**Status:** OPERATOR_GATED — decision pending.

**The decision:** Whether to formally adopt Decision Graph (`dg`) for L3 governance
(ADR lifecycle, Execution Frontier items, operator-gating records, supersession links).

**The collision that blocks autonomous adoption:** `dg init` expects to own a decisions
directory. The existing `docs/decisions/` already contains ADR-0001…0008, the ratification
protocol, and OC records — all as plain Markdown. Running `dg init` there without planning
the migration risks overwriting or conflicting with the existing frontmatter conventions.

**Two resolution paths (operator picks one):**
1. **Migrate in place:** add `dg`-compatible YAML frontmatter to existing ADRs + the
   collision config, link `ADR-0007 superseded_by ADR-0008`, etc. Low disruption.
2. **Relocate:** move the decisions dir to a new path (e.g. `docs/dg-decisions/`) to give
   `dg` a clean workspace, and symlink or cross-reference from `docs/decisions/`.

**Name conflict note (operator confirmed 2026-06-29):** if names conflict during the
migration, they **can be altered** — the data is what matters, not the filenames.

**What `dg` unlocks:** `dg why <id>` (trace why something exists), `dg impact <id>`
(governance blast-radius), `dg context` (LLM context extraction from decision graph),
`dg serve` (local dashboard). These are the answers to "why does this architecture exist"
that no other layer provides.

**Telemetry invariant (mandatory regardless of path chosen):** before `dg init` runs,
set `DECISION_GRAPH_NO_TELEMETRY_NO_UPDATES=1` and record it in the ledger. `dg` is not
zero-egress — this was a Phase 1 contradiction finding.

**DONE_WHEN (O-1):** operator picks a resolution path → session runs `dg init` against
the chosen dir → frontmatter added to ADR-0001…0008 → `dg list` shows all records →
`dg why ADR-0008` returns the supersession lineage → ledger updated with the decision.

---

### Gate O-2 — Wire local Ollama to Graphify's why-layer

**Status:** OPERATOR_GATED — backend **confirmed (local Ollama)**; infrastructure dependency on `stack/` (O-4).

**The problem:** `graphify update .` runs zero-token for code (pure AST via tree-sitter,
no API call). For the docs/why-layer — meaning `.md`, `.txt`, ADRs, ledgers, research
docs — Graphify needs an LLM backend to extract semantic nodes and rationale links. Without
a backend, the docs community of Graphify's 6662-node graph has no semantic edges, only
structural links.

**What was decided:** the `docs/` why-extraction runs against **local Ollama**, preserving
zero-egress and the free-API-first posture. This was documented in the ledger but not
executed because Ollama is a laptop-side service (lives in `stack/` — see O-4).

**Dependency on stack/ and laptop:** `stack/` (`ai-hub-manager`) is skip-worktree in WSL —
it holds the Ollama+LiteLLM inference infrastructure. The operator plans to pull `stack/`
from the laptop via SSH/file-syncing (O-4). Once `stack/` is present in WSL:

```bash
# Wire Ollama to Graphify's doc extraction (run from repo root, after stack/ lands):
OLLAMA_BASE_URL=http://localhost:11434 graphify extract ./docs --backend ollama --no-cluster
# Then rebuild the full graph to merge code + docs communities:
graphify update . --no-viz
```

**DONE_WHEN (O-2):** `stack/` present in WSL (via SSH sync or git checkout) → Ollama
service confirmed running → `graphify extract ./docs --backend ollama` completes without
error → `graphify update .` merges code + doc communities → updated `GRAPH_REPORT.md`
shows docs nodes with semantic edges → ledger updated.

---

### Gate O-3 — Authorize P-1 (read-only `.facts` emitter) and P-2 (refresh hooks)

**Status:** OPERATOR_GATED in EXECUTION-FRONTIER, with written DONE_WHEN criteria.

**What these are:** two build-gated proposals written in Phase 4 (`760ab5b`) and
registered in the Execution Frontier. They are docs-only proposals right now — no
source code written, no hooks installed.

**P-1 — Read-only `.facts` → graph emitter**

A ~100–150 line Bun/TS script in `scripts/` that reads `.facts` (never writes — the
`protect-facts.sh` hook blocks any write regardless) and emits graph nodes:

```
(Fact {id, label, maturity:'implemented'|'spec', canonical:bool, subproject})
  -[:VERIFIED_BY]-> (TestCommand)
  -[:COVERS]->      (TestFile {sha})
  -[:BUNDLED_IN]->  (Evidence {bundle_hash, promoted_by, promoted_at})
(Fact) -[:CLAIMED_BY]-> (ADR)
```

`canonical = (green_evidence_sha present) AND (promoted_by == CI-bot identity)`.
Output is a read-only graph file consumed by Graphify's merge-graphs command — making
`.facts` queryable ("show all `spec` facts in SP3 with no test file", "which ADR claims
this fact?") without ever touching the ledger.

**Why it is build-gated:** it touches `scripts/` (source work). The docs-only phase
boundary and the ADR-0008 build preconditions (`facts:unstage`, `facts:sync`) apply.
This cannot be built until operator authorizes source work and the preconditions land.

**P-2 — Graph refresh hooks (post-commit / post-checkout)**

Two plain `.git/hooks/` scripts (no Husky — the no-Husky invariant is hard) that run
after commits and checkouts:
- `post-commit`: runs `code-review-graph build --incremental` (~2s on this corpus)
  and `graphify update . --no-viz` (AST-only, zero-token for code)
- `post-checkout`: same, with a branch-change guard

Both include PID + `_resources_ok` guards (from the measured integration recipe) so
they never block the terminal. The existing `pre-commit` and `commit-msg` hooks are
unchanged — `post-*` slots were confirmed free in Phase 1.

**Why it is build-gated:** writing to `.git/hooks/` is not a source edit, but it
touches the hook chain that governs the audit trail. The integration plan classified
this as requiring operator authorization, consistent with the audit-chain governance.

**DONE_WHEN (O-3):** operator explicitly authorizes P-1 and/or P-2 → session drafts
the ADR or Frontier candidate to a full specification (if operator wants an ADR gate)
OR proceeds directly to build if operator waives the ADR → TDD red-first for P-1
(test that emitter reads `.facts` and produces correct graph nodes, never writes) →
implement → promote to `.facts` via normal `facts:stage` / CI path → P-2 hooks written
as thin shims → `code-review-graph build --incremental` confirmed < 2s → ledger
updated with both deployments.

---

### Gate O-4 — Confirm `stack/` skip-worktree arrangement

**Status:** OPERATOR_GATED — operator **intends to pull `stack/` from laptop via Tailscale SSH/file-sync** (in progress 2026-06-29).

**The situation:** `stack/` (`ai-hub-manager` — FastAPI + Vue 3 control plane, Ollama
inference gateway, LiteLLM, memory-stack) is in HEAD on `feature/tier5-agent-integration`
but is skip-worktree in WSL. It is present in full on the laptop (`stage3-hub-manager`
branch, `/var/home/justin/…/Misc/LinkedInAntonio(GoldenClaw-ASH)`).

This means: the WSL environment (the primary development environment for CanonClaw
core) currently cannot graph, test, or run `stack/`. CRG excluded it; Graphify could
not read it; the `.facts` ledger entries for the hub-manager (phases 1–10 in the
facts ledger) are untestable from WSL.

**The operator's stated intent:** pull `stack/` from laptop via SSH/file syncing. Once
it lands in WSL, it becomes graphable (Graphify community), testable (Python suite
via `uv run pytest`), and eligible for Ollama wiring (Gate O-2).

**What needs confirmation:**
1. Is the skip-worktree arrangement intentional (dual-env: laptop for stack/, WSL for
   CanonClaw core) or a migration artifact?
2. Should `stack/` land in WSL as a full checkout, or as a synced working copy?
3. After sync: should CRG index `stack/` as a separate community, or keep it excluded?
   (Recommendation: separate Graphify community, CRG excluded — reference code posture.)

**DONE_WHEN (O-4):** operator confirms the intent and the sync method → if syncing:
`stack/` lands in WSL via `tailscale ssh` file transfer or `git worktree` → `uv run
pytest stack/ai-hub-manager/tests/backend -q` passes → `graphify update ./stack`
produces a `stack/` community → Gate O-2 can proceed → ledger updated.

---

## 3. Canonical Navigation (post-pass)

Future sessions reach the full knowledge system via:

```
CLAUDE.md §9  →  docs/INDEX/MASTER-INDEX.md
                  docs/agent/knowledge-graph.md   (routing ladder)
                  docs/INDEX/REPO-TREE.md          (annotated file tree)
                  docs/INDEX/WHY-LEDGER.md         (architectural provenance)
                  docs/INDEX/2026-06-28-KG-ORGANIZATION-LEDGER.md  (durable record)
```

**Query routing (corrected for CanonClaw — do not use the stock recipe):**

| Query type | Tool | Notes |
|---|---|---|
| Symbol / caller / blast-radius | CRG `semantic_search` / `get_impact_radius` | Active source only |
| Neighborhood / "the why" / onboarding | `graphify query \| path \| explain` | Whole repo incl. MD |
| ADR lifecycle / frontier item / gating | `dg why \| dg impact \| dg context` | After O-1 resolved |
| Is fact F implemented? | `.facts` ledger (file 09) — never infer from code | Ground truth |
| Governance MD (decisions, ledgers) | L3 first, then L2 — **never skipped, never grepped** | Key CRG correction |
| Reference code (claw-research/) | Repomix skill or Graphify community — never CRG | No blast-radius |
| Literal string / config value | grep with `--graph-tried` flag | Last resort |

---

## 4. Hard Invariants (carry forward always)

- **No source edits** until operator authorizes build work.
- **Never touch `.facts` / `.facts.staging` directly** — `protect-facts.sh` blocks it; the discipline is non-negotiable regardless.
- **No Husky** — plain `.git/hooks/` only.
- **No `git add -A` / `git add .`** — stage explicit file lists.
- **No `git push`** without fresh operator authorization. **No `--no-verify`.**
- **Do not relax TDD Guard.** Do not attempt the WSL2 bun-shim fix (out of scope).
- **Do not reopen settled ADRs** (0005 Rejected, 0006 Rejected, 0007 Superseded by 0008) without stronger contradictory evidence.
- One phase = one conventional commit. Co-Authored-By = current session model.

---

## 5. Active Execution Frontier (from repo — do not override with this summary)

Read `docs/EXECUTION-FRONTIER.md` for the authoritative current state. This is the
summary as of the KG-Organization pass close:

- `EXECUTE_NOW`: empty (intended convergence point)
- `OPERATOR_GATED`: Ratify ADR-0008 (next OC-1) · Owned-runtime SP4 ADR (write when SP4 opens) · Provenance-audit arc resume · Rotation-gateway build S0+ · Gates O-1/O-2/O-3/O-4 above
- `WAITING`: OpenSpec proposal for ADR-0008 (waiting on ratification) · ADR-0008 build preconditions `facts:unstage` + `facts:sync` (build-gated source work)
- `RESEARCH_DEPENDENCY`: R-A hashline spike (5 failure modes on CanonClaw corpus)

**Next autonomous work** does not exist. The next human action is to resolve one or more
of the four operator gates above and hand control back to the session.

---

## 6. Resume Instruction

Read the authoritative inputs in this order before taking any action:

1. `docs/CONTEXT.md` — live project state
2. `docs/EXECUTION-FRONTIER.md` — the action queue (supersedes this summary)
3. `docs/INDEX/MASTER-INDEX.md` — repo navigation
4. `docs/agent/knowledge-graph.md` — routing ladder
5. `docs/INDEX/2026-06-28-KG-ORGANIZATION-LEDGER.md` — the durable pass record

Then restate, in your own words, the four operator gates and which one (if any) the
operator has indicated they want to address in this session.

Use `sequentialthinking` for any non-trivial decision.
Append to the provenance ledger for any finding or decision made this session.
Do not begin implementation until an operator gate explicitly authorizes it.
