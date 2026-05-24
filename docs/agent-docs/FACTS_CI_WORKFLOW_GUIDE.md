# Facts CI & Automation Workflow Guide

This guide describes how to interact with the **Fact-Driven CI** system in the CanonClaw repository. This system ensures that our baseline documentation (`FACTS_STATE_BASELINE.md`, etc.) stays mathematically synchronized with the `.facts` ledger.

## 1. The Core Loop

Every time you modify the `.facts` file, you must synchronize the baseline documents.

### Step 1: Edit `.facts`
Add, remove, or promote facts as needed.

### Step 2: Sync Baselines
Run the recompute script to update the counts and tables in the Markdown files:
```bash
bun run scripts/recompute_facts_baselines.ts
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
- **Behavior:** Runs `recompute --check`. If drift is detected, it prints a **BOLD YELLOW WARNING**.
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
