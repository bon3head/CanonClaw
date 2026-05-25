# SESSION RESUME PRIMER — ASH (Antonio Sovereign Harness)

**Created:** 2026-05-24, end-of-session after Phase 1 completion and Phase 2 start.
**Purpose:** Read this FIRST on the next session start. Supersedes any older primer.

---

## TL;DR — Status

**Phase 1 (Fact-Driven CI & Automation) is COMPLETE.** 
- The recompute engine (`facts:sync`) and consistency enforcer (`facts:check`) are live and dogfooded.
- The **Fact Authoring Guide** is finalized and wired into all agent entry points.
- Branch: `test/facts-ci-demo`.
- Tree state: Mostly clean; some Phase 1 polish (aliases, wiring) and the Authoring Guide are staged/modified but ready for the next task.

**Phase 2 (Facts-Driven Tests) is IN PROGRESS.**
- Spec: `docs/superpowers/specs/2026-05-24-facts-driven-tests.md` (SEALED/APPROVED).
- Plan: `docs/superpowers/plans/2026-05-24-facts-driven-tests-impl.md` (SEALED/APPROVED).
- **RESUME POINT:** Phase A, Task A1 (Create parseFacts test fixtures). 
- *Note:* The `tests/scripts/fixtures/` directory was created by the prior agent but no files were written before the limit was hit.

---

## What This Session Accomplished

### 1. Fact-Driven CI Pipeline (Phase 1)
- **Engine:** `scripts/recompute_facts_baselines.ts` (monolithic Bun script) syncs `.facts` ledger to Markdown tables via `<!-- FACTS-AUTO -->` markers.
- **Aliases:** `bun run facts:sync` (write) and `bun run facts:check` (read-only validation).
- **Enforcer:** `.github/workflows/facts-consistency.yml` blocks PRs to `main` on doc drift.
- **Safety:** `scripts/install_hooks.ts` installs a cross-platform pre-commit hook that warns on unsynced `.facts` changes.
- **Docs:** `docs/agent-docs/FACTS_CI_WORKFLOW_GUIDE.md` is the new technical manual.

### 2. Fact Authoring Guide
- **Scaffold:** `docs/prompts-and-agent-specs/FACT_AUTHORING_GUIDE.md` provides the "Zero-Hallucination" rules for Shape A/B selection, tag taxonomy (lifecycle vs. project), and section placement.
- **Wiring:** Integrated into `CLAUDE.md`, `AGENT_START_BUNDLE_BASELINE.md`, and `HOW-TO-USE-FACTS.md`.

---

## What You're Picking Up — Instructions for Next Agent

You are in `/superpowers:executing-plans` mode. Follow the plan in `docs/superpowers/plans/2026-05-24-facts-driven-tests-impl.md` task-by-task.

### 1. Verify Entry State
Confirm these files/dirs exist but are empty or absent as expected:
- `scripts/lib/parseFacts.ts` (Absent)
- `scripts/facts_driven_tests.ts` (Absent)
- `tests/scripts/fixtures/` (Empty directory exists)

### 2. Immediate Next Task: Task A1
Continue Step 2 of Task A1: "Write the synthetic fixture" to `tests/scripts/fixtures/synthetic.facts`.

### 3. Absolute Rules (from PROMPT.md)
- **No Re-litigation:** Do not change Architecture C or the cluster scope.
- **Preserve Cosmetics:** Keep the colorized logging and friendly messaging in `recompute_facts_baselines.ts` during the refactor.
- **Git Discipline:** Use `git add <explicit-files>` only. Never `git add .` or `-A`.
- **Token Safety:** The plaintext token in `.githubActions` has been revoked and removed. Never log or commit credentials.

---

## Operational Constraints
- **Runtime:** Bun 1.3.5.
- **Path Alias:** `@ash/*` -> `src/ash-core/*`.
- **Branch Strategy:** Never push; commit with `Co-Authored-By` trailer.

**Status:** Phase 1 is a solid foundation. The ledger is authoritative. The CI is live. Resume at Phase 2, Task A1.
