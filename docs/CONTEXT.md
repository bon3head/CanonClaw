# CanonClaw — Context (live project state)

**Last Updated:** 2026-06-29 · **Session model:** Claude Opus 4.8 · **Branch:** `feature/tier5-agent-integration`

> This is external working memory. Read it at session start. Update it at session end
> (see `docs/SOLO-DEV-OS.md`). It exists so no session starts context-blind.

---

## Phase-0 baseline (verbatim ground truth — captured 2026-06-25)

This block is the **sole ground truth** for "no regression" claims. Captured BEFORE any
Solo Dev OS framework change, against HEAD `bd34725`, with the repo otherwise untouched.

```
$ bun test tests/ash tests/ui
 554 pass
 1 fail
 18529 expect() calls
 Ran 555 tests across 114 files. [4.85s]
 (fail) frontend lab worker is a byte-identical mirror of the backend bashParser (backend is canonical)
        tests/ash/safety/bash-parser/mirror.test.ts

$ bun test tests/scripts/ tests/tier5/hooks/
 197 pass
 0 fail          # clean run
 Ran 197 tests across 34 files. [~18s]
 # NOTE: an earlier run showed 196 pass / 1 fail — a FLAKE in the untracked
 #       tests/scripts/dashboard-server.test.ts (WebSocket/timing). Not stable.

$ git log --oneline -5
 bd34725 docs: RESUME primer — F1 contained, Wave-1 fixes F4..F7 queued (paused 99% limit)
 7c0cd32 security(F1): quarantine secret-bearing ANTIGRAV research dump from git
 bf4a039 docs: RESUME primer — Codex-findings triage + Wave-1 fix build (paused at 92% limit)
 1957a7d docs: Codex adversarial/architectural audit reviewer prompt (cross-agent review)
 ba96b56 fix(keys): make the two (live) key-probe tests robust + mask raw keys leaking via labels

$ git status --short
 (5 modified docs; large set of untracked docs/artifacts — pre-existing working-tree noise)
```

The CLAUDE.md §10 documented baseline ("42 pass / 1 intentional eslint RED") is **STALE**:
the suite grew (42→197), the intentional eslint RED is now green, and a new stable failure
exists that §10 never recorded (see Known Issues).

---

## What CanonClaw is
Antonio Sovereign Harness (ASH) — a sovereign, local-first agentic harness whose product/IP
is the **Agentic Fact Sheet**: a cryptographically-linked spec→code→test provenance ledger
(`.facts`) with an un-fakeable merge gate and 8 anti-hallucination layers. Free inference is
a swappable port behind LiteLLM.

## Current state (SP map per CLAUDE.md §0)
- **SP1 — Agentic Fact Sheet:** ✅ complete (deterministic gate layers A–D, opus-reviewed APPROVE).
- **SP2 — Inference Gateway:** hardened (`infra/litellm/litellm-config.yaml`, free-only, native rotate/cooldown/fallback).
- **SP3 — Free-Offload Orchestration:** in progress.
- **SP4 — Custom Go/Bubbletea TUI:** future.
- **Tier 5 (`.facts` procedural enforcement):** Phase 5 paused mid-stream (bun:test → tdd-guard reporter shim is the unblocking action).

## Research arcs in flight (2026-06-27) — index + open items
Three research/docs-only arcs feed the **unified agent execution substrate** (small-model harness × free-cloud harness ×
hybrid layer × provenance). Findings live in each arc's ledger; this is the index. Cross-arc detail table:
[`docs/canonclaw-direction/2026-06-27-IDEA-B-VALIDATION-LEDGER.md`](canonclaw-direction/2026-06-27-IDEA-B-VALIDATION-LEDGER.md)
(top block "CROSS-ARC STATUS & OPEN ITEMS").

| Arc | Ledger | State | Top open item(s) |
|---|---|---|---|
| Rotation Gateway / Idea-B | `…IDEA-B-VALIDATION-LEDGER.md` + `ADR-0004…` | ✅ research complete | 🔬 S0+ build **operator-gated** (not started) |
| Code Provenance Audit (laptop + memory-stack) | `…CANONCLAW-CODE-PROVENANCE-BOM.md` + `RESUME-2026-06-27-CANONCLAW-PROVENANCE-AUDIT.md` | ⏳ paused (Phase 0 done) | 🚨 **leaked PAT on laptop — operator revoke/rotate**; ⬜ pilot subagents; ⬜ 3 diffs; ⬜ recover 6 dangling commits |
| little-coder Clean-Room Extraction | `…2026-06-27-LITTLE-CODER-EXTRACTION-LEDGER.md` | ⏳ in progress | ⬜ SA-1/2/3 source-read subagents; 🔬 hashline failure-mode spike; 🔬 Aider-Polyglot baseline run |

Reusable methods produced: `adversarial-architecture-validation` skill (`…ARCHITECTURE-VALIDATION-AND-DX-SYNTHESIS.md` §10
+ §10.1 forensic-provenance specialization). **All three arcs STOP at first code — implementation is operator-gated.**

**Execution mode (2026-06-27):** convergence, not research expansion. The single action queue is
[`docs/EXECUTION-FRONTIER.md`](EXECUTION-FRONTIER.md) (every open item classified EXECUTE_NOW / OPERATOR_GATED /
RESEARCH_DEPENDENCY / EXTERNAL / WAITING / OPTIONAL / COMPLETE + negative-knowledge + complexity budget). Validated
little-coder architecture was drafted as **ADR-0005** (Execution Middleware), **ADR-0006** (hashline edit, spike-gated),
**ADR-0007** (Evidence→.facts) — all **Proposed**. Ratification is governed by the canonical
**[`docs/ADR-RATIFICATION-PROTOCOL.md`](ADR-RATIFICATION-PROTOCOL.md)** (10-pillar engineering gate; quick-card at
`docs/decisions/ADR-VALIDATION-PROTOCOL.md`). **The inaugural ratification RAN on 2026-06-28** (5 isolated reviewers,
merge-not-vote, orchestrator-verified T0) and **OC-2 recorded the same day** ("validate and continue"): **ADR-0005 &
ADR-0006 = Rejected (as written); ADR-0007 = Superseded by [ADR-0008](decisions/ADR-0008-evidence-facts-promotion-callsite.md)**
([record](decisions/RATIFICATION-2026-06-28-ADR-0005-0006-0007.md)). ⚠️ **Correction to prior framing:** the earlier
"HIGH-confidence, ready-for-Accept" claim was wrong — it rested on a review that never completed. The architecture assumed
CanonClaw owns its tool router / inner loop / editor, but `src/ash-core/executor/executorPort.ts` is a black-box
`run()→{ok,diff,output}` and the turn/tool/edit loop is **external** (OpenCode/Agent-Zero); there is no event-emit
substrate in `src`. So the inner guards (H2/H3/H4) + "provenance event per decision" are **not buildable over the current
executor** — they fold into a future CanonClaw-owned runtime (SP4) ADR. **ADR-0008** (Evidence→.facts as a decoupled
call-site, deleting the manufactured EvidenceStore + closing the CI-execSync/no-revert FATALs) is the re-scoped successor
and the **next ratification candidate**. No `EXECUTE_NOW`; no build unblocked (ADR-0008's `facts:unstage`/`facts:sync`
preconditions are build-gated source work).

## Repository Knowledge System — ✅ KG-Organization pass COMPLETE (2026-06-28)
The repository now has a centralized, layered knowledge system. **Installed + verified on PATH**
(WSL2/Bun env): `graphify 0.9.0` (MIT) · `code-review-graph 2.3.6` (MIT) · `repomix 1.15.0` (MIT) ·
`dg`/decisiongraph `0.1.3` (AGPL-3.0). Pass = 7 deliverables, 5 commits (`7173d70 → 760ab5b`,
not pushed). Durable record: [`docs/INDEX/2026-06-28-KG-ORGANIZATION-LEDGER.md`](INDEX/2026-06-28-KG-ORGANIZATION-LEDGER.md).
Post-pass resume primer: [`docs/agent-docs/RESUME-2026-06-28-POST-KG-ORGANIZATION.md`](agent-docs/RESUME-2026-06-28-POST-KG-ORGANIZATION.md).

**Navigation entry point** (also wired into `CLAUDE.md` §9 + `AGENTS.md`): [`docs/INDEX/MASTER-INDEX.md`](INDEX/MASTER-INDEX.md)
→ [`docs/agent/knowledge-graph.md`](agent/knowledge-graph.md) (route-by-question) →
[`REPO-TREE.md`](INDEX/REPO-TREE.md) (annotated tree) → [`WHY-LEDGER.md`](INDEX/WHY-LEDGER.md) (architectural provenance).
Graphs (CRG ~2200 nodes / Graphify 6662 nodes) are **gitignored/regenerable** — rebuild commands in `knowledge-graph.md`.

**Four operator gates remain (nothing autonomous left) — all encoded in `EXECUTION-FRONTIER.md`:**
| Gate | What | Operator decision (2026-06-29) |
|---|---|---|
| **O-1** | Adopt `dg` for L3 governance (ADR lifecycle/supersession) | propose-only; `dg init` collides with `docs/decisions/` → **names may be altered** to resolve (migrate-in-place or relocate) |
| **O-2** | Wire a backend to Graphify's docs/why-layer (code AST is free; why is backend-gated) | backend = **local Ollama** (confirmed); blocked on `stack/` (O-4) |
| **O-3** | Authorize build of **P-1** (read-only `.facts` provenance emitter, `scripts/`) + **P-2** (`post-commit`/`post-checkout` AST refresh hooks, **no Husky**) | pending build authorization |
| **O-4** | Confirm `stack/` skip-worktree intent (in HEAD, not on WSL disk) | operator **pulling `stack/` from laptop via Tailscale SSH/file-sync** (in progress) |

## Active Blocker
**TDD-Guard bun-shim WSL2 path resolution — OUT OF SCOPE for framework work; do NOT attempt
the upstream fix during the Solo Dev OS integration.** It is the Tier-5 Phase-5 unblocker,
tracked in `PHASE5_RESUME_PROMPT.md`, and unrelated to this docs/infra work. See the Blocked
Atom Protocol in `docs/SOLO-DEV-OS.md`.

## Known Issues (logged, deferred — NOT fixing now, per 2026-06-25 decision)
| Issue | Where | Nature | Action |
|---|---|---|---|
| Stable test failure | `tests/ash/safety/bash-parser/mirror.test.ts` — "byte-identical mirror of backend bashParser" | Reproducible; predates framework work; possibly tied to recent F1/security-extract changes | **Deferred.** Accepted as Phase-0 baseline. Triage in a separate TDD bugfix task. |
| Flaky test | `tests/scripts/dashboard-server.test.ts` (untracked) | Intermittent WS/timing fail | **Deferred.** Treat as flake; do not gate on it. |
| Working-tree noise | repo root + `docs/` | Many untracked artifacts incl. a malformed Windows-path filename `C:PROJECTSLoom-Dev...security-extract.ts` | **Deferred.** Out of scope; do not stage. |

## Solo Dev OS integration — ✅ DONE (2026-06-25, 5 commits)
Phases 1–5 of `~/.claude/plans/quiet-inventing-garden.md` (CanonClaw pilot) landed as 5
conventional commits (`8af082f` docs · `71108c7` chore/Biome+hooks · `a0c52c4` docs/KAME ·
`6d0c7e3` ci/gates · + this Phase-5 docs commit). Verification:

| # | Check | Result |
|---|---|---|
| 1 | Test baseline post-change | 554/1 broad · 197/0 scoped — **unchanged** from Phase 0 ✓ |
| 2 | Pre-commit Biome blocks lint-dirty commit | BLOCKED, HEAD unmoved ✓ |
| 3 | commit-msg commitlint blocks bad message | BLOCKED (`type-empty`) ✓; `security()`/`[skip-tdd]` pass ✓ |
| 4 | `.facts`/`promote-facts.yml`/`.claude/hooks` untouched | none changed across all phases ✓ |
| 5 | Adversarial reviewer | compiles; fails-soft w/o key ✓; live Groq BLOCK = CI-only (needs `pip install groq`) |
| 6 | `keys:check` | runs, live-probes providers ✓ |
| 7 | Conventional commit history | 5 clean commits, co-authored Opus 4.8 ✓ |
| 8 | Biome scope | `src/**` linted · `tests/**` ignored (ESLint sole) ✓ |
| 9 | promote-facts non-interference | bot=`on: push`; 3 new gates=`pull_request`-only ✓ |

## Next Sprint Atom
Apply GitHub-side settings via `docs/framework/GITHUB-APPLY.md` when `gh` is authed (labels,
board, GROQ secrets, PR-only required checks + bot bypass). Then optionally triage the deferred
`bash-parser/mirror.test.ts` failure as its own TDD bugfix atom.

## Known Gotchas (things prior sessions got wrong)
- The documented "444/500" and "42/1" test numbers are fabricated/stale — always re-measure.
- Do NOT replace ESLint with Biome: `scripts/eslint-rules/no-trivial-literal-expect.cjs` is the
  load-bearing un-fakeable assertion detector over `tests/**`.
- Do NOT introduce Husky: it sets `core.hooksPath=.husky` and silently disables the existing
  `.git/hooks/{pre-commit,commit-msg}` audit chain.
- `.facts` / `.facts.staging` are write-protected; use `bun run facts:stage/promote/demote` only.
- **Dormant API keys:** `keys:check` shows live SambaNova/Mistral/NVIDIA keys, but they are NOT
  wired into `infra/litellm/litellm-config.yaml` — the proxy only routes GEMINI/OPENROUTER/GROQ/
  CEREBRAS. A key existing ≠ the executor can use it. See `docs/KAME-ROUTING.md` KEY NOTE.
- **`stack/` is skip-worktree** (104 files marked `S` in `git ls-files -v`) — it is in HEAD but
  **not on disk** in this WSL checkout, and `git status` reports clean. It is NOT missing/deleted;
  do not "restore" it or treat its absence as a bug. The KG graphs therefore exclude `ai-hub-manager`.
  Operator is pulling it from the laptop via Tailscale SSH (Gate O-4). See KG-Organization ledger §9.
- **KG graphs are gitignored/regenerable** (`.code-review-graph/`, `graphify-out/`): CRG stores
  machine-absolute `/home/justin/...` paths (non-portable). Rebuild via `docs/agent/knowledge-graph.md`,
  never commit the graph artifacts. `dg` must always run with `DECISION_GRAPH_NO_TELEMETRY_NO_UPDATES=1`.
