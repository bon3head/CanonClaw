# CanonClaw — Knowledge-Graph Organization & Provenance-Index Pass — LEDGER + RESUME STATE

> **This file is two things at once (by design, to avoid doc proliferation):**
> 1. **Deliverable #1** of the KG-Organization pass — the append-only **provenance ledger**.
> 2. The **session leave-off / resume primer** — read this FIRST next session.
>
> **Pass status:** ✅ **ALL PHASES COMPLETE (0–4).** All 7 deliverables produced. Residual = operator gates only
> (O-1 dg adoption · O-2 why-layer Ollama backend wiring · O-3 P-1 emitter / P-2 refresh-hooks build auth · O-4 stack/ skip-worktree confirm).
> **Operator decisions recorded 2026-06-29 (see §9 final entry):** O-2 backend = local Ollama (confirmed) · O-4 = pulling
> `stack/` from laptop via Tailscale SSH (in progress) · O-1 = names may be altered to resolve the `docs/decisions/` collision.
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
> ✅ **The pass is COMPLETE (Phases 0–4, all 7 deliverables).** No autonomous KG work remains — everything left is an
> **operator gate**: (1) adopt `dg` (O-1) with a relocated decisions dir or ADR→dg migration; (2) wire the local-Ollama
> backend to enrich the Graphify why-layer (finding I); (3) authorize building **P-1** (`.facts` emitter) / **P-2**
> (refresh hooks) — both are `OPERATOR_GATED` in EXECUTION-FRONTIER; (4) confirm `stack/` skip-worktree is intentional.
> Read `docs/agent/knowledge-graph.md` to use the graphs; rebuild commands are there (graphs are gitignored/regenerable).
>
> ⚠️ **Phase-2 backend gate (NEW — from Phase-1 finding I):** `graphify update .` is zero-token for **code only**; the docs⇄code **"why" graph requires an LLM backend**. Decide the sovereign backend (Ollama/LM Studio local · LiteLLM free-proxy via `OPENAI_BASE_URL`/`ANTHROPIC_BASE_URL` · `--backend claude-cli`) before enriching the why-layer. The **code structural graph + the manually-authored WHY-LEDGER are both free/immediate** and do not block on this.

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
| **1** | Validate the plan's assumptions; classify each **Validated / Partially / Contradicted / Uncertain** w/ evidence | every assumption carries a classification + evidence; contradicted items get a corrected recommendation | ✅ **DONE** — all 10 items classified w/ evidence (§6); 2 contradictions (B, I) carry corrected recs |
| **2** | Centralized index: `docs/INDEX/REPO-TREE.md` + `docs/INDEX/MASTER-INDEX.md`; build graphs scoped per the map | reader navigates MASTER-INDEX → any file's purpose/owner/graph-neighborhood/why in ≤3 hops | ✅ **DONE** — ignore files + CRG/Graphify builds (verified, gitignored) + both index docs |
| **3** | Encode the WHY layer into `docs/INDEX/WHY-LEDGER.md`; stand up `dg` over `docs/decisions/` (supersession links); flag `UNGROUNDED` | every god-node/hub has a grounded WHY-RECORD or explicit UNGROUNDED; ADR supersession queryable | ✅ **DONE** — WHY-LEDGER authored (god-node + DOMAIN + flows + 15 subsystems grounded; THIN/UNGROUNDED honest); `dg` = **propose-only per O-1** (validated in scratchpad; supersession model documented) |
| **4** | Agent alignment: `docs/agent/knowledge-graph.md` routing ref + CLAUDE.md/AGENTS.md trigger pointer; PROPOSE (not build) the `.facts` emitter + refresh hooks as operator-gated candidates | routing ref written; build-gated items are ADR/Frontier candidates w/ rationale+DONE_WHEN, NOT built | ✅ **DONE** — knowledge-graph.md routing ref + P-1/P-2 proposals (DONE_WHEN'd) + Frontier OPERATOR_GATED entries + CLAUDE.md §9 / AGENTS.md pointers |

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
- Graph builds: AST-only / zero-token for **code**; the docs **why-layer needs an LLM backend** (Phase-1 finding I — Ollama/LM Studio local · LiteLLM free-proxy · `--backend claude-cli`). Run Graphify only in git hooks (~10s), never in a per-turn hook; CRG incremental.
- Commit graph OUTPUTS per team-setup but gitignore volatile bits. **Corrected (per READMEs):** `graphify-out/manifest.json` is now **portable/safe to commit**; gitignore `graphify-out/cost.json` (local only) + optionally `graphify-out/cache/`; gitignore CRG's `.code-review-graph/` SQLite.
- **Repomix ref-repo skills:** always pass `--skill-output <path>` (e.g. under `docs/INDEX/ref-skills/`) so `--skill-generate` does NOT write into CanonClaw's active `.claude/skills/`.

---

## ░ 6. PHASE-1 VALIDATION CHECKLIST — COMPLETE (every item classified w/ evidence)

| # | Assumption to validate | Verdict | Evidence |
|---|---|---|---|
| A | Tools install + run in WSL2/Bun | ✅ **Validated** | installs + smoke test (§3.4/§4) |
| B | `dg` is "local-first, zero-egress" | ❌ **Contradicted** | telemetry/update notice on every invocation → **corrected rec:** always export `DECISION_GRAPH_NO_TELEMETRY_NO_UPDATES=1` (§3.5) |
| C | `post-commit`/`post-checkout` slots free (no collision, no Husky) | ✅ **Validated** | `ls .git/hooks` — slots free (§3.2) |
| D | tree-sitter parses CanonClaw TS + shell + YAML | ✅ **Validated** | graphify README lists 36 grammars (`.ts .tsx .sh .bash .yaml .yml …`); CRG README lists TS/shell/SQL/etc.; **empirical:** `graphify update` on `sample.ts` → 7 nodes (alpha/beta/Widget captured). Full CanonClaw node-count spot-check happens at first Phase-2 build (confirmatory only). |
| E | `dg` maturity/activity (plan's ONE explicitly-Uncertain item) | ✅ **Validated** (reclassified Uncertain→adequate) | `dg --help` = **35 subcommands** incl. `why/impact/context/link/orphans/suggest/serve/timeline/principles` + multi-player (`users/teams/setup-ci`) + git-native (`suggest`-from-commits, `diff`, `history`). Actively released (0.1.3→0.1.7). Feature surface directly matches CanonClaw's ADR-lifecycle/supersession/gating/orphan needs. **Only caveat = egress (carried from B).** |
| F | MD-first routing correct (governance MD first-class) | ✅ **Validated** (reasoning) | Scope map holds: governance MD → `dg` owner + Graphify community; **never** CRG. Consistent with excluding `docs/**` from CRG (H). MD about decisions/frontier/process routes L3→L2, never grep, never skipped. |
| G | License posture (no distribution obligation on CanonClaw code) | ✅ **Validated** | graphifyy = **MIT**, code-review-graph = **MIT**, repomix = **MIT**, dg/decisiongraph = **AGPL-3.0**. AGPL triggers only on *conveying/network-serving the AGPL work itself*; using `dg` as a **local internal CLI** over our own records imposes **no obligation** on CanonClaw source. **Guard:** never bundle/redistribute the `dg` binary in a CanonClaw artifact; keep `dg serve` loopback (if ever exposed beyond localhost, it would obligate offering *dg's* source, not ours). |
| H | Reference code excluded from CRG blast-radius; ref repos via Repomix/Graphify-community | ✅ **Validated** (design locked) | Census: `docs/claw-research/` holds **96,749** on-disk source files but only **1,980 tracked** (≈1,902 source — **almost all `Claude-Code/` = 1,943**); crush/little-coder/free-llm-gateway/kame-api-engine/openrouter-mcp/oss-harness = **0 tracked** (untracked working copies). **CRG** indexes `git ls-files` → untracked auto-skipped, but **must exclude `docs/**`** to drop tracked `Claude-Code`. **Graphify** walks the FS (respects `.gitignore`+`.graphifyignore`) → **must `.graphifyignore` the untracked vendored repos** (`node_modules/` already gitignored; `oss-harness/*/` already gitignored). Design → Phase 2a. |
| I | Graphify `update .` is genuinely zero-token / no-API-key | ❌ **Contradicted (nuanced)** — **2 independent sources** | **Code half = TRUE** (AST/tree-sitter, fully offline: empirical run printed `Re-extracting code files … (no LLM needed)`). **Docs "why" half = FALSE**: same run printed `For doc/paper/image changes run /graphify --update in your AI assistant` + `Tip: set GEMINI_API_KEY…`. README §Privacy confirms docs/PDFs/images need a model API. **Corrected rec:** the docs⇄code why-graph needs a backend → use **local Ollama/LM Studio**, the **LiteLLM free-proxy** (`OPENAI_BASE_URL`/`ANTHROPIC_BASE_URL`), or **`--backend claude-cli`** (subscription, no key). The free code graph + manual WHY-LEDGER are unaffected. |
| J | Repomix usable for heavy reference repos | ✅ **Validated** | `repomix --skill-generate [name]` (Experimental) → writes Claude Skills to `.claude/skills/<name>/`; **caveat: must pass `--skill-output <path>` for ref-repo skills** so it does NOT pollute CanonClaw's active `.claude/` (constraint: don't touch `.claude` config). Also `--compress` (essential-structure only — ideal for the 96k-file vendored repos), `--token-count-tree`, `--include-diffs/--include-logs`. Mechanism confirmed (packed probe → 7,245-byte XML). |

**Two contradictions found (B, I).** Both carry corrected recommendations above. Per the launch-prompt rule
("a major finding needs a 2nd independent verification"), the major finding **I** is verified by **two
independent sources** — the graphify README (Privacy + Environment-variables sections) **and** an isolated
empirical run with no backend key. Finding **B** is self-evident from `dg`'s own runtime output.

---

## ░ 7. DELIVERABLES (this pass — 7 total) + operator decisions pending

**Deliverables:**
1. ✅ `docs/INDEX/2026-06-28-KG-ORGANIZATION-LEDGER.md` (THIS FILE — incl. Phase-1 validation table §6).
2. ✅ `docs/INDEX/REPO-TREE.md` — hyper-granular annotated file tree (Phase 2).
3. ✅ `docs/INDEX/MASTER-INDEX.md` — navigation entry point (god-nodes, communities, flows, risk, subproject registry, governance, build) (Phase 2).
4. ✅ `docs/INDEX/WHY-LEDGER.md` — grounded WHY-RECORDS (Tier-1 god-node/DOMAIN/flows + Tier-2 15 subsystems) + THIN/UNGROUNDED honesty + dg supersession model + Ollama why-graph path (Phase 3).
5. 🟡 Live graphs scoped per the map: **CRG active-source ✅ built+verified** (344 files/2218 nodes); **Graphify code+doc-link ✅ built+verified** (6662 nodes); both **gitignored** (regenerable, machine-paths). Graphify **why-enrichment** = backend-gated (finding I). `dg` governance + ref-repo Repomix skills = Phase 3.
6. ✅ `docs/agent/knowledge-graph.md` (routing ref) + CLAUDE.md §9 + AGENTS.md trigger pointers (Phase 4).
7. ✅ ADR/Frontier **candidates** for the build-gated `.facts` emitter (P-1) + refresh hooks (P-2) — PROPOSED w/ rationale+DONE_WHEN in knowledge-graph.md + EXECUTION-FRONTIER OPERATOR_GATED (Phase 4).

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

- **2026-06-28 — Phase 1 COMPLETE (assumption validation).**
  - *Objective:* discharge §6's validation table — classify every plan assumption Validated/Contradicted/Uncertain with evidence; overturn anything the evidence contradicts.
  - *Sources read:* the two operator-provided primary-source READMEs (`graphify`, `code-review-graph`) in full; local package metadata (licenses); `dg --help`; a git-tracked-status census of `docs/claw-research/`; one isolated empirical graphify run.
  - *Evidence highlights:*
    - **Licenses (G):** graphifyy/CRG/repomix = **MIT**; dg = **AGPL-3.0** (internal-CLI use ⇒ no obligation on CanonClaw source; guard: don't redistribute dg, keep `dg serve` loopback).
    - **dg maturity (E):** 35 subcommands + multi-player + git-native `suggest/diff/history`; reclassified the plan's lone "Uncertain" → **adequate for adoption**, egress caveat aside.
    - **Reference-corpus census (H):** 96,749 on-disk source files vs **1,980 tracked** (≈all `Claude-Code/`). Locks the exclusion design: CRG drops `docs/**` (untracked auto-skipped via `git ls-files`); Graphify `.graphifyignore`s the untracked vendored repos.
    - **Zero-token claim (I) — MAJOR, 2-source verified:** empirical no-backend `graphify update` extracted `sample.ts` (7 nodes, no LLM) but explicitly required a backend/`/graphify` skill for `notes.md`. Code AST = free; docs why-layer = backend-gated. README Privacy section = independent 2nd source.
    - **repomix (J):** `--skill-generate` exists (experimental) + `--compress`; caveat = `--skill-output` to avoid `.claude/` pollution.
  - *seqthinking synthesis:* not needed — items resolved by primary-source reading + one empirical probe; no architectural fork required.
  - *Decision:* plan's stack is sound; **two corrections adopted** — (B) always opt-out dg telemetry; (I) docs why-graph is backend-gated, so split Phase 2 into a FREE code-structural build + a backend-gated why-enrichment, and keep the manually-authored WHY-LEDGER as the always-available WHY path. Confidence: high.
  - *What changed in understanding:* the automated "why graph" is **not free** (the part that matters most for L2); CanonClaw's existing free-inference-as-a-port architecture is the intended backend for it. The pass is NOT blocked — code graph + manual WHY-LEDGER proceed immediately.
  - *Open Qs / operator gates:* which sovereign backend for the why-layer (O-2-adjacent); whether to bump dg 0.1.3→0.1.7.
  - *Affected components:* Phase-2 plan (now two-track), §5 constraints (manifest.json safe-to-commit; repomix `--skill-output`), §6 (all classified).

- **2026-06-28 — Phase 2 COMPLETE (centralized index + scoped graph builds).**
  - *Objective:* write the per-tool ignore files, build the scoped graphs, and produce REPO-TREE.md + MASTER-INDEX.md.
  - *Artifacts produced:* `.code-review-graphignore` (denylist — see below), `.graphifyignore`, `.gitignore` (+graph outputs), `docs/INDEX/REPO-TREE.md`, `docs/INDEX/MASTER-INDEX.md`.
  - *Builds (verified):* **CRG** `code-review-graph build` → 344 files / 2218 nodes / 19195 edges / 27s, languages js+py+bash+ts. **Graphify** `graphify update . --no-cluster --force` → 6662 nodes / 9136 links / 691 files (incl. a free markdown link-graph over governance docs). Both **gitignored** (regenerable; CRG `graph.db` stores machine-absolute `/home/justin/...` paths → non-portable; graphify `graph.json` 9 MB).
  - *Exclusion empirically verified:* CRG nodes with `docs/`=0, `claw-research/Claude-Code`=0; Graphify leaks for claw-research/Claude-Code/tools/perplexity-space-staging/newpaltz-models/dashboard-ui/node_modules/.venv all = 0.
  - *Graph signal harvested for the index:* god-node = `src/ash-core/safety/bash-parser/bashParser.ts` (also #1 risk, `nextToken` risk 1.0, 43 callers, security-relevant); flows `approve`/`dispatch` (113-114 nodes/7 files), `deriveCapabilities` (0.85); communities tests/ash(687), src/ash-core(414), memory-stack(253/182), scripts/lib, tier5.
  - *Decisions / deviations:*
    - **Allowlist `/*`+`!` does NOT work for CRG** — tested empirically (build ballooned past 2 min, re-indexed the full tracked set incl. vendored Claude-Code). Reverted to an **exhaustive denylist** (every non-active tracked top-dir). New non-source top dirs must be added there.
    - **Deviated from README "commit graphify-out/"**: for a solo dual-env (WSL+Windows) repo the graph artifacts are regenerable + carry machine-absolute paths (CRG) / are large (graphify), so they are **gitignored**; only derived human-readable indices + reproducible build commands are committed.
  - *Working-tree findings (surfaced, not fixed — see REPO-TREE §5):*
    - **`stack/` is skip-worktree** (104 files marked `S` in `git ls-files -v`; `src/`=`H`). Tracked in HEAD, NOT on disk in this WSL checkout, `git status` clean. The ai-hub-manager FastAPI subproject is therefore ungraphable here. Root-caused after ruling out submodule, embedded-.git, nested-.gitignore, sparse-checkout. *Operator: confirm intended dual-env arrangement.*
    - **Root junk artifacts** (botched Windows-path writes) + **secret-bearing untracked dirs** (`newpaltz-models/OpenWebUIToken.txt`) flagged; excluded from graphs; graphs gitignored so no leak path.
  - *Confidence:* high (every exclusion + build verified empirically).
  - *Open Qs / gates:* sovereign backend for Graphify why-layer; `stack/` skip-worktree intent; whether to bump dg 0.1.3→0.1.7.
  - *Next:* Phase 3 — `WHY-LEDGER.md` (grounded WHY-RECORDS + UNGROUNDED orphans) + stand up `dg` over `docs/decisions/` with supersession links (`0007 --superseded_by--> 0008`).

- **2026-06-28 — Phase 3 COMPLETE (WHY layer + governance model).** Operator gates resolved this session:
  Phase-3 = proceed-now · dg = **propose-only** · why-layer backend = **local Ollama/LM Studio**.
  - *Objective:* author `docs/INDEX/WHY-LEDGER.md` — the WHY mandate — grounding every architecturally-
    significant unit in a REAL artifact; flag THIN/UNGROUNDED honestly; document the governance supersession
    model + a dg adoption proposal.
  - *Grounding method:* targeted grep + reads of authoritative sources (NOT memory). Keystone = `docs/ARCHITECTURE.md`
    (Clean-Architecture map + invariants + module map + authoritative-sources table) — grounds nearly every unit.
    Read `bashParser.ts` header for code-level intent.
  - *WHY-RECORDS:* Tier-1 (god-node `bashParser.ts`; DOMAIN `factsheet/`; `executorPort` ↔ ADR-0005; orchestration
    `approve/dispatch` ↔ Plan-and-Execute) + Tier-2 (15 subsystems: auth/JWE↔MASTER_SPEC, inference↔ADR-0004,
    ko/dwm/elasticity/isolation/audit/watchdog/vault↔compendium, memory-stack↔ARCHITECTURE L49, facts pipeline +
    eslint-rule + tdd-shim + tier5 hooks + promote-facts↔Tier-5/§13). THIN: 8 single-file utilities (code-grounded).
    UNGROUNDED at subsystem level: none.
  - *dg validated in scratchpad (evidence for propose-only):* `dg init` writes to **`docs/decisions/` + dg.toml`** →
    **COLLIDES with the existing ADR tree**, uses `DEC-NNN` (≠ `ADR-NNNN`). Supersession confirmed:
    `dg link <new> supersedes <old>` auto-adds inverse `superseded_by`; `why`/`impact` follow `depends_on`.
    Link types: supersedes/depends_on/enables/relates_to/conflicts_with/refines/implements. NO dg workspace written to repo.
  - *Decisions:* dg stays gated (collision + format-migration cost); Ollama recorded as the documented (not-run) why-graph backend.
  - *Confidence:* high on Tier-1/2 groundings (traced to authoritative docs); honest caveat logged — groundings cite the
    doc that *claims* each subsystem; a deeper pass could verify each against the subsystem's own code contracts.
  - *Affected:* deliverable #4 ✅; Phase 4 is the only remaining work.

- **2026-06-28 — Phase 4 COMPLETE (agent alignment + build-gated proposals). PASS COMPLETE.**
  - *Objective:* make the KG system discoverable to future agents + propose (not build) the operator-gated extensions.
  - *Artifacts:* `docs/agent/knowledge-graph.md` (route-by-question table + 4-graph scope + build/refresh cmds +
    P-1/P-2 proposals); CLAUDE.md §9 pointer; AGENTS.md "Knowledge graph" section (after the facts-managed block);
    EXECUTION-FRONTIER OPERATOR_GATED entries for P-1, P-2, dg-adoption.
  - *Proposals (PROPOSED, not built):* **P-1** read-only `.facts` provenance emitter (DONE_WHEN: emits a provenance
    graph for ≥1 fact cluster, zero `.facts` writes); **P-2** `post-commit`/`post-checkout` AST-only refresh hooks
    (DONE_WHEN: incremental background refresh, audit chain intact, NO Husky, no commit-time regression).
  - *Scope discipline:* CLAUDE.md/AGENTS.md edits are additive pointers only; AGENTS.md pointer placed OUTSIDE the
    `facts:start/end` managed block so it survives regeneration. No source/.facts/hook/.claude-settings edits.
  - *Decision + confidence:* pass converged cleanly; high confidence. All 7 deliverables done; only operator gates remain.
  - *Net deliverables:* 1 ledger, REPO-TREE, MASTER-INDEX, WHY-LEDGER, knowledge-graph.md (5 docs) + 2 verified-but-
    gitignored graphs + 2 ignore files + frontier/CLAUDE/AGENTS pointers. 5 conventional commits (7173d70→this).

- **2026-06-29 — POST-PASS codification + operator gate decisions recorded.** No new graph work; this entry
  codifies the completed pass into the organized (Solo Dev OS) system and persists operator decisions so they
  survive compaction. *Operator directive: "ENCODE ALL GATES … use local ollama, if names conflict we can alter
  them … save all ledgers."*
  - *Operator decisions (all four gates now have a recorded operator position):*
    - **O-1 (dg adoption):** stays propose-only; **name conflicts MAY be altered** during migration (operator grant) —
      both resolution paths (migrate-in-place frontmatter · relocate to `docs/dg-decisions/`) are now unblocked on the
      naming objection. Telemetry opt-out (`DECISION_GRAPH_NO_TELEMETRY_NO_UPDATES=1`) remains mandatory.
    - **O-2 (why-backend):** **confirmed = local Ollama** (zero-egress, sovereign). Execution blocked on O-4 (`stack/`
      hosts Ollama).
    - **O-3 (P-1/P-2 build):** still build-gated; no authorization yet (canonical gate label corrected O-4→**O-3** in
      `knowledge-graph.md` to match the post-pass RESUME doc).
    - **O-4 (`stack/` skip-worktree):** operator is **pulling `stack/` from the laptop via Tailscale SSH/file-sync**
      (in progress). Once on WSL disk → graphable + testable + unblocks O-2.
  - *Artifacts written this codification pass:* materialized `docs/agent-docs/RESUME-2026-06-28-POST-KG-ORGANIZATION.md`
    (was chat-only); added the "Repository Knowledge System" section + `stack/`/graph Known-Gotchas to `docs/CONTEXT.md`
    (date→06-29); added the **missing** O-2 + O-4 gates to `docs/EXECUTION-FRONTIER.md` (only O-1/P-1/P-2 were queued) as a
    unified O-1…O-4 block with operator decisions; fixed the O-4→O-3 gate-label drift in `knowledge-graph.md`.
  - *Why this matters:* before this entry, two of the four gates (O-2, O-4) existed only in the chat-only RESUME doc and
    were absent from the canonical action queue — they would have been lost on the next compaction. Now every gate is in
    `EXECUTION-FRONTIER.md` + `CONTEXT.md` + this ledger.
  - *Decision + confidence:* codification only, no architecture change; high confidence. No source/.facts/hook edits;
    `stack/` not yet present (O-4 pending operator sync). Next human action = pick a gate to action.

- **2026-06-29 — GATE O-4 RESOLVED: `stack/` extracted from laptop via Tailscale SSH.** Spec =
  `docs/agent-docs/LAUNCH-PROMPT-stack-extraction.md` (operator-provided; Phases 0–6, gates A–E). *Operator authorization:
  "move stack/ over here … execute full plan agentically." Budget-constrained (≈near weekly limit) → smoke test deferred.*
  - *GATE A (PAT):* operator confirmed the laptop `.git/config` PAT `ghp_…CYcK4Lm1U7` is **revoked**. Defense-in-depth
    token patterns added to `.gitignore`. Transfer copied **files only** — never touched the laptop git remote/history.
  - *Method (deviation from launch prompt):* the prompt specified `rsync --rsh="tailscale ssh"`, but that **fails** —
    rsync passes `-l` which `tailscale ssh` rejects (`flag provided but not defined: -l`); plain `ssh` is unreliable under
    WSL2 userspace-net. **Used `tar cz | tar xz` streamed over the proven `tailscale ssh <host> <cmd>` transport instead.**
    Same excludes (node_modules/.venv/__pycache__/.pytest_cache/dist/build/.git/*.egg-info/.env/*.log). Idempotent + verified.
  - *Pre-flight (all green):* tailscale ping 157ms; non-interactive SSH `SSH_OK`; 104 skip-worktree files; branch correct.
  - *Phase 1:* cleared skip-worktree on all 104 `stack/` files (`git update-index --no-skip-worktree`) — flag now `H`.
  - *Phase 2–3:* transferred **91 files / 604K clean**; secret scan CLEAN (only env-var refs `${LITELLM_MASTER_KEY}` /
    `os.environ/OPENROUTER_API_KEY` + placeholders `lm-studio`, `change-me-in-production` — no real keys, no `.git`,
    no `node_modules`/`.venv`). Laptop had **more** than WSL HEAD: full inference stack (`litellm/ searxng/ pipelines/
    docker-compose.yml router_profiles.yaml`) + a **newer** frontend (removed the AST-lab experiment: `AstLab.vue`,
    `LabView.vue`, `workers/`, `public/wasm/`, `dist/`).
  - *Phase 5 (commits):* backend + infra were **byte-identical to HEAD** (0 to commit — already correct in HEAD, just
    skip-worktree'd). Net delta = frontend + tests → 2 commits: `1451218` feat(stack) frontend (19 files, AST-lab
    deletions), `df875b4` feat(stack) tests (`test_integration_advanced.py` new). `lint-staged`/Biome reformatted 3 frontend
    files (`router.js`, `router.spec.js`, `vite.config.js`) — style normalization, not data loss.
  - *Integrity (triple-verified):* fresh laptop re-extract vs on-disk → **91==91 files**, only the 3 biome diffs;
    sample test files MATCH laptop; `git show HEAD:…/test_app.py == laptop ✓`; `git status stack/` clean; no orphan stash.
  - *DEFERRED (budget):* **Phase 4 smoke test** (`uv sync` + `pytest tests/backend` + `npm install` + `npm run build`) —
    NOT run; no functional verification claimed. **Owner: next session.** Existing CanonClaw tests not re-run but cannot be
    affected (no import path crosses into `stack/`). Graph rebuild deferred to O-2 (launch prompt forbids it this pass).
  - *Phase 6 ignores:* `stack/` kept as an **active root** in `.code-review-graphignore` + included by `.graphifyignore`
    (deviation from the launch prompt's "CRG-excluded" recommendation — `stack/` is first-party, and the integration/O-2
    intent wants it graphable). Reconsider at O-2 if CRG blast-radius gets noisy from Python/Vue.
  - *Gate status now:* **O-4 ✅ RESOLVED.** O-2 (Ollama why-backend) **unblocked** — `stack/litellm/` + inference infra now
    on WSL disk. O-3 (emitter P-1 / hooks P-2) still operator-gated, **not started** (budget). O-1 (dg) unchanged.
  - *Confidence:* high on transfer integrity (triple-verified); smoke/functional correctness UNVERIFIED (deferred).

- **2026-06-29 — Phase-4 smoke test RUN (the deferred O-4 item): ✅ PASS.** *Operator: "run the smoke tests only."*
  - *Backend:* `uv sync` exit 0 (fresh uv-managed **Python 3.11** venv); `uv run pytest tests/backend` → **54 passed / 0
    fail** in 3.06s (e2e suite skipped — needs live Qdrant/Redis, per spec).
  - *Frontend:* `npm install` exit 0; `npm run build` (vite 6.4.2) → **✓ 44 modules → dist/**, exit 0.
  - *Machine-hygiene finding (NOT a stack defect):* bare `uv run python -c "import pydantic_core"` fails because a global
    `PYTHONPATH`/`.pth` injects `~/.local/lib/python3.12/site-packages` (a **3.12** user-site) into the **3.11** venv's
    `sys.path`; the broken 3.12 `pydantic_core` shadows the venv copy for ad-hoc `-c` runs only. Proven harmless: `pytest -k
    'deps or app'` (imports the FastAPI app + pydantic_core) → 14 passed. Recommend cleaning the stray PYTHONPATH.
  - *Tree hygiene:* smoke created `.venv/`+`node_modules/` (already gitignored), plus `dist/` + a generated `uv.lock`
    (now gitignored as byproducts) and churned `package-lock.json` (reverted). Net: no new tracked code; tree clean.
  - *Status:* O-4 fully closed (extracted + functionally smoke-verified). Remaining: O-2 (Ollama), O-3 (emitter/hooks),
    O-1 (dg). Confidence: high (unit + build verified; e2e + live-service paths still unexercised in WSL).
