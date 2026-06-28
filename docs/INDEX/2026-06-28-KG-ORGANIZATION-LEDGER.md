# CanonClaw — Knowledge-Graph Organization & Provenance-Index Pass — LEDGER + RESUME STATE

> **This file is two things at once (by design, to avoid doc proliferation):**
> 1. **Deliverable #1** of the KG-Organization pass — the append-only **provenance ledger**.
> 2. The **session leave-off / resume primer** — read this FIRST next session.
>
> **Pass status:** Phase 0 done · install pass done · Phase 1 partially done · Phases 2–4 NOT started.
> **Date opened:** 2026-06-28 · **Session model:** Claude Opus 4.8 · **Branch:** `feature/tier5-agent-integration` · **HEAD at open:** `65899db`.
> **Paused at:** ~95% session limit, immediately after the four KG tools were installed + smoke-tested.

---

## ░ 0. RESUME IN 60 SECONDS (next session: start here)

**What this pass is:** a **validation + organization** pass (NOT implementation) that stands up a
centralized knowledge system over CanonClaw — layered graphs + a hyper-granular file-tree index —
whose defining output is the **WHY** behind every architecturally-significant unit, traced to the
spec/research that justified it.

**What already happened this session (full detail in §3):**
1. Read the authoritative inputs (integration plan, CONTEXT, FRONTIER, SOLO-DEV-OS, decisions/, ADR-0006/7/8).
2. Ran the Phase-0 **fingerprint**: all 4 KG tools were absent; runtimes (uv/cargo/python3.12/node22/npm/bun) present; `post-commit`/`post-checkout` git slots free.
3. Started a sequentialthinking council (install-now vs defer). **Operator interrupted with an explicit
   INSTALL STRATEGY → install all four now.** Council question resolved by operator fiat.
4. **Install pass COMPLETE** — all four tools on PATH, smoke-tested (§4). This answers the single most
   important Phase-1 sub-question: *"do they install and run in this WSL2/Bun env?"* → **YES, all four.**

**The single next action (operator's stated resume point):**
> Resume **Phase 1 (finish assumption validation)** + **Phase 2 (scope config + ignore files + first graph builds)**.

**Exact next commands the operator pre-authorized for Phase 2 (do these, in order, after finishing Phase-1 validation §6):**
```bash
# Phase 2a — scope: write per-tool ignore files BEFORE any build (reference repos out of blast-radius)
#   .graphifyignore           (exclude node_modules/dist; include docs/** + src/**; reference folders separate)
#   .code-review-graphignore  (exclude docs-only + ALL reference folders → CRG = active source only)
# Phase 2b — first builds (AST-only, ZERO tokens, NO API key needed):
graphify update .            # whole-repo orientation graph (code + docs)
graphify export callflow-html
code-review-graph build      # active source subset only
code-review-graph embed      # optional semantic search
# Phase 2c — governance graph:
DECISION_GRAPH_NO_TELEMETRY_NO_UPDATES=1 dg init   # point at existing docs/decisions/ (SEE §5 telemetry caveat)
```
**Before Phase 2 builds, READ the two operator-provided READMEs** (primary-source grounding, §7):
- `docs/agent-docs/6-28-2026-graphify-README.md`
- `docs/agent-docs/6-28-2026-code_review_graph-README.md`

---

## ░ 1. THE PLAN UNDER VALIDATION (summary; full text = the integration plan)

**Source doc:** `docs/agent-docs/6-28-2026_CANONCLAW-KNOWLEDGE-GRAPH-INTEGRATION.md` (Proposed, research-validated, pre-build).
**Launch prompt:** `docs/agent-docs/6-28-2026_LAUNCH-PROMPT-knowledge-graph-organization-pass.md`.

**The proposed 3-layer / 4-tool stack + 1 bespoke emitter:**

| Layer | Concern | Primary tool | Indexes |
|---|---|---|---|
| **L1 — Code structure** | blast-radius, callers/callees, change impact, CI merge-gate | **code-review-graph (CRG)** | active mutable source ONLY |
| **L2 — Semantic archaeology** | code⇄docs fused, "the why", orientation, onboarding | **Graphify** | WHOLE repo incl. `.md`/`.txt` |
| **L3 — Governance ontology** | ADR lifecycle, Execution Frontier, operator gating, supersession, ownership | **Decision Graph (`dg`)** | `docs/decisions/`, ledgers, frontier |
| **glue — Context packer** | bulk-slice corpus; import reference repos as skills; CI token guards | **Repomix** | on-demand, any scope |
| **bespoke — Provenance emitter** | `.facts` spec→test→evidence DAG | ~120-line READ-ONLY script | `.facts` (operator-gated build) |

**Scope map (the most important config decision) — three content kinds must NOT be mixed:**
- *active source* (`src/**`, `scripts/**`, `infra/**`, `tests/**`) → CRG ✅ + Graphify ✅
- *governance docs* (`docs/decisions/**`, `EXECUTION-FRONTIER.md`, `CONTEXT.md`, ledgers, compendium) → CRG ⛔ · Graphify ✅ · `dg` **owner**
- *reference/vendored code* (`docs/claw-research/**`: Hermes, OpenClaw, OpenCode, Agent-Zero, little-coder, etc.) → CRG ⛔ **NEVER in blast-radius** · Graphify ✅ as a *separate community* · Repomix `--skill-generate` for the heavy ones
- `.facts` / `.facts.staging` → CRG ⛔ · read-only by the bespoke emitter
- `node_modules/`, `dist/`, build artifacts → all ⛔

**Two rules the generic recipes get WRONG for CanonClaw (must invert):**
1. **Reference code is never in CRG blast-radius** (else "what breaks if I change X" traverses into vendored code = meaningless).
2. **Governance MD is never skipped** — MD about decisions/frontier/process routes to **L3 first, then L2**, never grep, never skipped.

**The WHY mandate (the point of the whole pass):** for every architecturally-significant unit, emit a
`WHY-RECORD` whose `basis` traces to a REAL spec/ADR/research artifact (or `UNGROUNDED` → orphan report).
NEVER substitute implementation commentary ("this fn parses X") for architectural reasoning. Canonical sentence:
*"The basis for the syntax and architecture of X was developed from <source>, and implemented using validated
TypeScript best-practices for <code type>, because <engineering rationale>."*

---

## ░ 2. FULL PHASE PLAN (with DONE_WHEN gates — resume tracker)

| Phase | What | DONE_WHEN | Status |
|---|---|---|---|
| **0** | Posture + ground truth: read inputs, open THIS ledger, restate stack + scope-map, ack precedence + phase boundary | ledger open; stack+scope restated; precedence acked | ✅ **DONE** (this file) |
| **1** | Validate the plan's assumptions; classify each **Validated / Partially / Contradicted / Uncertain** w/ evidence | every assumption carries a classification + evidence; contradicted items get a corrected recommendation | 🟡 **PARTIAL** — installability ✅ proven; rest pending (§6) |
| **2** | Centralized index: `docs/INDEX/REPO-TREE.md` + `docs/INDEX/MASTER-INDEX.md`; build graphs scoped per the map | reader navigates MASTER-INDEX → any file's purpose/owner/graph-neighborhood/why in ≤3 hops | ⬜ NOT started |
| **3** | Encode the WHY layer into `docs/INDEX/WHY-LEDGER.md`; stand up `dg` over `docs/decisions/` (supersession links); flag `UNGROUNDED` | every god-node/hub has a grounded WHY-RECORD or explicit UNGROUNDED; ADR supersession queryable | ⬜ NOT started |
| **4** | Agent alignment: `docs/agent/knowledge-graph.md` routing ref + CLAUDE.md/AGENTS.md trigger pointer; PROPOSE (not build) the `.facts` emitter + refresh hooks as operator-gated candidates | routing ref written; build-gated items are ADR/Frontier candidates w/ rationale+DONE_WHEN, NOT built | ⬜ NOT started |

**Phase mapping note:** the operator's "install pass" executed Phase-1's *installability* sub-check ahead of the
rest of Phase 1. So Phase 1 is partially complete (see §6 for the remaining validation checklist).

---

## ░ 3. WHAT WAS DONE THIS SESSION (append-only ledger entry — full detail)

### 3.1 Phase-0 reads (ground truth)
Read, in order: the **integration plan** (full, 403 lines), `docs/CONTEXT.md`, `docs/EXECUTION-FRONTIER.md`,
`docs/SOLO-DEV-OS.md`, `docs/decisions/` listing (ADR-0001/0002/0004/0005/0006/0007/0008 + ADR-VALIDATION-PROTOCOL
+ RATIFICATION-2026-06-28 record), and ADR-0006/0007/0008 in full. Confirmed `docs/claw-research/` reference
corpus layout (Hermes/OpenClaw/OpenCode-ish/Agent-Zero/little-coder/free-llm-gateway/kame-api-engine/crush/
openrouter-mcp/oss-harness + the big KB `.md` files).

### 3.2 Phase-0 fingerprint (repo + tool probe) — evidence
- **Repo scale:** 2826 tracked files. By top dir: **docs 2087**, tests 157, src 109, stack 104, memory-stack 71,
  design-extract-output 66, papers 65, scripts 39, .claude 19, .github 11, .agents 8, openspec 4, infra 2.
  ⚠️ The 2087-file `docs/` tree means **REPO-TREE.md cannot brute-force every file** — must prioritize by
  graph hub/god-node output (Phase 3 rule) + collapse the reference corpus.
- **`src/ash-core/` subsystems:** action-normalize, audit, auth, claims, command-specs, contract, dwm, elasticity,
  executor, factsheet, inference, isolation, ko, memory, orchestration, path-resolution, prompt-sanitization,
  safety, sandbox, security, skill-schema, template-eval, vault, watchdog.
- **Tools BEFORE install:** graphify ❌, code-review-graph ❌, dg ❌, repomix ❌ (all absent).
- **Runtimes present:** uv 0.11.25, cargo 1.96.0, python3 3.12.3, node v22.22.2, npm 10.9.7, bun 1.3.14. pipx absent (uv replaces it).
- **Git hooks:** `pre-commit` + `commit-msg` exist (audit chain); **`post-commit`/`post-checkout` FREE** — confirms the plan's claim that refresh hooks won't collide (and **no Husky**, per invariant).
- **npm prefix:** `/home/justin/.local` (the [[wsl2_npm_global_prefix]] EACCES fix persists → `npm i -g` works here).

### 3.3 Council (sequentialthinking) — 2 thoughts, then operator override
- T1: framed the real decision — bulk-install 4 tools now vs build durable artifacts by hand + defer tool adoption
  to operator-gated candidates (convergence/complexity-budget tension).
- T2: resolved that "fingerprint ≠ adopt always-on", and that the FIRST validation must be **existence verification**
  (are these tools real or hallucinated?) before installability.
- **Operator then interrupted** with an explicit **INSTALL STRATEGY** ("install all four now, fastest path each,
  smoke-test, then stop"). This **resolved the council question by fiat** (install now) AND resolved the
  existence question empirically (they all installed → they're real). Council not resumed.

### 3.4 INSTALL PASS — COMPLETE (operator-directed, exact record)
Order: Python pair (uv) → Node (npm) → Rust (cargo). Each verified before continuing; no improvised fixes.

| Step | Command actually run | Result |
|---|---|---|
| 1 | `uv tool install "graphifyy[leiden]"` | ✅ `graphifyy==0.9.0`; execs `graphify`, `graphify-mcp`; pulled graspologic + 60 tree-sitter grammars (incl. TS/JS/Bash/JSON/YAML) |
| 2 | `uv tool install code-review-graph` | ✅ `code-review-graph==2.3.6`; execs `code-review-graph`, `crg-daemon`; bundles fastmcp + tree-sitter-language-pack |
| 3 | `npm install -g repomix` | ✅ `repomix 1.15.0` (npm prefix already `~/.local`, so bun fallback unneeded) |
| 4 | `cargo install decisiongraph` | ✅ `decisiongraph v0.1.3`; compiled 282 crates in 2m03s; execs `dg`, `decision` |

**Synthesis/deviation note:** Step 1 used `graphifyy[leiden]` (one command) to satisfy both "install graphifyy"
and the operator's "add the `leiden` community-detection extra now." All other steps were literal.

### 3.5 Phase-1 finding ALREADY captured (contradiction surfaced)
**`dg` is NOT zero-egress as the plan asserts (§1.2).** On every invocation it runs an update check + telemetry
(printed `0.1.3 → 0.1.7 available`). Opt-out exists: **`DECISION_GRAPH_NO_TELEMETRY_NO_UPDATES=1`**. For the
sovereign/local-first/zero-cloud-telemetry mandate, that env var MUST be set wherever `dg` runs (init, serve, hooks).
→ Classify in §6 as **Contradicted** (plan claim) with the corrected recommendation = always export the opt-out var.
(Also: `dg` 0.1.3 installed but 0.1.7 is available — decide whether to bump in Phase 2.)

---

## ░ 4. INSTALLED TOOL INVENTORY (durable — verified on PATH 2026-06-28)

```
graphify          0.9.0      /home/justin/.local/bin/graphify      (+ graphify-mcp)     # L2 Graphify
code-review-graph 2.3.6      /home/justin/.local/bin/code-review-graph (+ crg-daemon)   # L1 CRG
repomix           1.15.0     /home/justin/.local/bin/repomix                            # glue
dg                0.1.3      /home/justin/.cargo/bin/dg            (+ decision)          # L3 Decision Graph
```
- Graphify/CRG installed via `uv tool` → live under `~/.local/share/uv/tools/`, shimmed into `~/.local/bin`.
- `dg` via `cargo install` → `~/.cargo/bin` (on PATH).
- `dg --version`/`--help` works; emits update + telemetry notice unless `DECISION_GRAPH_NO_TELEMETRY_NO_UPDATES=1`.
- Reinstall/repro: see §3.4 commands verbatim.

---

## ░ 5. HARD CONSTRAINTS / INVARIANTS (carry forward every session)

- **No source edits** this pass (`src/**`, `scripts/**`). Docs/index/research artifacts only.
- **Never touch `.facts` / `.facts.staging`** (protect-facts hook blocks; the `.facts` emitter, when later built, is READ-ONLY + operator-gated).
- **No Husky** (hijacks `core.hooksPath`, disables the audit chain). Refresh hooks use plain `.git/hooks/post-commit|post-checkout` only, PID/resource-guarded.
- **No `git add -A` / `git add .`** — explicit file lists. **No `git push` without fresh operator auth.** **No `--no-verify`.**
- **Do not relax/disable TDD Guard**; do NOT attempt the WSL2 bun-shim fix (out of scope, separate blocker).
- **`dg` telemetry:** always run with `DECISION_GRAPH_NO_TELEMETRY_NO_UPDATES=1` (sovereign/zero-egress).
- **Reference repos (`docs/claw-research/**`) NEVER in CRG blast-radius;** governance MD NEVER skipped (route L3→L2).
- One phase = one conventional commit; Co-Authored-By = current session model.
- Graph builds: AST-only / zero-token where possible; run Graphify only in git hooks (~10s), never in a per-turn hook; CRG incremental.
- Commit graph OUTPUTS per team-setup but gitignore volatile bits (`graphify-out/manifest.json`, caches, `.code-review-graph/` SQLite).

---

## ░ 6. PHASE-1 REMAINING VALIDATION CHECKLIST (classify each w/ evidence)

| # | Assumption to validate | Method | Status |
|---|---|---|---|
| A | Tools install + run in WSL2/Bun | ran installs + smoke test | ✅ **Validated** (§3.4/§4) |
| B | `dg` is "local-first, zero-egress" | observed telemetry/update notice | ❌ **Contradicted** → use `DECISION_GRAPH_NO_TELEMETRY_NO_UPDATES=1` (§3.5) |
| C | `post-commit`/`post-checkout` slots free (no collision, no Husky) | `ls .git/hooks` | ✅ **Validated** (§3.2) |
| D | tree-sitter parses CanonClaw TS/Bun + shell + YAML correctly | spot-check node counts after `graphify update .` | ⬜ pending (Phase 2) |
| E | `dg` maturity/activity (the plan's ONE explicitly-Uncertain item) | check repo last-release/activity (0.1.3→0.1.7 exists, so it IS maintained); confirm before deep adoption | 🟡 partial — actively released; verify cadence |
| F | MD-first routing correct for THIS repo (governance MD first-class) | reason against scope map | ⬜ pending |
| G | License posture (`dg` AGPL-3.0 internal CLI; others) | confirm no distribution obligation on CanonClaw code | ⬜ pending |
| H | Reference folders excluded from CRG blast-radius; handled via Repomix-skill/Graphify-community | design `.code-review-graphignore` | ⬜ pending (Phase 2a) |
| I | Graphify `update .` is genuinely zero-token / no-API-key | run it, observe | ⬜ pending (Phase 2b) |
| J | Repomix `--skill-generate` works for the heavy reference repos | spot-run on one ref repo | ⬜ pending |

**Rule (launch prompt):** never let a single source change architecture; a major finding needs a 2nd independent
verification; if evidence contradicts the plan, OVERTURN that part and say so plainly (already done for B).

---

## ░ 7. DELIVERABLES (this pass — 7 total) + operator decisions pending

**Deliverables:**
1. ✅ `docs/INDEX/2026-06-28-KG-ORGANIZATION-LEDGER.md` (THIS FILE — incl. Phase-1 validation table §6).
2. ⬜ `docs/INDEX/REPO-TREE.md` — hyper-granular annotated file tree.
3. ⬜ `docs/INDEX/MASTER-INDEX.md` — navigation entry point (god-nodes, communities, subproject registry, doc-ownership map).
4. ⬜ `docs/INDEX/WHY-LEDGER.md` — grounded WHY-RECORDS by subproject + `UNGROUNDED` orphan list.
5. ⬜ Live graphs scoped per the map (Graphify whole-repo; CRG active-source; `dg` governance; ref repos as Repomix skills).
6. ⬜ `docs/agent/knowledge-graph.md` + CLAUDE.md/AGENTS.md trigger-list pointer.
7. ⬜ ADR/Frontier **candidates** for the build-gated `.facts` emitter + refresh hooks (PROPOSED, not built).

**Operator decisions still pending (plan §11):** O-1 adopt `dg` vs hand-roll frontmatter (leaning adopt — reversible;
data survives if dropped) · O-2 Obsidian-union now vs Neo4j later (default: union now) · O-3 reference folders =
Repomix-skill for heavy repos · O-4 build `.facts` emitter (operator-gated source work — waits behind docs-only
phase) · O-5 L1=CRG now, add Serena only if dynamic-dispatch impact becomes a bottleneck.

**Operator-provided READMEs to read in Phase 1 (primary-source grounding):**
`docs/agent-docs/6-28-2026-graphify-README.md` · `docs/agent-docs/6-28-2026-code_review_graph-README.md`.

---

## ░ 8. BROADER REPO CONTEXT (so the next session isn't blind)

- **Program mode:** execution convergence (not research expansion). Single action queue = `docs/EXECUTION-FRONTIER.md`.
- **Governance state (2026-06-28):** ADR ratification ran; OC-2 recorded. **ADR-0005 & ADR-0006 = Rejected (as written);
  ADR-0007 = Superseded by ADR-0008 (Proposed, next ratification candidate).** Reason: CanonClaw owns no inner
  loop/tool-router/editor — `src/ash-core/executor/executorPort.ts` is a black-box `run()→{ok,diff,output}`; the
  turn/tool/edit loop is external (OpenCode/Agent-Zero); zero event-emit substrate in `src`.
- **This KG pass is the "Repository Archaeology / situational-awareness" work** the convergence compact called for —
  it produces the inventory deliverables, on top of the graph substrate just installed.
- **Pointers:** `docs/CONTEXT.md` (live state) · `docs/EXECUTION-FRONTIER.md` (action queue) ·
  `docs/ADR-RATIFICATION-PROTOCOL.md` (governance gate) · `CLAUDE.md` §2 (doc precedence) · `docs/SOLO-DEV-OS.md` (workflow).

---

## ░ 9. APPEND-ONLY LEDGER (future entries go below this line)

> Format per entry: objective / why this source / question / DONE_WHEN · evidence · alternative evaluated ·
> seqthinking synthesis · decision + confidence · what changed in understanding · contradictions / open Qs · affected components.

- **2026-06-28 — Phase 0 + install pass** (entry above, §3). Decision: install all four (operator fiat). Confidence: high.
  Contradiction found: `dg` egress/telemetry (B, §6). Affected: tool layer L1/L2/L3 + glue, all now on PATH.
