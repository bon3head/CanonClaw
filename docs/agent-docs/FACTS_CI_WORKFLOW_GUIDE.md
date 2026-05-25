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
