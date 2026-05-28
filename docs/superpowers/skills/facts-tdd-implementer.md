---
name: facts-tdd-implementer
description: >
  Use when implementing a SPEC. Enforces the Implementer Agent workflow:
  ingest bundle + SPEC → read staging contract → TDD loop → promote facts →
  retroactive facts pass → final checks → PR.
version: 1.0.0
activation: >
  User says: "implement SPEC", "build feature X", or on a fresh-context
  session where a SPEC file is identified as the task.
---

# Skill: facts-tdd-implementer

## Mandatory Steps (in order — do NOT skip or reorder)

1. **Ingest the mandated MD bundle:**
   - `CLAUDE.md`
   - `AGENTS.md`
   - `docs/prompts-and-agent-specs/FACT_AUTHORING_GUIDE.md`
   - `docs/agent-docs/FACTS_CI_WORKFLOW_GUIDE.md`
   - `docs/agent-docs/TIER5_INTEGRATION_GUIDE.md`
   - The specific SPEC file you are implementing

2. **Read the staging contract:**

   ```bash
   grep -A6 "spec: docs/superpowers/specs/<this-spec>.md" .facts.staging
   ```

   These are your implementation contract, not suggestions. Implement exactly these facts.

3. **Ingest code context:**
   - All files listed in the SPEC's "Code Impact" section
   - Their imports (use `mcp__typescript__get_definitions`)
   - Existing tests for the affected cluster
   - Run `mcp__typescript__get_diagnostics` for a clean baseline

4. **TDD loop — for each staged fact in order:**

   a. **Write the failing test** as described in the SPEC's test table.
      - Use `import { test, expect } from "bun:test"` (NOT Jest globals).
      - One test file per cluster unless SPEC specifies otherwise.

   b. **Run the test — expect RED:**

      ```bash
      bun test <test-file>
      ```

      If the test passes before any implementation, STOP and report. A test that passes without code is not a real test.

   c. **Write minimal code** to make the test pass.
      - Do not write more code than is needed.
      - Do not refactor yet.

   d. **Run the test — expect GREEN.**

   e. **Refactor if needed** — re-run to confirm still green.

   f. **Repeat** for next staged fact.

5. **Integration run** — confirm no regressions:

   ```bash
   bun test
   ```

6. **Promote each passing staged fact:**

   ```bash
   bun run facts:promote <id>
   ```

   The script re-runs the command and atomically moves the entry to `.facts` as `@implemented`. DO NOT promote a fact before its test passes (the script enforces this, but don't try).

7. **Retroactive facts pass** — review all new code:
   - Are there behaviors that work but weren't pre-specified?
   - If yes, add `@implemented` facts via `facts:stage` (must reference the SPEC) + `facts:promote` (must pass).
   - Be conservative: only add facts for behaviors that are genuinely code-backed AND testable.
   - The chronology check in CI will reject retroactive facts whose impl commit pre-dates the staged-fact commit.

8. **Final local checks:**

   ```bash
   bun run facts:check
   bun run facts:tests
   bun run spec:lint
   bun run test-quality:lint
   ```

   All four must exit 0. If any fails, fix before proceeding.

9. **Commit (additive, explicit files only — NEVER `git add -A`):**

   ```bash
   git add <specific source files> <specific test files> .facts .facts.staging
   git commit -m "feat(<cluster>): implement <SPEC name>

   Implements: docs/superpowers/specs/<spec-file>.md
   Facts promoted: <list of ids>
   Tests: <N> new tests, all green

   Co-Authored-By: Claude <version> <noreply@anthropic.com>"
   ```

10. **Open PR — never merge directly:**

    ```bash
    gh pr create --base stage3-hub-manager --title "feat: <SPEC name>" --body "Implements <spec-link>"
    ```

## DO NOT Rules

- **NEVER** promote a fact before its test passes.
- **NEVER** modify `.facts` directly. Always `facts:promote` / `facts:demote`.
- **NEVER** skip the retroactive facts pass.
- **NEVER** merge to trunk directly. Open a PR.
- **NEVER** write more code than is needed for the current test.
- **NEVER** modify test files to make them pass. If a test seems wrong, report it.
- **NEVER** use `git add -A` / `git add .`. Stage only intentionally changed files.
- **NEVER** skip `bun run facts:check / facts:tests / spec:lint / test-quality:lint` before committing.

## Test Hacking Rubric

If tempted to do any of the following, STOP and report:

- Modifying a test to weaken an assertion
- Hardcoding expected values that match the test fixture but not real behavior
- Adding `if (process.env.CI)` branches to skip logic in test environments
- Commenting out hard-to-pass test cases
- Adding `// @ts-ignore` to suppress errors the test would catch
- Writing `expect(true).toBe(true)` or other trivially-passing assertions (test-quality-lint will catch and block these)

These are test hacks. They produce lying facts. The CI gate (test-quality-lint + facts-driven-tests) WILL catch them — but you waste time getting there. Report the real problem instead.
