# Facts CI & Automation Workflow Guide

This guide describes how to interact with the **Fact-Driven CI** system in the CanonClaw repository. This system ensures that our baseline documentation (`FACTS_STATE_BASELINE.md`, etc.) stays mathematically synchronized with the `.facts` ledger.

## 1. The Core Loop

Every time you modify the `.facts` file, you must synchronize the baseline documents.

### Step 1: Edit `.facts`
Add, remove, or promote facts as needed.

### Step 2: Sync Baselines
Run the recompute script to update the counts and tables in the Markdown files:
```bash
bun run facts:sync
```

### Step 3: Review & Commit
Verify the changes in the Markdown files and commit them together with your `.facts` changes:
```bash
git add .facts docs/prompts-and-agent-specs/*.md
git commit -m "feat(facts): promote X to @implemented (Resolves Fact ID: <id>)"
```

---

## 2. Guardrails

### Local: Pre-commit Hook
The repository includes a git hook that warns you if you try to commit a `.facts` change without running the recompute script.
- **Trigger:** Only fires if `.facts` is staged.
- **Behavior:** Runs `bun run facts:check`. If drift is detected, it prints a **BOLD YELLOW WARNING**.
- **Enforcement:** Non-blocking (allows the commit) but strongly recommended to fix before pushing.

### Remote: GitHub Actions
All Pull Requests to `main` are guarded by the `Facts Consistency Check` workflow.
- **Action:** Runs `recompute --check`.
- **Enforcement:** **Blocking**. If the docs are stale, the CI build fails and the PR cannot be merged.

---

## 3. Troubleshooting CI Failures

If the `Facts Consistency Check` fails in CI:

1. **Check the logs:** It will list exactly which managed blocks (`LIFECYCLE_DISTRIBUTION`, `SUMMARY`, etc.) are out of sync.
2. **Pull the latest code:**
   ```bash
   git pull origin <your-branch>
   ```
3. **Run the recompute script:**
   ```bash
   bun run scripts/recompute_facts_baselines.ts
   ```
4. **Commit and push the fix:**
   ```bash
   git add docs/prompts-and-agent-specs/*.md
   git commit -m "ci: sync baselines with .facts"
   git push origin <your-branch>
   ```

---

## 4. Setup (Once per clone)

To enable the local pre-commit warnings, run the cross-platform installer:
```bash
bun run scripts/install_hooks.ts
```
Then verify it is active:
```bash
git config core.hooksPath
# Should output .git/hooks
```

---

## 5. Managed Blocks Reference
The script manages content between these markers:
- `<!-- FACTS-AUTO:BEGIN <ID> -->`
- `<!-- FACTS-AUTO:END <ID> -->`

Do not manually edit content inside these blocks; your changes will be overwritten by the next recompute run.

---

## 6. Facts-Driven Tests (Phase 1)

In addition to the doc-consistency check (§1–§5), the repo runs a *per-fact*
test enforcement layer on PRs to `main`. This is the **facts-driven-tests**
workflow.

### In-scope clusters (Phase 1)

| Cluster | Tag predicate | Mode | Canonical command |
|---|---|---|---|
| `bash-parser` | `implemented ∧ safety ∧ bash-parser` (excl. `.facts` whole-subtree fact at line 845) | canonical | `bun test tests/ash/safety/bash-parser` |
| `approval-gate` | `implemented ∧ safety ∧ approval-gate` | per-fact | n/a |
| `bridge` | `implemented ∧ bridge` (excl. `.facts` Playwright-chain fact at line 876) | per-fact | n/a |

Vault cluster, the whole-subtree fact (`bun test tests/ash`), and the
Playwright half of the bridge UI fact are deferred to Phase 2.

### Local invocation

```powershell
bun run facts:tests
```

Outputs:
- A Markdown table to stdout listing every in-scope fact's status.
- Plain-text `ERROR/WARNING/NOTICE` lines for any violations.

Exits 0 if all in-scope facts pass; non-zero otherwise.

### How to read annotations on `.facts` lines

In a PR, each violation appears as an inline annotation on the relevant
`.facts` line in the "Files changed" tab. Severity maps:

| Severity | Cause | Effect |
|---|---|---|
| `::error::` | Shape A `@implemented` without `command:`, broken pointer, cluster fail, transition gate violation | Job exits 1 → PR blocked by branch protection |
| `::notice::` | Shape B `@implemented` without `command:`, successful promotion, deferred broken-pointer shape | Informational only |

### How to resolve a failed promotion gate

If the orchestrator reports `promotion blocked: <reason>`, two paths:

1. **Fix the code or test** so the fact's command exits 0. Re-run
   `bun run facts:tests` locally to confirm before re-pushing.
2. **Demote the fact** back to `@spec` per
   `docs/prompts-and-agent-specs/FACT_WORKFLOW_PATTERN.md`. Then the
   promotion gate no longer applies.

### How to add a new cluster

Open `scripts/facts_driven_tests.ts`, find the `CLUSTERS` constant, add a
new `Cluster` entry with:

- A unique `name`.
- A `tagPredicate` over `Fact.tags`.
- `mode: "canonical"` (one shared command) or `"per-fact"` (each fact's
  `command:` runs).
- `canonicalCommand` if mode is canonical.
- Optional `excludeLines` (the `- label:` line number in `.facts` — NOT the
  `command:` or `tags:` line; `Fact.line` returns the leading line of the
  fact).

Add unit-test coverage in `tests/scripts/facts_driven_tests.test.ts`
following the existing pattern.

---

## 7. Branch Protection Setup (manual, one-time)

To make the `facts-driven-tests` check a hard merge gate on `main`:

1. Open the repo on GitHub → **Settings** → **Branches** → **Branch
   protection rules** → edit (or create) the rule for `main`.
2. In **"Require status checks to pass before merging"**, ensure it's
   enabled.
3. In the **"Status checks that are required"** search box, type
   `facts-driven-tests` and select the check.
4. Save the rule.

Note: GitHub only lists a check in this search after it has run at least
once on a branch. The first PR that touches `.facts` or any in-scope
path will surface the check; after that it's selectable.

Existing required checks (do NOT remove):

- `ash-core (bun)`
- `hub-manager backend (python 3.12 / uv)`
- `bridge integration (bun ↔ python over loopback HTTP)`
- `Facts Consistency Check`

**Note on branch targets:** As of 2026-05-25, all three workflows target
`main` *and* `stage3-hub-manager`. The repo has no `main` branch today;
`stage3-hub-manager` is the de-facto trunk. Both are listed so the
workflows continue to fire correctly if/when `main` is created.

---

## 8. CI Architecture Overview

The repo runs three coherent CI workflows. They have **different purposes** and **different triggers** by design.

### 8.1 The three workflows

| Workflow file | Name in PR check list | Purpose | Trigger |
|---|---|---|---|
| `ci.yml` | `ash-core (bun)`, `hub-manager backend (python 3.12 / uv)`, `bridge integration (bun ↔ python over loopback HTTP)` | Code-level test gates per subsystem | PR + push to trunk (`stage3-hub-manager`/`main`), per-job `paths:` filter |
| `facts-consistency.yml` | `Facts Consistency Check` | Doc-drift gate — ensures `FACTS_STATE_BASELINE.md` managed blocks match the `.facts` ledger | PR + push to trunk, scoped to `.facts`, baseline docs, recompute script |
| `facts-driven-tests.yml` | `facts-driven-tests` | Per-fact gate — every in-scope `@implemented` Shape A fact must point at an existing test file that exits 0 | PR to trunk, scoped to in-scope source + test paths + `.facts` |

### 8.2 Design principles

The architecture follows five rules. If you add or modify a workflow, preserve all five.

1. **PR-first triggers.** Workflows fire on `pull_request:` for any branch targeting a long-lived branch. `push:` triggers are limited to `stage3-hub-manager` and `main` so feature-branch pushes don't double-run.
2. **Paths-scoped jobs.** Every job declares the paths it depends on via `dorny/paths-filter@v3`. A doc-only change does not run Python tests. An ash-only change does not run the bridge integration. Off-path jobs log a one-line skip and exit 0.
3. **Concurrency-cancelled.** Each workflow declares `concurrency: { group: <name>-${{ github.ref }}, cancel-in-progress: true }`. A new push aborts any in-flight run on the same ref.
4. **Deterministic dependencies.** Bun is pinned to `1.3.5` (matches local dev). `bun install --frozen-lockfile` enforces lockfile fidelity. `uv sync --frozen` enforces backend lockfile fidelity. `setup-uv@v4` uses an explicit `cache-dependency-glob` so cache keys are stable.
5. **Bounded runtime.** Every job declares `timeout-minutes: 10`. A hung test does not consume GitHub's 6-hour runner budget.

### 8.3 Adding a new CI job

Before adding a job, ask:

- **Does it belong in `ci.yml` or its own workflow?** Use its own workflow if it has a fundamentally different trigger model (e.g., a nightly cron, a release-only check). Otherwise add it to `ci.yml`.
- **What `paths:` does it depend on?** Be specific — list the directories that, if changed, *could* break the test. Doc-only changes should never trigger it.
- **What is its `timeout-minutes`?** Default to 10; raise only if you have evidence the test legitimately needs longer.
- **Does it need a service container** (Redis, Postgres, etc.)? Declare it under `services:` in the job — never assume `localhost:6379` is available.

### 8.4 The historical lesson (2026-05-25)

`ci.yml` was originally written with `push: branches: ['**']` plus `pull_request:`, which fired the full test matrix on every push to every branch and again when a PR was opened. On the `test/broken-fact-demo` branch this produced 7+ duplicate runs. Two backend tests (`test_sequence_failure_integration`, `test_log_buffer_integration`) failed every run because they expected a live Redis. One vault test asserted `< 10ms` constant-time overhead, which is flaky on shared runners.

The 2026-05-25 restructure (commit `de83414`) addressed all of these:
- Trigger fan-out → PR + trunk-push only
- Duplicate runs on the same ref → `concurrency:` cancel-in-progress
- Out-of-scope work → per-job `paths:` filter
- Phantom test path (`tests/ui/` didn't exist) → dropped
- Redis-dependent tests → deleted (commit `8c8ea19`)
- Hard timing assertion → deleted

The shape after this work is what §8.2 describes. Any future divergence should restore those five principles, not negotiate around them.

## Tier 5 Agent Integration layer

This guide describes the general facts/CI workflow. The **Tier 5 GoldenClaw** framework layers
procedural enforcement on top: pre-merge gates (`spec-staging-lint`, `test-quality-lint`) and a
post-merge `facts-bot[bot]` promotion workflow (`promote-facts.yml` → `scripts/ci-promote-facts.ts`)
that independently re-verifies every staged fact and is the **only** identity allowed to write
canonical `.facts` on the protected branch. See `docs/agent-docs/TIER5_INTEGRATION_GUIDE.md` and
`docs/specs/TIER5_EXECUTION_SPEC.md`. Note: `/opsx:verify` is a **local** pre-archive gate, not CI
ratification — those are different things.
