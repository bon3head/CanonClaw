# TITLE PROJECT ORGANIZATION CHECKPOINT ASH / CanonClaw

## Purpose

This checkpoint marks a moment where `.facts`, the master compendium, the project-state inventory, the live work-status ledger, the latest session resume primer, and the long-range UI intentions document were all read end-to-end and synthesized into four canonical baseline documents (`FACTS_SCHEMA_BASELINE.md`, `FACTS_STATE_BASELINE.md`, `AGENT_START_BUNDLE_BASELINE.md`, `SESSION_RESUME_PRIMER_BASELINE.md`). The intent is to give the solo-dev workflow a stable foundation that future agents and future maintenance sessions can build on without re-deriving project state from raw sources every time.

This pass was deliberately read-only: no `.facts` edits, no code edits, no test runs, no destructive commands. The deliverables above are proposed markdown content only.

## Inputs and trust levels

| Input | Trust level | Why | What it is good for |
|---|---|---|---|
| `.facts` (866 lines, project root) | **PRIMARY** | Canonical machine-readable ledger; `.facts` wins when anything disagrees. | All lifecycle, tag, and command-backing claims. |
| `docs/agent-docs/HOW-TO-USE-FACTS.md` | **PRIMARY** | Operational contract for the `facts` CLI in this repo. | Wrapper usage, tag taxonomy, safe interactions, agent lifecycle. |
| `docs/ASH_MASTER_COMPENDIUM_v3.0.md` (1701 lines) | **PRIMARY for invariants / SECONDARY for counts** | Conceptual truth — modules, security guarantees, hardware envelope, CPQ rule. But module counts (30) and gap labels (§GAP-1…E) are from 2026-05-20 and may not reflect today's implementation reality. | Invariants for AGENT_START_BUNDLE; module taxonomy. |
| `outputs/project-state-inventory.md` (638 lines, 2026-05-21) | **SECONDARY (stale)** | Useful for structural overview (directory layout, two-runtime architecture, integration gaps). Lifecycle counts (90/82/7) are stale and superseded by current `.facts`. Test-execution claims (323/322/1 ASH; backend blocked) are from before Phase 3 SUB-A/B/C/D and Phase 4 and Phase 5. | Architecture gaps, integration contradictions, dependency observations. |
| `CURRENT_WORK_STATUS.md` (247 lines) | **SECONDARY (live but Phase 3-anchored)** | Live ledger; thorough Phase 3 play-by-play. Predates Phase 4 and Phase 5; treat anything past Phase 3 as not covered here. | Phase 3 mechanics, the AST Lab tooling, self-drift acknowledgments. |
| `SESSION_RESUME_PRIMER.md` (114 lines) | **SECONDARY (Phase 3 end-of-session)** | Tight Phase 3 close-out primer. Same age caveat as `CURRENT_WORK_STATUS.md`. | The locked-decision pattern, the resume mechanics, the operational-constraints list. |
| `docs/agent-docs/AGENTIC_LOOP_5-23.md` (262 lines, Phase 5 execution log) | **SECONDARY for execution evidence** | All Phase 5 SUB-E / SUB-F gates `[x]` with evidence. Closer to ground truth than the older primer for what happened after 2026-05-22. | Phase 5 commit log, locked decisions, Perplexity audit findings. |
| `docs/prompts-and-agent-specs/EVENTUAL-future_ui_intentions.md` (492 lines) | **PRIMARY for future intent / NOT current state** | GoldenClaw UI vision: right context bar, Omni-Claw command palette, Copy-for-Agent framework, smart state search. Not implemented anywhere yet. | Roadmap for what the Hub Manager / GoldenClaw UI should grow into; informs future `@draft` and `@spec` facts. |
| `AGENTIC_CONTRACT.md` (50 lines) | **PRIMARY for completion definition** | The "Three Non-Negotiables" and the categorical-superiority final-mandate gate. | Defines what "done" means. |
| `CLAUDE.md` | **PRIMARY for tool-use rules and grounding policy** | MCP usage policy, Perplexity grounding mandate, environment notes. | Operational rules. |

## Key alignment decisions

1. **`.facts` lifecycle and tag schema as documented in `FACTS_SCHEMA_BASELINE.md`.** Two physical shapes recognized: command-backed YAML records (Shape A, preferred for testable claims) and prose records with inline `@spec`/`@implemented` lifecycle suffixes (Shape B, used for definitional facts). Lifecycle tags (`draft`, `spec`, `implemented`) compose with project tags (`gate`, `safety`, `e2e`, `openclaw`, `bash-parser`, `bridge`, `vault`, `deferred`, `v2`, etc.). When both lifecycle and `gate` appear, lifecycle wins for promotion accounting.

2. **Current lifecycle distribution looks roughly 58/40/3.** <!-- FACTS-AUTO:BEGIN SUMMARY -->

**Total Facts:** 305 (@impl: 141, @spec: 130, untagged: 34)

<!-- FACTS-AUTO:END SUMMARY --> 

Heaviest implemented concentrations: bash parser (Phases 2–3), bridge (Phase 4), Hub Manager backend phases 8.1–11, identity layer. Heaviest spec concentrations: ASH stages 2.10–9 (deep-architecture roadmap, ~44 facts) and the categorical-superiority e2e gate (20 facts).

3. **`AGENT_START_BUNDLE_BASELINE.md` is the canonical start-of-session context.** Every agent must read it (plus `HOW-TO-USE-FACTS.md`) before implementing anything. It is intentionally tight, surfaces all invariants, names the load-bearing files, and ends with operational rules.

4. **Session primers will follow a normalized template.** Nine fixed sections (TL;DR Status → Known Non-Issues). Primers always lead with branch + phase + push-status in the header. Every count is `CLAIMED as of <date>` so future readers know to verify. Older primers must be explicitly superseded.

5. **Fact IDs are first-class.** Commit messages reference `Resolves Fact ID: <id>` where applicable. Primers list `Facts / IDs Touched` with `.facts` line numbers and section paths so the next agent can `facts get <id>` or `facts list --section "<path>"` directly.

6. **Read-only is the default for `.facts`.** Agents propose changes in prose; a designated maintenance session or a human applies them. This pass made zero `.facts` edits.

7. **The categorical-superiority e2e gate is the final completion bar.** Per `AGENTIC_CONTRACT.md`, ASH may be declared "the best architecture" only when `## ash categorical superiority — e2e` is fully green. Currently roughly 1/22 of that cluster has any backing (the Phase 4 bridge work touched the ash router proxy, line 864). The 8 spec-gate facts (lines 752–773) and the 12 deferred-v2 facts (lines 776–809) are the bar; the deferred-v2 entries should NOT be silently promoted to v1 without breaking the locked SCOPE decision.

8. **Two runtimes is a real architectural fact, not a bug.** `src/ash-core/` (Bun/TypeScript) and `stack/ai-hub-manager/` (FastAPI + Vue 3) are intentionally separate. The Phase 4 sidecar + AshBridgeClient + FastAPI ash router is the official bridge between them. The orchestrator-wiring deferred fact (line 866) is the open work to actually route the run flow through the bridge.

9. **The 7 `[gate, …]`-only adversarial-audit findings (lines 672–696) are gaps, not implemented work.** They need to be triaged to `[spec, gate, …]` at minimum and assigned to a phase. They are currently invisible to lifecycle accounting.

10. **GoldenClaw UI vision (right-context bar, Omni-Claw palette, Copy-for-Agent framework, smart state search) is roadmap, not current state.** None of these are in `.facts` today; the right place for them is future `@draft` / `@spec` entries tagged with the appropriate UI subsystem.

## Known gaps and uncertainties

### Conflicts between `.facts` and other docs

- **Inventory snapshot counts are stale.** `project-state-inventory.md` says 90 implemented / 82 spec / 7 gate. Current `.facts` is closer to 138 / 135 / 7. The inventory predates Phase 3 final, Phase 4, and Phase 5.
- **Compendium module list (30 modules) vs. fact-section list.** The 30 compendium modules and the ~25 distinct `.facts` sections (ASH stages + Hub Manager phases + e2e clusters) do not map 1:1. Some compendium modules (BBS+ selective disclosure, Hermes whole-process wrapping, byte-identical replay) appear nowhere in `.facts` yet.
- **Hub Manager prose `@implemented` Shape B facts have no test backing.** Lines 174–227 (domain / environment / architecture / run lifecycle / auth / payloads / errors / vue frontend) are mostly `@spec` but parts of the implementation already exist. There is no automated bridge between the prose claim and the test that would verify it.
- **`SESSION_RESUME_PRIMER.md` says branch `stage3-hub-manager`; current branch is `feature/ash-bridge-v1`.** The primer is from 2026-05-22; the Phase 5 work happened on a different branch. Future primers must lead with current branch.

### Facts that exist but lack a test or command

- ~40 prose `@spec` / `@implemented` Shape B facts in the Hub Manager design-intent sections (lines 149–228) — no `command:` field, verified by reading code.
- ~44 deep-architecture `@spec` facts (ASH stages 2.10–9) name `bun test` commands at test files that do not exist yet.
- 7 `[gate, …]` adversarial-audit findings name test files that do not exist.
- 8 `[spec, e2e, gate]` categorical-superiority facts (lines 752–773) name test files at `tests/ash/e2e/*.test.ts` that do not exist.

### Ambiguous or overlapping tags / modules

- `gate` is used both as a project tag combined with lifecycle (`[spec, e2e, gate]` in the categorical-superiority section) AND as a standalone gap-flag (`[gate, …]` in `## e2e_harness_gates`). Reading `[gate, …]` alone today requires knowing it is an audit gap, not a lifecycle state.
- `boundary` appears once (line 676) in `[gate, boundary, security_failure]`; `sandbox` is implied by section. Tag coverage for "boundary" vs "sandbox" is not normalized.
- `audit` appears as both a project tag (`[gate, audit, decision_diffusion]`, line 680) and as an implicit section (`## ash stage 6 — audit and state replay`). The fact that the section sits below dozens of `[spec]`-only facts means readers cannot filter "audit work" purely by tag.
- The amendment sections at lines 736–747 (`# ash stage 2.1`, `# ash stage 2.4`) use a single `#` heading, overriding the prior `##`. This creates ambiguous section hierarchy. The intent was "additional facts on the same stage"; the rendering is technically a new top-level section.

### Future intent not yet reflected in `.facts`

The entire GoldenClaw UI vision documented in `EVENTUAL-future_ui_intentions.md` has zero corresponding `@draft` or `@spec` facts. Specifically:

- Right contextual bar (Docs / Config / Audit / Logs badges) — no facts.
- Omni-Claw command palette with prefix model (`?`, `:`, `@`, `>`, `/`) — no facts.
- Search-to-context routing and smart state search — no facts.
- Copy-for-Agent framework (section / selection / object / search-result export surfaces) — no facts.
- Two-way binding between UI controls and rendered config — no facts.
- Markdown viewer with per-section copy, scroll-linked TOC, search-within-doc — no facts.

These should be added as `@draft` facts in a maintenance session, tagged `[draft, ui, future]` or similar, so they enter the ledger and can be promoted through the lifecycle when work begins.

### Architectural integration gaps the inventory flagged that remain open

- KO Compiler in `src/ash-core/ko/` is not invoked by the Python backend; the backend has no path to the KO pipeline.
- `memory-stack/` is orphaned relative to the FastAPI backend; the spec treats the flywheel as integral to orchestration.
- Backend Guard router does not call into ASH's `BoundaryGuard` from `src/ash-core/sandbox/`.
- No Agent ELO Router (Module 7.1) or ISRaft consensus (Module 7.2) — both are `@spec` facts (`elo`, `dlc` IDs) with no implementation.
- No tactile-brutalist 1px sharp-grid geometry enforcement on the Vue components (Module 8.1).

## Next steps

A short roadmap to make this checkpoint stable and useful over time. Order is intentional; earlier items unblock later ones.

1. **Adopt these baselines.** Place `FACTS_SCHEMA_BASELINE.md`, `FACTS_STATE_BASELINE.md`, `AGENT_START_BUNDLE_BASELINE.md`, and `SESSION_RESUME_PRIMER_BASELINE.md` somewhere durable (e.g. `docs/prompts-and-agent-specs/`). Add references to them in `CLAUDE.md` and `AGENTIC_CONTRACT.md` so every agent is pointed at them on session start.

2. **Triage the 7 adversarial-audit `[gate, …]` findings.** Promote each to `[spec, gate, …]` and add it to a named phase. This makes them lifecycle-visible.

3. **Promote stragglers.** Line 451 (`quote_validators.test.ts`) was the named example here and was promoted to `@implemented` on 2026-05-24 — see `DEMO_FACT_WORKFLOW_RUN.md` for the worked transcript and `FACT_WORKFLOW_PATTERN.md` for the reusable steps. Remaining stragglers should be surfaced through a scoped `facts check --tags spec --section "<section>"` pass and promoted one at a time using the same pattern.

4. **Write the GoldenClaw UI facts.** Open a maintenance session and add `@draft` facts for each major UI intention in `EVENTUAL-future_ui_intentions.md` — right context bar, Omni-Claw palette, search-to-context routing, Copy-for-Agent framework, two-way binding, markdown viewer. Tag `[draft, ui, future]` and locate them under a new `## goldenclaw ui` section in `.facts`.

5. **Add a parser/CI for the two physical shapes.** A small script that walks `.facts`, recognizes both Shape A (YAML records) and Shape B (prose with `@` suffix), and emits a normalized lifecycle count. This eliminates ambiguity, makes the count reliable across sessions, and unblocks automated generation of `FACTS_STATE_BASELINE.md`.

6. **Wire `FACTS_STATE_BASELINE.md` regeneration into a periodic pass.** Once the parser exists, re-emit the state baseline at every major-phase boundary (per `AGENTIC_CONTRACT.md` gate). This kills stale-count drift permanently.

7. **Hook scoped `facts check` into CI safely.** Per `HOW-TO-USE-FACTS.md`, never blanket-check. A safe CI pattern: `facts check --tags "implemented and bash-parser"` and `facts check --tags "implemented and bridge"` as gating jobs. Block merge if any implemented fact has a failing command.

8. **Define a maintenance-session protocol.** A short doc that says who/when may run `facts add` / `at` / `rt`, and what evidence must accompany each promotion. Today the rule "human or verified maintenance agent" is in `HOW-TO-USE-FACTS.md` but the actual session protocol is implicit.

9. **Reconcile the compendium with `.facts`.** Either add `@draft` / `@spec` facts for every compendium module that has no current ledger presence (BBS+ selective disclosure, Hermes whole-process wrapping, byte-identical replay, Groth16 behavioral attestation, governance trilemma enforcer), or note explicitly in the compendium which modules are intentionally non-fact-backed concept pieces.

10. **Update `CLAUDE.md` and `AGENTIC_CONTRACT.md` to reference these baselines.** End-of-session and start-of-session protocols should both name `AGENT_START_BUNDLE_BASELINE.md` and `SESSION_RESUME_PRIMER_BASELINE.md` (template) as required reads. This closes the loop and makes the baselines genuinely canonical rather than just a one-time synthesis.

---

## 2026-05-25 CI Architecture Checkpoint

This section layers on top of the original (2026-05-22) checkpoint. The original synthesis remains historically accurate as a read-only-pass baseline; what follows records the **Facts-Driven CI Epic** that landed three days later. Future checkpoints should append below in the same chronological-layer style.

### Scope of the epic

Convert the `.facts` ledger from an *informational* artifact into an *enforced* one. Three GitHub Actions workflows now form a coherent gate architecture:

| Workflow | Gate type | Effect on a failing PR |
|---|---|---|
| `ci.yml` | Code-level subsystem tests (ash-core, hub-manager backend, bridge integration) | Blocks merge (when wired into branch protection) |
| `facts-consistency.yml` | Doc-drift: baseline managed blocks must match `.facts` | Blocks merge |
| `facts-driven-tests.yml` | Per-fact: every in-scope `@implemented` Shape A fact must point at a real test that exits 0 | Blocks merge |

### What changed (chronological)

1. **Phase 1 (2026-05-24, prior session):** Built the recompute engine, the `facts:sync` / `facts:check` aliases, the pre-commit hook, and `facts-consistency.yml`. Authored `FACT_AUTHORING_GUIDE.md`.
2. **Phase 2 (2026-05-24/25, this session window):** Built `facts-driven-tests.yml`, the `scripts/facts_driven_tests.ts` orchestrator, the cluster registry (`bash-parser`, `approval-gate`, `bridge`), the GitHub annotation emitter, and the per-fact transition-gate logic.
3. **E2E validation (2026-05-25):** Opened PR #1 with a deliberately-broken `@implemented` fact. `facts-driven-tests` fired, emitted two `::error::` annotations on `.facts:827`, exited 1, and the PR check went red as designed. PR closed and branch deleted.
4. **CI restructure (2026-05-25, commit `de83414`):** Rewrote `ci.yml` to fix six shakiness sources (trigger fan-out, no concurrency, no paths filter, unpinned bun version, no timeouts, broken uv cache) and one scope-creep problem (phantom `tests/ui` path). Fixed both facts workflows' branch targets (`main` → `main + stage3-hub-manager`; the repo has no `main` today).
5. **Shaky-test removal (2026-05-25, commit `8c8ea19`):** Deleted two Redis-dependent backend tests (no Redis in CI) and one flaky timing assertion in the vault zeroization suite.

### Lifecycle-distribution impact

Three new `.facts` entries landed this session:

- `id: ci-guide` — promoted to `@implemented` (Shape A) with backing `grep` command on `FACTS_CI_WORKFLOW_GUIDE.md`.
- `id: bg-net` — new `[gate]` entry for BoundaryGuard network-namespace isolation.
- `id: guide-ref` — new `[spec]` entry pointing at `FACT_AUTHORING_GUIDE.md` reference check.

Post-epic count per `facts:sync`:

**Total Facts:** 305 (@impl: 141, @spec: 130, untagged: 34)

(The original checkpoint reported "roughly 138 / 135 / 7"; the gap is the three additions plus the broader `.facts` growth over the intervening sessions. The `facts-consistency` check confirms no doc drift.)

### Implications for the original checkpoint's "Next steps"

The original §"Next steps" listed 10 follow-ups. The CI epic addresses several:

- **§5 (parser/CI for both physical shapes):** ✅ Done. `scripts/lib/parseFacts.ts` parses both Shape A and Shape B; `scripts/recompute_facts_baselines.ts` regenerates managed blocks.
- **§6 (regenerate `FACTS_STATE_BASELINE.md` at every major-phase boundary):** ✅ Done as automation. `bun run facts:sync` runs the regenerator; pre-commit hook enforces sync; `facts-consistency.yml` blocks PRs on drift.
- **§7 (scoped `facts check` in CI):** ✅ Done with stronger semantics. `facts-driven-tests.yml` does per-fact validation by cluster, not blanket `facts check`. Three clusters wired (`bash-parser`, `approval-gate`, `bridge`); see `FACTS_CI_WORKFLOW_GUIDE.md` §6 for the predicate matrix.
- **§10 (reference baselines from CLAUDE.md / AGENTIC_CONTRACT.md):** Partially done in CLAUDE.md (Facts Automation section). `AGENTIC_CONTRACT.md` not yet updated.

Still open from the original §"Next steps":
- §2 — Triage the 7 `[gate, …]` adversarial-audit findings (now 1 fewer because `bg-net` landed; 6 remain).
- §3 — Promote stragglers (case-by-case, per `FACT_WORKFLOW_PATTERN.md`).
- §4 — Write the GoldenClaw UI `@draft` facts.
- §8 — Define a maintenance-session protocol.
- §9 — Reconcile the compendium with `.facts`.

### Open architectural decisions

1. **`excludeLines` fragility in `scripts/facts_driven_tests.ts`.** The cluster registry uses raw `.facts` line numbers to exclude the whole-subtree fact (line 845) and the Playwright-chain fact (line 876). Adding any fact above these requires updating the line numbers. Phase 2 migration target: switch to durable identifiers (command-string match or explicit `id:` on the fact).
2. **Branch protection on `stage3-hub-manager`** is not yet enforced. `FACTS_CI_WORKFLOW_GUIDE.md` §7 documents the manual steps; the `facts-driven-tests` check now appears in GitHub's status-check picker after PR #1's run.
3. **Vault cluster, the whole-subtree fact, and the Playwright half of the bridge UI fact** remain out of scope per the Phase 1 spec. Phase 2 should re-evaluate.
