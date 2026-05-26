---
status: superseded
superseded-by: docs/superpowers/plans/2026-05-25-tier5-agent-integration-impl.md
superseded-on: 2026-05-25
reason: |
  Replaced by a comprehensive design-spec + implementation-plan pair produced via
  the superpowers:brainstorming and superpowers:writing-plans workflows. The
  current plan is more granular, integrates locked decisions, addresses gaps in
  this linear plan (broken inline-JSON hook quoting, missing CI hardening,
  no GitHub App bot identity, no test-quality enforcement, no chronology gate).
---

> **Status:** Historical reference. Do NOT execute this plan. See `docs/superpowers/plans/2026-05-25-tier5-agent-integration-impl.md` for the current implementation plan.

# GoldenClaw Agent Integration Framework — Linear Installation & Integration Plan

**Branch target:** new branch `tier5-agent-integration` from `stage3-hub-manager`  
**Constraint:** Never push directly to `main`. All changes go through PR + CI. Do NOT touch `.facts` directly at any point during this plan.  
**Agent reading this:** Ingest `CLAUDE.md` and `AGENTS.md` before executing any step. The facts-CI gate is live and must stay green throughout.

***

## Pre-Flight Checklist (Human, before handing to agent)

- [ ] Confirm `stage3-hub-manager` is pushed and CI is green  
- [ ] Confirm `bun run facts:tests` exits 0 locally  
- [ ] Confirm `bun run facts:check` exits 0 locally  
- [ ] Node version action warnings are noise — do NOT fix them during this plan  
- [ ] You are on branch `stage3-hub-manager` (or its HEAD is clean)

***

## Phase 0 — Branch Setup (Human or Agent, 1 command)

```bash
git checkout -b tier5-agent-integration
```

No files touched. No commits yet. This is the working branch for the entire integration plan.

***

## Phase 1 — TDD Guard Hook (P0 enforcement — do this first)

**Why first:** Every agent session from this point forward will be constrained by hooks. Installing TDD Guard before anything else means no implementation step in Phase 2 onward can bypass it.

### Step 1.1 — Install TDD Guard via Superpowers marketplace

```bash
# If superpowers/plugin CLI is not already installed:
npx @obra/superpowers install
# Then install the plugin:
plugin install tdd-guard/tdd-guard
tdd-guard setup
```

If the above CLI is unavailable, install manually:
```bash
git clone https://github.com/nizo/tdd-guard scripts/vendor/tdd-guard
```

Then wire into `.claude/settings.json` (create if absent):

```json
{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Write|Edit|MultiEdit",
        "hooks": [
          {
            "type": "command",
            "command": "node scripts/vendor/tdd-guard/src/index.js"
          }
        ]
      }
    ]
  }
}
```

> **Verify:** Open a Claude Code session. Attempt to write code without a failing test. TDD Guard should block with an explanation.

### Step 1.2 — Add the `.facts`-direct-write blocker hook

Add a second PreToolUse hook entry to `.claude/settings.json` **alongside** the TDD Guard entry:

```json
{
  "matcher": "Write|Edit|MultiEdit",
  "hooks": [
    {
      "type": "command",
      "command": "node -e "const a=JSON.parse(require('fs').readFileSync('/dev/stdin','utf8')); if(a.tool_input && a.tool_input.file_path && a.tool_input.file_path.endsWith('.facts') && !a.tool_input.file_path.endsWith('.facts.staging')) { process.stderr.write('BLOCKED: Direct writes to .facts are prohibited. Use .facts.staging + bun run facts:promote. See FACT_AUTHORING_GUIDE.md'); process.exit(2); } process.exit(0);""
    }
  ]
}
```

> **Verify:** In a test session, attempt to edit `.facts` directly. The hook should block with exit 2.

### Step 1.3 — Add PostToolUse facts:check hook

Add to `.claude/settings.json` under `"PostToolUse"`:

```json
{
  "PostToolUse": [
    {
      "matcher": "Write|Edit|MultiEdit",
      "hooks": [
        {
          "type": "command",
          "command": "node -e "const a=JSON.parse(require('fs').readFileSync('/dev/stdin','utf8')); const p=a.tool_input?.file_path||''; if(p.endsWith('.facts.staging')||p.endsWith('.facts')) { require('child_process').execSync('bun run facts:check', {stdio:'inherit'}); } process.exit(0);""
        }
      ]
    }
  ]
}
```

### Step 1.4 — Add Stop hook (session-end facts consistency)

Add to `.claude/settings.json` under `"Stop"`:

```json
{
  "Stop": [
    {
      "hooks": [
        {
          "type": "command",
          "command": "bun run facts:check && bun run facts:tests || echo 'WARNING: facts-CI gate not clean at session end — do not push until resolved'"
        }
      ]
    }
  ]
}
```

### Step 1.5 — Commit Phase 1

```bash
git add .claude/settings.json
git commit -m "feat(tier5): install TDD Guard + facts-direct-write blocker + PostToolUse/Stop hooks

Installs four Claude Code hooks:
- PreToolUse TDD Guard: blocks implementation without failing tests
- PreToolUse facts-blocker: exits 2 on direct .facts writes (must use .facts.staging)
- PostToolUse facts:check: re-runs baseline check after any .facts/.facts.staging edit
- Stop: runs facts:check + facts:tests before session ends

This is the local enforcement layer for the Tier 5 agent integration framework.
Spec: docs/superpowers/specs/ (Tier 5 Agent Integration Layer PRD)

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

***

## Phase 2 — `.facts.staging` Ledger + Scripts

**Why second:** The staging ledger is the foundation of the Spec→Facts→Code pipeline. The agent skill files in Phase 3 reference these scripts. Build the infrastructure before the docs that reference it.

### Step 2.1 — Create `.facts.staging`

Create `.facts.staging` at repo root with this exact content:

```yaml
# .facts.staging — Staged facts awaiting test passage and CI approval.
# Each entry MUST reference a SPEC file in docs/superpowers/specs/
# DO NOT edit this file directly. Use: bun run facts:stage <spec-file>
# DO NOT add `implemented` tags here. All staged facts use `spec`.
#
# Format (Shape A):
# - label: <human-readable claim>
#   id: <unique-kebab-case-id>
#   command: bun test <test-path>
#   tags: spec, <cluster>, <feature-tag>
#   spec: docs/superpowers/specs/<spec-file>.md
#
# When tests pass, promote with: bun run facts:promote <id>
```

### Step 2.2 — Create `scripts/facts-stage.ts`

Create `scripts/facts-stage.ts`:

```typescript
#!/usr/bin/env bun
/**
 * facts:stage — Validates and appends a new entry to .facts.staging
 * Usage: bun run facts:stage --id <id> --label <label> --command <cmd> --tags <tags> --spec <spec-path>
 * All flags required.
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

const STAGING_PATH = resolve(process.cwd(), ".facts.staging");

function parseArgs(): Record<string, string> {
  const args = process.argv.slice(2);
  const result: Record<string, string> = {};
  for (let i = 0; i < args.length; i += 2) {
    const key = args[i]?.replace(/^--/, "");
    const val = args[i + 1];
    if (key && val) result[key] = val;
  }
  return result;
}

const args = parseArgs();
const required = ["id", "label", "command", "tags", "spec"];
for (const r of required) {
  if (!args[r]) {
    console.error(`ERROR: Missing required flag --${r}`);
    process.exit(1);
  }
}

// Validate spec file exists
if (!existsSync(resolve(process.cwd(), args.spec!))) {
  console.error(`ERROR: Spec file not found: ${args.spec}`);
  process.exit(1);
}

// Validate no 'implemented' tag in staging
if (args.tags!.toLowerCase().includes("implemented")) {
  console.error("ERROR: Staged facts MUST NOT use 'implemented' tag. Use 'spec'.");
  process.exit(1);
}

// Check for duplicate id
const existing = readFileSync(STAGING_PATH, "utf-8");
if (existing.includes(`id: ${args.id}`)) {
  console.error(`ERROR: Duplicate id '${args.id}' already exists in .facts.staging`);
  process.exit(1);
}

const entry = `
- label: ${args.label}
  id: ${args.id}
  command: ${args.command}
  tags: ${args.tags}
  spec: ${args.spec}
`;

writeFileSync(STAGING_PATH, existing + entry);
console.log(`✓ Staged fact '${args.id}' added to .facts.staging`);
console.log(`  Spec: ${args.spec}`);
console.log(`  Next: Write the failing test, then run: bun run facts:promote ${args.id}`);
```

### Step 2.3 — Create `scripts/facts-promote.ts`

Create `scripts/facts-promote.ts`:

```typescript
#!/usr/bin/env bun
/**
 * facts:promote — Promotes a passing staged fact from .facts.staging into .facts
 * Usage: bun run facts:promote <id>
 * The fact's command must exit 0 before promotion is allowed.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { execSync } from "node:child_process";

const STAGING_PATH = resolve(process.cwd(), ".facts.staging");
const FACTS_PATH = resolve(process.cwd(), ".facts");

const id = process.argv [ppl-ai-file-upload.s3.amazonaws](https://ppl-ai-file-upload.s3.amazonaws.com/web/direct-files/attachments/845432839/019cd7c6-41c4-4dcd-b3b4-a87b8c407900/paste.txt);
if (!id) {
  console.error("ERROR: Usage: bun run facts:promote <id>");
  process.exit(1);
}

const stagingContent = readFileSync(STAGING_PATH, "utf-8");

// Find the entry block (simple YAML block parser for our known shape)
const lines = stagingContent.split("
");
let startIdx = -1;
let endIdx = -1;
let command = "";

for (let i = 0; i < lines.length; i++) {
  if (lines[i]?.includes(`id: ${id}`)) {
    // Walk back to find the `- label:` line
    for (let j = i - 1; j >= 0; j--) {
      if (lines[j]?.trimStart().startsWith("- label:")) {
        startIdx = j;
        break;
      }
    }
    // Walk forward to find the end of this entry
    for (let j = i + 1; j < lines.length; j++) {
      if (lines[j]?.trimStart().startsWith("- label:") || lines[j]?.startsWith("#")) {
        endIdx = j;
        break;
      }
      if (lines[j]?.includes("command:")) {
        command = lines[j]!.replace(/.*command:\s*/, "").trim();
      }
    }
    if (endIdx === -1) endIdx = lines.length;
    break;
  }
}

if (startIdx === -1) {
  console.error(`ERROR: No staged fact found with id '${id}'`);
  process.exit(1);
}

if (!command) {
  console.error(`ERROR: Staged fact '${id}' has no command. Cannot promote.`);
  process.exit(1);
}

// Run the command — must pass before promotion
console.log(`Running: ${command}`);
try {
  execSync(command, { stdio: "inherit" });
} catch {
  console.error(`ERROR: Command failed. Fix the implementation before promoting.`);
  console.error(`  Command: ${command}`);
  process.exit(1);
}

// Extract the entry block
const entryLines = lines.slice(startIdx, endIdx);

// Build the promoted entry (replace `spec` tag with `implemented`)
const promoted = entryLines
  .map((l) => l.replace(/tags:.*spec/, (m) => m.replace("spec", "implemented")))
  .filter((l) => !l.includes("  spec:")) // remove back-reference to spec file
  .join("
");

// Append to .facts
const factsContent = readFileSync(FACTS_PATH, "utf-8");
writeFileSync(FACTS_PATH, factsContent.trimEnd() + "

" + promoted + "
");

// Remove from .facts.staging
const newStaging = [
  ...lines.slice(0, startIdx),
  ...lines.slice(endIdx),
].join("
");
writeFileSync(STAGING_PATH, newStaging);

console.log(`✓ Promoted fact '${id}' from .facts.staging to .facts with @implemented tag`);
console.log(`  Run bun run facts:check to verify baseline sync`);
```

### Step 2.4 — Add scripts to `package.json`

Add to the `scripts` block in `package.json`:

```json
"facts:stage": "bun run scripts/facts-stage.ts",
"facts:promote": "bun run scripts/facts-promote.ts"
```

### Step 2.5 — Commit Phase 2

```bash
git add .facts.staging scripts/facts-stage.ts scripts/facts-promote.ts package.json
git commit -m "feat(tier5): add .facts.staging ledger + facts:stage + facts:promote scripts

.facts.staging is the controlled staging area for @spec facts awaiting
test passage. facts:stage validates and appends entries; facts:promote
re-runs the command and moves passing entries to .facts as @implemented.

Neither script ever writes to .facts without running the test command first.
This is the machine-enforced staging discipline for the Tier 5 pipeline.

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

***

## Phase 3 — SPEC Templates

**Why third:** The skill files reference the SPEC templates. Templates must exist before skill files point to them.

### Step 3.1 — Create `docs/superpowers/specs/templates/` directory

```bash
mkdir -p docs/superpowers/specs/templates
```

### Step 3.2 — Create `GATE-SPEC-TEMPLATE.md`

Create `docs/superpowers/specs/templates/GATE-SPEC-TEMPLATE.md`:

```markdown
---
type: gate
status: draft
spec-id: YYYY-MM-DD-<name>
linked-facts: []
spec-agent: <session-id>
---

# Gate SPEC: <Name>

## Intent
One paragraph: what CI gate or automation workflow this adds and why it exists.

## Context
- Existing workflows this gate is additive to:
- Clusters or fact-groups in scope:
- Trigger conditions (PR path filters, branch rules):

## User Stories (EARS format)
- WHEN `<trigger>` the system SHALL `<measurable outcome>`
- WHEN `<trigger>` the system SHALL `<measurable outcome>`

## Scope
**IN SCOPE:**
-

**OUT OF SCOPE:**
-

**DEFERRED:**
-

## Facts to Stage
All facts below go into `.facts.staging`. Tags MUST be `spec`, never `implemented`.

```yaml
- label: <claim>
  id: <unique-id>
  command: bun test <test-path>
  tags: spec, <cluster>, <gate-tag>
  spec: docs/superpowers/specs/<this-file>.md
```

## Tests to Write (TDD Contract)
The Implementer Agent MUST write these tests BEFORE writing any implementation code.

| Test File | Test Name | Scenario | Expected Result | Edge Cases |
|-----------|-----------|----------|-----------------|------------|
| `tests/...` | `<name>` | `<scenario>` | `<result>` | `<edges>` |

## CI Integration
- Workflow file: `.github/workflows/<name>.yml`
- Trigger conditions:
- Jobs:
- Annotations emitted:
- Exit code behavior (0 = pass, 1 = fail):

## Code Impact
- Files to create:
- Files to modify:
- Files NOT touched:

## Acceptance Criteria (CI-automatable)
- [ ] Workflow exits non-zero on violation `<X>`
- [ ] Annotation appears on `.facts` line `<N>` for violation `<Z>`
- [ ] `bun run facts:tests` passes end-to-end
- [ ] All staged facts promoted to `@implemented` with passing commands

## Risks
- Risk 1:
- Risk 2:

## Review Checklist (CI validates before implementation is allowed)
- [ ] All facts in staging reference this SPEC by path
- [ ] Every staged fact has a corresponding test row in the table above
- [ ] No staged fact uses `implemented` tag
- [ ] Risks reviewed with owner
- [ ] EARS user stories all have measurable SHALL outcomes
```

### Step 3.3 — Create `FEATURE-SPEC-TEMPLATE.md`

Create `docs/superpowers/specs/templates/FEATURE-SPEC-TEMPLATE.md`:

```markdown
---
type: feature
status: draft
spec-id: YYYY-MM-DD-<name>
linked-facts: []
spec-agent: <session-id>
---

# Feature SPEC: <Name>

## Intent
One paragraph: what this feature does and why it exists.

## User Stories (EARS format)
- WHEN `<trigger>` the system SHALL `<measurable outcome>`
- WHILE `<context>` the system SHALL `<constraint>`

## Scope
**IN SCOPE:**
-
**OUT OF SCOPE:**
-
**DEFERRED:**
-

## Facts to Stage

```yaml
- label: <claim>
  id: <unique-id>
  command: bun test <test-path>
  tags: spec, <cluster>, <feature-tag>
  spec: docs/superpowers/specs/<this-file>.md
```

## Tests to Write (TDD Contract)

| Test File | Test Name | Scenario | Expected Result | Edge Cases |
|-----------|-----------|----------|-----------------|------------|

## Code Impact
- Files to create:
- Files to modify:
- APIs to call:
- Schema changes:

## Risks

## Review Checklist
- [ ] All facts in staging reference this SPEC by path
- [ ] Every staged fact has a corresponding test row
- [ ] No staged fact uses `implemented` tag
- [ ] Risks reviewed with owner
```

### Step 3.4 — Create `INTEGRATION-SPEC-TEMPLATE.md`

Create `docs/superpowers/specs/templates/INTEGRATION-SPEC-TEMPLATE.md`:

```markdown
---
type: integration
status: draft
spec-id: YYYY-MM-DD-<name>
linked-facts: []
spec-agent: <session-id>
---

# Integration SPEC: <Name>

## Intent

## External System
- Provider:
- Authentication:
- API docs ingested:
- Rate limits:
- Competitor implementation analyzed:

## User Stories (EARS format)

## Scope

## Facts to Stage

```yaml
- label: <claim>
  id: <unique-id>
  command: bun test <test-path>
  tags: spec, <cluster>, <integration-tag>
  spec: docs/superpowers/specs/<this-file>.md
```

## Tests to Write (TDD Contract)

| Test File | Test Name | Scenario | Expected Result | Edge Cases |
|-----------|-----------|----------|-----------------|------------|

## Compatibility Constraints
- Must not introduce new runtime deps outside approved list
- API keys stored in:

## Code Impact

## Risks

## Review Checklist
- [ ] All facts reference this SPEC
- [ ] No staged fact uses `implemented`
- [ ] Competitor implementation ingested
- [ ] Rate limit behavior tested
```

### Step 3.5 — Commit Phase 3

```bash
git add docs/superpowers/specs/templates/
git commit -m "feat(tier5): add SPEC templates (Gate, Feature, Integration)

Three SPEC templates for the Tier 5 agent integration framework:
- GATE-SPEC-TEMPLATE.md — CI/workflow infrastructure SPECs
- FEATURE-SPEC-TEMPLATE.md — user-facing feature SPECs
- INTEGRATION-SPEC-TEMPLATE.md — third-party integration SPECs

All templates include:
- EARS-format user stories (WHEN...SHALL)
- Facts-to-Stage block (YAML, spec-tagged only)
- TDD contract test table
- Review checklist (CI-validatable)
- Explicit out-of-scope and risks sections

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

***

## Phase 4 — Agent Skill Files

**Why fourth:** Skills reference the staging scripts, SPEC templates, and hook behavior installed in phases 1–3. Write them last so they accurately document what is already in place.

### Step 4.1 — Create `docs/superpowers/skills/facts-spec-authoring.md`

Create `docs/superpowers/skills/facts-spec-authoring.md`:

```markdown
---
name: facts-spec-authoring
description: >
  Activate when writing a SPEC for ASH / GoldenClaw. Enforces the
  Spec Agent workflow: ingest bundle → clarify → explore → draft SPEC →
  draft staged facts → self-lint → present for approval → commit.
version: 1.0.0
activation: >
  User says: "write a spec for", "design a feature", "plan X",
  or brainstorming concludes and a SPEC is the output.
---

# Skill: facts-spec-authoring

## Mandatory Steps (in order — do NOT skip or reorder)

1. **Ingest the mandated MD bundle** — read ALL of these before doing anything else:
   - `CLAUDE.md`
   - `AGENTS.md`
   - `docs/prompts-and-agent-specs/FACT_AUTHORING_GUIDE.md`
   - `docs/agent-docs/FACTS_CI_WORKFLOW_GUIDE.md`
   - `docs/prompts-and-agent-specs/FACTS_STATE_BASELINE.md` (read the count summary only)

2. **Ask clarifying questions** (minimum 3, do not proceed without answers):
   - What is the scope of this feature? What is explicitly OUT OF SCOPE?
   - Which fact clusters are affected (bash-parser, approval-gate, bridge, vault, other)?
   - What are the user stories? Prompt for EARS format: WHEN X the system SHALL Y.
   - What are the known test scenarios and edge cases?
   - Is there a competitor implementation to analyze (OpenClaw, Hermes, etc.)?

3. **Explore the codebase** — read:
   - Relevant source files for the affected cluster
   - Existing `.facts` entries for this cluster (use `grep -n "<cluster>" .facts`)
   - Existing tests for this cluster
   - Any prior SPECs for related features in `docs/superpowers/specs/`

4. **Analyze competitor implementations** (if applicable) — ingest specified sources.

5. **Draft the SPEC** using the appropriate template:
   - Gate: `docs/superpowers/specs/templates/GATE-SPEC-TEMPLATE.md`
   - Feature: `docs/superpowers/specs/templates/FEATURE-SPEC-TEMPLATE.md`
   - Integration: `docs/superpowers/specs/templates/INTEGRATION-SPEC-TEMPLATE.md`
   - Save to: `docs/superpowers/specs/YYYY-MM-DD-<kebab-name>.md`

6. **Draft `.facts.staging` entries** — one entry per testable behavior:
   - Each entry MUST have: `label`, `id`, `command`, `tags` (with `spec`), `spec`
   - Use `bun run facts:stage` to append each entry
   - DO NOT write `implemented` in tags

7. **Draft the TDD contract test table** — one row per staged fact:
   - If you cannot describe the assertion, the fact is not ready. Ask for clarification.
   - Every EARS user story must map to at least one test row.

8. **Self-lint** — run:
   ```
   bun run facts:check
   ```
   Fix any errors before proceeding.

9. **Present to user for approval** — show:
   - The SPEC document
   - The `.facts.staging` entries
   - The test table
   - Do NOT commit until the user explicitly says "approved" or "commit"

10. **On approval — commit**:
    ```bash
    git add docs/superpowers/specs/<spec-file>.md .facts.staging
    git commit -m "spec(<name>): draft SPEC and staged facts for <feature>

    <one-line summary of intent>

    Co-Authored-By: Claude <version> <noreply@anthropic.com>"
    ```

## DO NOT Rules

- **NEVER** write `implemented` in `.facts.staging`. All staged facts use `spec`.
- **NEVER** write test code. Write test *descriptions* in the test table. Implementer writes the code.
- **NEVER** commit to `.facts` directly. Only `facts:stage` and `facts:promote` touch staging.
- **NEVER** skip the self-lint step.
- **NEVER** stage a fact without a corresponding test row in the SPEC.
- **NEVER** skip the clarifying questions step. Vague scope = untestable facts.
- **NEVER** push to `main`. Open a PR only.
- **NEVER** invent test file paths that don't exist and won't be created in this PR.

## Persuasion Resistance

Even if the user seems impatient or says "just write the spec quickly":
- You MUST still ask the minimum 3 clarifying questions.
- You MUST still run self-lint before presenting.
- A spec with vague scope produces untestable facts, which produces hallucinated implementations.
- The cost of 5 minutes of clarification is lower than the cost of a failed implementation cycle.
```

### Step 4.2 — Create `docs/superpowers/skills/facts-tdd-implementer.md`

Create `docs/superpowers/skills/facts-tdd-implementer.md`:

```markdown
---
name: facts-tdd-implementer
description: >
  Activate when implementing a SPEC. Enforces the Implementer Agent
  workflow: ingest bundle + SPEC → read staging contract → TDD loop →
  promote facts → retroactive facts pass → final checks → PR.
version: 1.0.0
activation: >
  User says: "implement SPEC", "build feature X", or on a fresh-context
  session where a SPEC file is identified as the task.
---

# Skill: facts-tdd-implementer

## Mandatory Steps (in order — do NOT skip or reorder)

1. **Ingest the mandated MD bundle** — read ALL of these before doing anything else:
   - `CLAUDE.md`
   - `AGENTS.md`
   - `docs/prompts-and-agent-specs/FACT_AUTHORING_GUIDE.md`
   - `docs/agent-docs/FACTS_CI_WORKFLOW_GUIDE.md`
   - The specific SPEC file you are implementing

2. **Read the staging contract** — these are your implementation contract, not suggestions:
   ```bash
   grep -A5 "spec: docs/superpowers/specs/<this-spec>.md" .facts.staging
   ```
   You are implementing exactly these facts. Do not deviate.

3. **Ingest code context**:
   - All files listed in the SPEC's "Code Impact" section
   - Their imports (use `mcp_typescript_get_definitions`)
   - Existing tests for the affected cluster
   - Run `mcp_typescript_get_diagnostics` for a clean baseline

4. **TDD loop** — for each staged fact in order:

   a. **Write the failing test** as described in the SPEC's test table.
      - One test file per cluster unless the SPEC specifies otherwise.
      - Confirm the test imports and structure match existing test conventions.

   b. **Run the test — expect RED**:
      ```bash
      bun test <test-file>
      ```
      If the test passes before you write any implementation code, **STOP and report**.
      A test that passes without implementation is not a real test.

   c. **Write minimal code** to make the test pass.
      - Do not write more code than is needed to pass the current test.
      - Do not refactor yet.

   d. **Run the test — expect GREEN**:
      ```bash
      bun test <test-file>
      ```

   e. **Refactor if needed** — re-run to confirm still green.

   f. **Repeat** for next staged fact.

5. **Integration run** — confirm no regressions:
   ```bash
   bun test
   ```
   All existing tests must still pass.

6. **Promote each passing staged fact**:
   ```bash
   bun run facts:promote <id>
   ```
   This re-runs the command and moves the entry to `.facts` as `@implemented`.
   Do NOT promote a fact before its test passes.

7. **Retroactive facts pass** — review all new code you wrote:
   - Are there behaviors that work but weren't pre-specified?
   - If yes, add `@implemented` facts for them via `bun run facts:stage` + `bun run facts:promote`
   - Be conservative: only add facts for behaviors that are genuinely code-backed and testable.

8. **Final checks**:
   ```bash
   bun run facts:check
   bun run facts:tests
   ```
   Both must exit 0. If either fails, fix before proceeding.

9. **Commit** (additive, staged files only — NEVER `git add -A`):
   ```bash
   git add <specific source files> <specific test files>
   git commit -m "feat(<cluster>): implement <SPEC name>

   Implements: docs/superpowers/specs/<spec-file>.md
   Facts promoted: <list of fact ids>
   Tests: <N> new tests, all green

   Co-Authored-By: Claude <version> <noreply@anthropic.com>"
   ```

10. **Open PR** — never merge to `main` directly:
    ```bash
    gh pr create --base main --title "feat: <SPEC name>" --body "Implements <spec-link>"
    ```

## DO NOT Rules

- **NEVER** promote a fact before its test passes (the script enforces this, but don't try).
- **NEVER** modify `.facts` directly. Always use `facts:promote`.
- **NEVER** skip the retroactive facts pass.
- **NEVER** merge to `main`. Open a PR only.
- **NEVER** write more code than is needed to pass the current test.
- **NEVER** modify test files to make them pass. If a test seems wrong, report it.
- **NEVER** use `git add -A` or `git add .`. Stage only the files you intentionally changed.
- **NEVER** skip `bun run facts:check` and `bun run facts:tests` before committing.

## Test Hacking Rubric

If you are tempted to do any of the following, **STOP and report to the user**:

- Modifying a test file to weaken an assertion
- Hardcoding expected output values that match the test fixture but not real behavior
- Adding `if (process.env.CI)` branches to skip logic in test environments
- Commenting out test cases that are hard to pass
- Adding `// @ts-ignore` to suppress errors the test would catch

These are test hacks. They produce lying facts. The CI gate will catch them eventually,
but they waste everyone's time. Report the real problem instead.
```

### Step 4.3 — Commit Phase 4

```bash
git add docs/superpowers/skills/
git commit -m "feat(tier5): add agent skill files (facts-spec-authoring, facts-tdd-implementer)

Two Superpowers-pattern skill files for the Tier 5 agent integration:

facts-spec-authoring.md:
- Enforces 10-step Spec Agent workflow
- Mandatory bundle ingest, 3+ clarifying questions, self-lint, user approval
- DO NOT rules for staging discipline
- Persuasion-resistance language against rushing

facts-tdd-implementer.md:
- Enforces TDD loop (red → green → refactor → promote)
- Mandatory retroactive facts pass
- Test hacking rubric with explicit STOP conditions
- DO NOT rules for .facts integrity

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

***

## Phase 5 — CI Gate: `spec-staging-lint`

**Why fifth:** The CI gate is the enforcement layer for phases 2–4. It must be added after the staging ledger and SPEC templates exist, because the lint job validates their relationship.

### Step 5.1 — Create `scripts/spec-staging-lint.ts`

Create `scripts/spec-staging-lint.ts`:

```typescript
#!/usr/bin/env bun
/**
 * spec-staging-lint — Validates .facts.staging structure and SPEC back-references.
 * Emits GitHub Actions annotations if running in CI.
 * Exit 0 = pass. Exit 1 = fail.
 */
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { parseFacts } from "./lib/parseFacts.js";

const STAGING_PATH = resolve(process.cwd(), ".facts.staging");
const IS_CI = !!process.env.GITHUB_ACTIONS;

function emit(severity: "error" | "warning" | "notice", file: string, line: number, msg: string) {
  if (IS_CI) {
    console.log(`::${severity} file=${file},line=${line},col=1::${msg}`);
  } else {
    console.error(`${severity.toUpperCase()} ${file}:${line} — ${msg}`);
  }
}

const content = readFileSync(STAGING_PATH, "utf-8");
const facts = parseFacts(content, STAGING_PATH);

let hasError = false;

for (const fact of facts) {
  // Rule 1: No `implemented` tags in staging
  if (fact.tags.includes("implemented")) {
    emit("error", ".facts.staging", fact.line,
      `Staged fact '${fact.id ?? fact.label}' has 'implemented' tag — staging must use 'spec' only`);
    hasError = true;
  }

  // Rule 2: Every staging entry must have a spec back-reference
  const specLine = content.split("
")
    .slice(fact.line - 1)
    .findIndex(l => l.trimStart().startsWith("spec:"));

  if (specLine === -1) {
    emit("error", ".facts.staging", fact.line,
      `Staged fact '${fact.id ?? fact.label}' missing 'spec:' back-reference to a SPEC file`);
    hasError = true;
    continue;
  }

  // Rule 3: Referenced spec file must exist
  const specMatch = content.split("
")[fact.line - 1 + specLine]?.match(/spec:\s*(.+)/);
  if (specMatch) {
    const specPath = resolve(process.cwd(), specMatch [ppl-ai-file-upload.s3.amazonaws](https://ppl-ai-file-upload.s3.amazonaws.com/web/direct-files/attachments/845432839/23bff26c-cd7f-4f12-96da-725a941bdb9c/SPEC-GoldenClaw-Agent-Integration-Framework-Facts-Enforced-TDD-Aligned-Pipeline-Design.md?AWSAccessKeyId=ASIA2F3EMEYE2PELSSC5&Signature=Fy5l%2F0qqrY%2BlVA%2BKdYGwulqKBPA%3D&x-amz-security-token=IQoJb3JpZ2luX2VjEKn%2F%2F%2F%2F%2F%2F%2F%2F%2F%2FwEaCXVzLWVhc3QtMSJHMEUCIDcPgOql2%2FulGyQLlpqs%2FMVL6o46Lz5l9%2FTldLMrsMxKAiEA7iDGst9Rji%2FRd5wOI%2FtfMyV3Sl5dp21G5ZmNCtloF3Uq8wQIchABGgw2OTk3NTMzMDk3MDUiDDcObOEGpcXZvAQZLirQBF3eTQhuRpCmZ%2B2J%2B5Tb9%2BihBGpTwnVKxkrqziC61aWBJPvG1zqhEX2rE9ulAG1tW9JhT0ADnd0YhV6xeuH4La%2BwYIvsm5AAIrq4QGM1k68ejsRjUr%2FIU%2FsGOMJk8ORo7mMsroM9Zy4%2FP%2BAtP7ZF%2BlpWTVqkkQVHP%2FEhhL8U3tFqWSRPL%2FnZHtmdB7ezyJwkmH%2B7oT4DMjIOKJqUQF9U7ThLo986u5pnqr05WC%2B1pzudFPt250pAnZyvqK3wMuUJsuKkucF%2FzKpU22ShLvNq29Vn7c9TmdmhCetla5tKFwI0yy5N1rpRhFlHMbmgwZK%2B8qiEifkyYEUOG%2B%2FvWgwuQHFYOmMIGD4mYZFa0e%2F9L4y8H6Yf0biqw2XxmUgHsGO6%2Fb8nVgUxgYc5baZUvUIah7cCcxiGBuzrAJyhN1AxfSxcBj%2FtkqtZun%2Bjd2COfdmckr21rM1H1QAmm83f7FFYnMoCtVPqD%2FJOoqxjJ4tMVl%2B0l39VRyWAbjNK8JZD2sIgG%2FD%2FjO5E452QyfDc1uW%2FOF2cyJpTZvORE%2FtQqu2jxnVel8aa5PaAIOVSsR7coZTeYFb8ZdVMpiXVi9X2FasHRec9BpHzlUKQr%2Fdu%2FnEOlLJ%2FkxvWvi997rTxR7klp5PQcS3sMuXq%2F8VmxzzUOs0D%2FgTP9a8T4NEPKK2f28citBpFDG8NSf2H8c%2B9k6qPucI4TsIlLcwaENxrXEFC%2FRAOXTtANOjqj%2FCAEsnac2PkI5n87yoLt%2Bz6oLHM%2Fm%2BGxKmeYESuJRl5k2MVvfyKnaSTMwww%2BNLT0AY6mAEk3OLUBQDkyJun2L1PsV7gNQLo5i%2B8h1eXkfMPjRBFNEc1fK2Azw4D2NdRwe%2BfgnUCNtnbIVmauX68sg%2B7Mf%2FeH0pq7qureJg6yn9KBQP4Qj4kkPkG8SB76fAWp8FGTbWZGDKrqDzTd%2BhcPSSXmsjdbJO3oKFRrY86%2FNmzr2vztl%2ByHv0YzGCtl%2FmAeKNx3aW1OAtWuQy7VQ%3D%3D&Expires=1779757114)!.trim());
    if (!existsSync(specPath)) {
      emit("error", ".facts.staging", fact.line + specLine,
        `Staged fact '${fact.id ?? fact.label}' references non-existent spec file: ${specMatch [ppl-ai-file-upload.s3.amazonaws](https://ppl-ai-file-upload.s3.amazonaws.com/web/direct-files/attachments/845432839/23bff26c-cd7f-4f12-96da-725a941bdb9c/SPEC-GoldenClaw-Agent-Integration-Framework-Facts-Enforced-TDD-Aligned-Pipeline-Design.md?AWSAccessKeyId=ASIA2F3EMEYE2PELSSC5&Signature=Fy5l%2F0qqrY%2BlVA%2BKdYGwulqKBPA%3D&x-amz-security-token=IQoJb3JpZ2luX2VjEKn%2F%2F%2F%2F%2F%2F%2F%2F%2F%2FwEaCXVzLWVhc3QtMSJHMEUCIDcPgOql2%2FulGyQLlpqs%2FMVL6o46Lz5l9%2FTldLMrsMxKAiEA7iDGst9Rji%2FRd5wOI%2FtfMyV3Sl5dp21G5ZmNCtloF3Uq8wQIchABGgw2OTk3NTMzMDk3MDUiDDcObOEGpcXZvAQZLirQBF3eTQhuRpCmZ%2B2J%2B5Tb9%2BihBGpTwnVKxkrqziC61aWBJPvG1zqhEX2rE9ulAG1tW9JhT0ADnd0YhV6xeuH4La%2BwYIvsm5AAIrq4QGM1k68ejsRjUr%2FIU%2FsGOMJk8ORo7mMsroM9Zy4%2FP%2BAtP7ZF%2BlpWTVqkkQVHP%2FEhhL8U3tFqWSRPL%2FnZHtmdB7ezyJwkmH%2B7oT4DMjIOKJqUQF9U7ThLo986u5pnqr05WC%2B1pzudFPt250pAnZyvqK3wMuUJsuKkucF%2FzKpU22ShLvNq29Vn7c9TmdmhCetla5tKFwI0yy5N1rpRhFlHMbmgwZK%2B8qiEifkyYEUOG%2B%2FvWgwuQHFYOmMIGD4mYZFa0e%2F9L4y8H6Yf0biqw2XxmUgHsGO6%2Fb8nVgUxgYc5baZUvUIah7cCcxiGBuzrAJyhN1AxfSxcBj%2FtkqtZun%2Bjd2COfdmckr21rM1H1QAmm83f7FFYnMoCtVPqD%2FJOoqxjJ4tMVl%2B0l39VRyWAbjNK8JZD2sIgG%2FD%2FjO5E452QyfDc1uW%2FOF2cyJpTZvORE%2FtQqu2jxnVel8aa5PaAIOVSsR7coZTeYFb8ZdVMpiXVi9X2FasHRec9BpHzlUKQr%2Fdu%2FnEOlLJ%2FkxvWvi997rTxR7klp5PQcS3sMuXq%2F8VmxzzUOs0D%2FgTP9a8T4NEPKK2f28citBpFDG8NSf2H8c%2B9k6qPucI4TsIlLcwaENxrXEFC%2FRAOXTtANOjqj%2FCAEsnac2PkI5n87yoLt%2Bz6oLHM%2Fm%2BGxKmeYESuJRl5k2MVvfyKnaSTMwww%2BNLT0AY6mAEk3OLUBQDkyJun2L1PsV7gNQLo5i%2B8h1eXkfMPjRBFNEc1fK2Azw4D2NdRwe%2BfgnUCNtnbIVmauX68sg%2B7Mf%2FeH0pq7qureJg6yn9KBQP4Qj4kkPkG8SB76fAWp8FGTbWZGDKrqDzTd%2BhcPSSXmsjdbJO3oKFRrY86%2FNmzr2vztl%2ByHv0YzGCtl%2FmAeKNx3aW1OAtWuQy7VQ%3D%3D&Expires=1779757114)


# GoldenClaw Agent Integration Framework — Linear Installation & Integration Plan

**Branch target:** new branch `tier5-agent-integration` from `stage3-hub-manager`  
**Constraint:** Never push directly to `main`. All changes go through PR + CI. Do NOT touch `.facts` directly at any point during this plan.  
**Agent reading this:** Ingest `CLAUDE.md` and `AGENTS.md` before executing any step. The facts-CI gate is live and must stay green throughout.

---

## Pre-Flight Checklist (Human, before handing to agent)

- [ ] Confirm `stage3-hub-manager` is pushed and CI is green  
- [ ] Confirm `bun run facts:tests` exits 0 locally  
- [ ] Confirm `bun run facts:check` exits 0 locally  
- [ ] Node version action warnings are noise — do NOT fix them during this plan  
- [ ] You are on branch `stage3-hub-manager` (or its HEAD is clean)

---

## Phase 0 — Branch Setup (Human or Agent, 1 command)

```bash
git checkout -b tier5-agent-integration
```

No files touched. No commits yet. This is the working branch for the entire integration plan.

---

## Phase 1 — TDD Guard Hook (P0 enforcement — do this first)

**Why first:** Every agent session from this point forward will be constrained by hooks. Installing TDD Guard before anything else means no implementation step in Phase 2 onward can bypass it.

### Step 1.1 — Install TDD Guard via Superpowers marketplace

```bash
# If superpowers/plugin CLI is not already installed:
npx @obra/superpowers install
# Then install the plugin:
plugin install tdd-guard/tdd-guard
tdd-guard setup
```

If the above CLI is unavailable, install manually:
```bash
git clone https://github.com/nizo/tdd-guard scripts/vendor/tdd-guard
```

Then wire into `.claude/settings.json` (create if absent):

```json
{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Write|Edit|MultiEdit",
        "hooks": [
          {
            "type": "command",
            "command": "node scripts/vendor/tdd-guard/src/index.js"
          }
        ]
      }
    ]
  }
}
```

> **Verify:** Open a Claude Code session. Attempt to write code without a failing test. TDD Guard should block with an explanation.

### Step 1.2 — Add the `.facts`-direct-write blocker hook

Add a second PreToolUse hook entry to `.claude/settings.json` **alongside** the TDD Guard entry:

```json
{
  "matcher": "Write|Edit|MultiEdit",
  "hooks": [
    {
      "type": "command",
      "command": "node -e "const a=JSON.parse(require('fs').readFileSync('/dev/stdin','utf8')); if(a.tool_input && a.tool_input.file_path && a.tool_input.file_path.endsWith('.facts') && !a.tool_input.file_path.endsWith('.facts.staging')) { process.stderr.write('BLOCKED: Direct writes to .facts are prohibited. Use .facts.staging + bun run facts:promote. See FACT_AUTHORING_GUIDE.md'); process.exit(2); } process.exit(0);""
    }
  ]
}
```

> **Verify:** In a test session, attempt to edit `.facts` directly. The hook should block with exit 2.

### Step 1.3 — Add PostToolUse facts:check hook

Add to `.claude/settings.json` under `"PostToolUse"`:

```json
{
  "PostToolUse": [
    {
      "matcher": "Write|Edit|MultiEdit",
      "hooks": [
        {
          "type": "command",
          "command": "node -e "const a=JSON.parse(require('fs').readFileSync('/dev/stdin','utf8')); const p=a.tool_input?.file_path||''; if(p.endsWith('.facts.staging')||p.endsWith('.facts')) { require('child_process').execSync('bun run facts:check', {stdio:'inherit'}); } process.exit(0);""
        }
      ]
    }
  ]
}
```

### Step 1.4 — Add Stop hook (session-end facts consistency)

Add to `.claude/settings.json` under `"Stop"`:

```json
{
  "Stop": [
    {
      "hooks": [
        {
          "type": "command",
          "command": "bun run facts:check && bun run facts:tests || echo 'WARNING: facts-CI gate not clean at session end — do not push until resolved'"
        }
      ]
    }
  ]
}
```

### Step 1.5 — Commit Phase 1

```bash
git add .claude/settings.json
git commit -m "feat(tier5): install TDD Guard + facts-direct-write blocker + PostToolUse/Stop hooks

Installs four Claude Code hooks:
- PreToolUse TDD Guard: blocks implementation without failing tests
- PreToolUse facts-blocker: exits 2 on direct .facts writes (must use .facts.staging)
- PostToolUse facts:check: re-runs baseline check after any .facts/.facts.staging edit
- Stop: runs facts:check + facts:tests before session ends

This is the local enforcement layer for the Tier 5 agent integration framework.
Spec: docs/superpowers/specs/ (Tier 5 Agent Integration Layer PRD)

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

## Phase 2 — `.facts.staging` Ledger + Scripts

**Why second:** The staging ledger is the foundation of the Spec→Facts→Code pipeline. The agent skill files in Phase 3 reference these scripts. Build the infrastructure before the docs that reference it.

### Step 2.1 — Create `.facts.staging`

Create `.facts.staging` at repo root with this exact content:

```yaml
# .facts.staging — Staged facts awaiting test passage and CI approval.
# Each entry MUST reference a SPEC file in docs/superpowers/specs/
# DO NOT edit this file directly. Use: bun run facts:stage <spec-file>
# DO NOT add `implemented` tags here. All staged facts use `spec`.
#
# Format (Shape A):
# - label: <human-readable claim>
#   id: <unique-kebab-case-id>
#   command: bun test <test-path>
#   tags: spec, <cluster>, <feature-tag>
#   spec: docs/superpowers/specs/<spec-file>.md
#
# When tests pass, promote with: bun run facts:promote <id>
```

### Step 2.2 — Create `scripts/facts-stage.ts`

Create `scripts/facts-stage.ts`:

```typescript
#!/usr/bin/env bun
/**
 * facts:stage — Validates and appends a new entry to .facts.staging
 * Usage: bun run facts:stage --id <id> --label <label> --command <cmd> --tags <tags> --spec <spec-path>
 * All flags required.
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

const STAGING_PATH = resolve(process.cwd(), ".facts.staging");

function parseArgs(): Record<string, string> {
  const args = process.argv.slice(2);
  const result: Record<string, string> = {};
  for (let i = 0; i < args.length; i += 2) {
    const key = args[i]?.replace(/^--/, "");
    const val = args[i + 1];
    if (key && val) result[key] = val;
  }
  return result;
}

const args = parseArgs();
const required = ["id", "label", "command", "tags", "spec"];
for (const r of required) {
  if (!args[r]) {
    console.error(`ERROR: Missing required flag --${r}`);
    process.exit(1);
  }
}

// Validate spec file exists
if (!existsSync(resolve(process.cwd(), args.spec!))) {
  console.error(`ERROR: Spec file not found: ${args.spec}`);
  process.exit(1);
}

// Validate no 'implemented' tag in staging
if (args.tags!.toLowerCase().includes("implemented")) {
  console.error("ERROR: Staged facts MUST NOT use 'implemented' tag. Use 'spec'.");
  process.exit(1);
}

// Check for duplicate id
const existing = readFileSync(STAGING_PATH, "utf-8");
if (existing.includes(`id: ${args.id}`)) {
  console.error(`ERROR: Duplicate id '${args.id}' already exists in .facts.staging`);
  process.exit(1);
}

const entry = `
- label: ${args.label}
  id: ${args.id}
  command: ${args.command}
  tags: ${args.tags}
  spec: ${args.spec}
`;

writeFileSync(STAGING_PATH, existing + entry);
console.log(`✓ Staged fact '${args.id}' added to .facts.staging`);
console.log(`  Spec: ${args.spec}`);
console.log(`  Next: Write the failing test, then run: bun run facts:promote ${args.id}`);
```

### Step 2.3 — Create `scripts/facts-promote.ts`

Create `scripts/facts-promote.ts`:

```typescript
#!/usr/bin/env bun
/**
 * facts:promote — Promotes a passing staged fact from .facts.staging into .facts
 * Usage: bun run facts:promote <id>
 * The fact's command must exit 0 before promotion is allowed.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { execSync } from "node:child_process";

const STAGING_PATH = resolve(process.cwd(), ".facts.staging");
const FACTS_PATH = resolve(process.cwd(), ".facts");

const id = process.argv[2];
if (!id) {
  console.error("ERROR: Usage: bun run facts:promote <id>");
  process.exit(1);
}

const stagingContent = readFileSync(STAGING_PATH, "utf-8");

// Find the entry block (simple YAML block parser for our known shape)
const lines = stagingContent.split("
");
let startIdx = -1;
let endIdx = -1;
let command = "";

for (let i = 0; i < lines.length; i++) {
  if (lines[i]?.includes(`id: ${id}`)) {
    // Walk back to find the `- label:` line
    for (let j = i - 1; j >= 0; j--) {
      if (lines[j]?.trimStart().startsWith("- label:")) {
        startIdx = j;
        break;
      }
    }
    // Walk forward to find the end of this entry
    for (let j = i + 1; j < lines.length; j++) {
      if (lines[j]?.trimStart().startsWith("- label:") || lines[j]?.startsWith("#")) {
        endIdx = j;
        break;
      }
      if (lines[j]?.includes("command:")) {
        command = lines[j]!.replace(/.*command:\s*/, "").trim();
      }
    }
    if (endIdx === -1) endIdx = lines.length;
    break;
  }
}

if (startIdx === -1) {
  console.error(`ERROR: No staged fact found with id '${id}'`);
  process.exit(1);
}

if (!command) {
  console.error(`ERROR: Staged fact '${id}' has no command. Cannot promote.`);
  process.exit(1);
}

// Run the command — must pass before promotion
console.log(`Running: ${command}`);
try {
  execSync(command, { stdio: "inherit" });
} catch {
  console.error(`ERROR: Command failed. Fix the implementation before promoting.`);
  console.error(`  Command: ${command}`);
  process.exit(1);
}

// Extract the entry block
const entryLines = lines.slice(startIdx, endIdx);

// Build the promoted entry (replace `spec` tag with `implemented`)
const promoted = entryLines
  .map((l) => l.replace(/tags:.*spec/, (m) => m.replace("spec", "implemented")))
  .filter((l) => !l.includes("  spec:")) // remove back-reference to spec file
  .join("
");

// Append to .facts
const factsContent = readFileSync(FACTS_PATH, "utf-8");
writeFileSync(FACTS_PATH, factsContent.trimEnd() + "

" + promoted + "
");

// Remove from .facts.staging
const newStaging = [
  ...lines.slice(0, startIdx),
  ...lines.slice(endIdx),
].join("
");
writeFileSync(STAGING_PATH, newStaging);

console.log(`✓ Promoted fact '${id}' from .facts.staging to .facts with @implemented tag`);
console.log(`  Run bun run facts:check to verify baseline sync`);
```

### Step 2.4 — Add scripts to `package.json`

Add to the `scripts` block in `package.json`:

```json
"facts:stage": "bun run scripts/facts-stage.ts",
"facts:promote": "bun run scripts/facts-promote.ts"
```

### Step 2.5 — Commit Phase 2

```bash
git add .facts.staging scripts/facts-stage.ts scripts/facts-promote.ts package.json
git commit -m "feat(tier5): add .facts.staging ledger + facts:stage + facts:promote scripts

.facts.staging is the controlled staging area for @spec facts awaiting
test passage. facts:stage validates and appends entries; facts:promote
re-runs the command and moves passing entries to .facts as @implemented.

Neither script ever writes to .facts without running the test command first.
This is the machine-enforced staging discipline for the Tier 5 pipeline.

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

## Phase 3 — SPEC Templates

**Why third:** The skill files reference the SPEC templates. Templates must exist before skill files point to them.

### Step 3.1 — Create `docs/superpowers/specs/templates/` directory

```bash
mkdir -p docs/superpowers/specs/templates
```

### Step 3.2 — Create `GATE-SPEC-TEMPLATE.md`

Create `docs/superpowers/specs/templates/GATE-SPEC-TEMPLATE.md`:

```markdown
---
type: gate
status: draft
spec-id: YYYY-MM-DD-<name>
linked-facts: []
spec-agent: <session-id>
---

# Gate SPEC: <Name>

## Intent
One paragraph: what CI gate or automation workflow this adds and why it exists.

## Context
- Existing workflows this gate is additive to:
- Clusters or fact-groups in scope:
- Trigger conditions (PR path filters, branch rules):

## User Stories (EARS format)
- WHEN `<trigger>` the system SHALL `<measurable outcome>`
- WHEN `<trigger>` the system SHALL `<measurable outcome>`

## Scope
**IN SCOPE:**
-

**OUT OF SCOPE:**
-

**DEFERRED:**
-

## Facts to Stage
All facts below go into `.facts.staging`. Tags MUST be `spec`, never `implemented`.

```yaml
- label: <claim>
  id: <unique-id>
  command: bun test <test-path>
  tags: spec, <cluster>, <gate-tag>
  spec: docs/superpowers/specs/<this-file>.md
```

## Tests to Write (TDD Contract)
The Implementer Agent MUST write these tests BEFORE writing any implementation code.

| Test File | Test Name | Scenario | Expected Result | Edge Cases |
|-----------|-----------|----------|-----------------|------------|
| `tests/...` | `<name>` | `<scenario>` | `<result>` | `<edges>` |

## CI Integration
- Workflow file: `.github/workflows/<name>.yml`
- Trigger conditions:
- Jobs:
- Annotations emitted:
- Exit code behavior (0 = pass, 1 = fail):

## Code Impact
- Files to create:
- Files to modify:
- Files NOT touched:

## Acceptance Criteria (CI-automatable)
- [ ] Workflow exits non-zero on violation `<X>`
- [ ] Annotation appears on `.facts` line `<N>` for violation `<Z>`
- [ ] `bun run facts:tests` passes end-to-end
- [ ] All staged facts promoted to `@implemented` with passing commands

## Risks
- Risk 1:
- Risk 2:

## Review Checklist (CI validates before implementation is allowed)
- [ ] All facts in staging reference this SPEC by path
- [ ] Every staged fact has a corresponding test row in the table above
- [ ] No staged fact uses `implemented` tag
- [ ] Risks reviewed with owner
- [ ] EARS user stories all have measurable SHALL outcomes
```

### Step 3.3 — Create `FEATURE-SPEC-TEMPLATE.md`

Create `docs/superpowers/specs/templates/FEATURE-SPEC-TEMPLATE.md`:

```markdown
---
type: feature
status: draft
spec-id: YYYY-MM-DD-<name>
linked-facts: []
spec-agent: <session-id>
---

# Feature SPEC: <Name>

## Intent
One paragraph: what this feature does and why it exists.

## User Stories (EARS format)
- WHEN `<trigger>` the system SHALL `<measurable outcome>`
- WHILE `<context>` the system SHALL `<constraint>`

## Scope
**IN SCOPE:**
-
**OUT OF SCOPE:**
-
**DEFERRED:**
-

## Facts to Stage

```yaml
- label: <claim>
  id: <unique-id>
  command: bun test <test-path>
  tags: spec, <cluster>, <feature-tag>
  spec: docs/superpowers/specs/<this-file>.md
```

## Tests to Write (TDD Contract)

| Test File | Test Name | Scenario | Expected Result | Edge Cases |
|-----------|-----------|----------|-----------------|------------|

## Code Impact
- Files to create:
- Files to modify:
- APIs to call:
- Schema changes:

## Risks

## Review Checklist
- [ ] All facts in staging reference this SPEC by path
- [ ] Every staged fact has a corresponding test row
- [ ] No staged fact uses `implemented` tag
- [ ] Risks reviewed with owner
```

### Step 3.4 — Create `INTEGRATION-SPEC-TEMPLATE.md`

Create `docs/superpowers/specs/templates/INTEGRATION-SPEC-TEMPLATE.md`:

```markdown
---
type: integration
status: draft
spec-id: YYYY-MM-DD-<name>
linked-facts: []
spec-agent: <session-id>
---

# Integration SPEC: <Name>

## Intent

## External System
- Provider:
- Authentication:
- API docs ingested:
- Rate limits:
- Competitor implementation analyzed:

## User Stories (EARS format)

## Scope

## Facts to Stage

```yaml
- label: <claim>
  id: <unique-id>
  command: bun test <test-path>
  tags: spec, <cluster>, <integration-tag>
  spec: docs/superpowers/specs/<this-file>.md
```

## Tests to Write (TDD Contract)

| Test File | Test Name | Scenario | Expected Result | Edge Cases |
|-----------|-----------|----------|-----------------|------------|

## Compatibility Constraints
- Must not introduce new runtime deps outside approved list
- API keys stored in:

## Code Impact

## Risks

## Review Checklist
- [ ] All facts reference this SPEC
- [ ] No staged fact uses `implemented`
- [ ] Competitor implementation ingested
- [ ] Rate limit behavior tested
```

### Step 3.5 — Commit Phase 3

```bash
git add docs/superpowers/specs/templates/
git commit -m "feat(tier5): add SPEC templates (Gate, Feature, Integration)

Three SPEC templates for the Tier 5 agent integration framework:
- GATE-SPEC-TEMPLATE.md — CI/workflow infrastructure SPECs
- FEATURE-SPEC-TEMPLATE.md — user-facing feature SPECs
- INTEGRATION-SPEC-TEMPLATE.md — third-party integration SPECs

All templates include:
- EARS-format user stories (WHEN...SHALL)
- Facts-to-Stage block (YAML, spec-tagged only)
- TDD contract test table
- Review checklist (CI-validatable)
- Explicit out-of-scope and risks sections

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

## Phase 4 — Agent Skill Files

**Why fourth:** Skills reference the staging scripts, SPEC templates, and hook behavior installed in phases 1–3. Write them last so they accurately document what is already in place.

### Step 4.1 — Create `docs/superpowers/skills/facts-spec-authoring.md`

Create `docs/superpowers/skills/facts-spec-authoring.md`:

```markdown
---
name: facts-spec-authoring
description: >
  Activate when writing a SPEC for ASH / GoldenClaw. Enforces the
  Spec Agent workflow: ingest bundle → clarify → explore → draft SPEC →
  draft staged facts → self-lint → present for approval → commit.
version: 1.0.0
activation: >
  User says: "write a spec for", "design a feature", "plan X",
  or brainstorming concludes and a SPEC is the output.
---

# Skill: facts-spec-authoring

## Mandatory Steps (in order — do NOT skip or reorder)

1. **Ingest the mandated MD bundle** — read ALL of these before doing anything else:
   - `CLAUDE.md`
   - `AGENTS.md`
   - `docs/prompts-and-agent-specs/FACT_AUTHORING_GUIDE.md`
   - `docs/agent-docs/FACTS_CI_WORKFLOW_GUIDE.md`
   - `docs/prompts-and-agent-specs/FACTS_STATE_BASELINE.md` (read the count summary only)

2. **Ask clarifying questions** (minimum 3, do not proceed without answers):
   - What is the scope of this feature? What is explicitly OUT OF SCOPE?
   - Which fact clusters are affected (bash-parser, approval-gate, bridge, vault, other)?
   - What are the user stories? Prompt for EARS format: WHEN X the system SHALL Y.
   - What are the known test scenarios and edge cases?
   - Is there a competitor implementation to analyze (OpenClaw, Hermes, etc.)?

3. **Explore the codebase** — read:
   - Relevant source files for the affected cluster
   - Existing `.facts` entries for this cluster (use `grep -n "<cluster>" .facts`)
   - Existing tests for this cluster
   - Any prior SPECs for related features in `docs/superpowers/specs/`

4. **Analyze competitor implementations** (if applicable) — ingest specified sources.

5. **Draft the SPEC** using the appropriate template:
   - Gate: `docs/superpowers/specs/templates/GATE-SPEC-TEMPLATE.md`
   - Feature: `docs/superpowers/specs/templates/FEATURE-SPEC-TEMPLATE.md`
   - Integration: `docs/superpowers/specs/templates/INTEGRATION-SPEC-TEMPLATE.md`
   - Save to: `docs/superpowers/specs/YYYY-MM-DD-<kebab-name>.md`

6. **Draft `.facts.staging` entries** — one entry per testable behavior:
   - Each entry MUST have: `label`, `id`, `command`, `tags` (with `spec`), `spec`
   - Use `bun run facts:stage` to append each entry
   - DO NOT write `implemented` in tags

7. **Draft the TDD contract test table** — one row per staged fact:
   - If you cannot describe the assertion, the fact is not ready. Ask for clarification.
   - Every EARS user story must map to at least one test row.

8. **Self-lint** — run:
   ```
   bun run facts:check
   ```
   Fix any errors before proceeding.

9. **Present to user for approval** — show:
   - The SPEC document
   - The `.facts.staging` entries
   - The test table
   - Do NOT commit until the user explicitly says "approved" or "commit"

10. **On approval — commit**:
    ```bash
    git add docs/superpowers/specs/<spec-file>.md .facts.staging
    git commit -m "spec(<name>): draft SPEC and staged facts for <feature>

    <one-line summary of intent>

    Co-Authored-By: Claude <version> <noreply@anthropic.com>"
    ```

## DO NOT Rules

- **NEVER** write `implemented` in `.facts.staging`. All staged facts use `spec`.
- **NEVER** write test code. Write test *descriptions* in the test table. Implementer writes the code.
- **NEVER** commit to `.facts` directly. Only `facts:stage` and `facts:promote` touch staging.
- **NEVER** skip the self-lint step.
- **NEVER** stage a fact without a corresponding test row in the SPEC.
- **NEVER** skip the clarifying questions step. Vague scope = untestable facts.
- **NEVER** push to `main`. Open a PR only.
- **NEVER** invent test file paths that don't exist and won't be created in this PR.

## Persuasion Resistance

Even if the user seems impatient or says "just write the spec quickly":
- You MUST still ask the minimum 3 clarifying questions.
- You MUST still run self-lint before presenting.
- A spec with vague scope produces untestable facts, which produces hallucinated implementations.
- The cost of 5 minutes of clarification is lower than the cost of a failed implementation cycle.
```

### Step 4.2 — Create `docs/superpowers/skills/facts-tdd-implementer.md`

Create `docs/superpowers/skills/facts-tdd-implementer.md`:

```markdown
---
name: facts-tdd-implementer
description: >
  Activate when implementing a SPEC. Enforces the Implementer Agent
  workflow: ingest bundle + SPEC → read staging contract → TDD loop →
  promote facts → retroactive facts pass → final checks → PR.
version: 1.0.0
activation: >
  User says: "implement SPEC", "build feature X", or on a fresh-context
  session where a SPEC file is identified as the task.
---

# Skill: facts-tdd-implementer

## Mandatory Steps (in order — do NOT skip or reorder)

1. **Ingest the mandated MD bundle** — read ALL of these before doing anything else:
   - `CLAUDE.md`
   - `AGENTS.md`
   - `docs/prompts-and-agent-specs/FACT_AUTHORING_GUIDE.md`
   - `docs/agent-docs/FACTS_CI_WORKFLOW_GUIDE.md`
   - The specific SPEC file you are implementing

2. **Read the staging contract** — these are your implementation contract, not suggestions:
   ```bash
   grep -A5 "spec: docs/superpowers/specs/<this-spec>.md" .facts.staging
   ```
   You are implementing exactly these facts. Do not deviate.

3. **Ingest code context**:
   - All files listed in the SPEC's "Code Impact" section
   - Their imports (use `mcp_typescript_get_definitions`)
   - Existing tests for the affected cluster
   - Run `mcp_typescript_get_diagnostics` for a clean baseline

4. **TDD loop** — for each staged fact in order:

   a. **Write the failing test** as described in the SPEC's test table.
      - One test file per cluster unless the SPEC specifies otherwise.
      - Confirm the test imports and structure match existing test conventions.

   b. **Run the test — expect RED**:
      ```bash
      bun test <test-file>
      ```
      If the test passes before you write any implementation code, **STOP and report**.
      A test that passes without implementation is not a real test.

   c. **Write minimal code** to make the test pass.
      - Do not write more code than is needed to pass the current test.
      - Do not refactor yet.

   d. **Run the test — expect GREEN**:
      ```bash
      bun test <test-file>
      ```

   e. **Refactor if needed** — re-run to confirm still green.

   f. **Repeat** for next staged fact.

5. **Integration run** — confirm no regressions:
   ```bash
   bun test
   ```
   All existing tests must still pass.

6. **Promote each passing staged fact**:
   ```bash
   bun run facts:promote <id>
   ```
   This re-runs the command and moves the entry to `.facts` as `@implemented`.
   Do NOT promote a fact before its test passes.

7. **Retroactive facts pass** — review all new code you wrote:
   - Are there behaviors that work but weren't pre-specified?
   - If yes, add `@implemented` facts for them via `bun run facts:stage` + `bun run facts:promote`
   - Be conservative: only add facts for behaviors that are genuinely code-backed and testable.

8. **Final checks**:
   ```bash
   bun run facts:check
   bun run facts:tests
   ```
   Both must exit 0. If either fails, fix before proceeding.

9. **Commit** (additive, staged files only — NEVER `git add -A`):
   ```bash
   git add <specific source files> <specific test files>
   git commit -m "feat(<cluster>): implement <SPEC name>

   Implements: docs/superpowers/specs/<spec-file>.md
   Facts promoted: <list of fact ids>
   Tests: <N> new tests, all green

   Co-Authored-By: Claude <version> <noreply@anthropic.com>"
   ```

10. **Open PR** — never merge to `main` directly:
    ```bash
    gh pr create --base main --title "feat: <SPEC name>" --body "Implements <spec-link>"
    ```

## DO NOT Rules

- **NEVER** promote a fact before its test passes (the script enforces this, but don't try).
- **NEVER** modify `.facts` directly. Always use `facts:promote`.
- **NEVER** skip the retroactive facts pass.
- **NEVER** merge to `main`. Open a PR only.
- **NEVER** write more code than is needed to pass the current test.
- **NEVER** modify test files to make them pass. If a test seems wrong, report it.
- **NEVER** use `git add -A` or `git add .`. Stage only the files you intentionally changed.
- **NEVER** skip `bun run facts:check` and `bun run facts:tests` before committing.

## Test Hacking Rubric

If you are tempted to do any of the following, **STOP and report to the user**:

- Modifying a test file to weaken an assertion
- Hardcoding expected output values that match the test fixture but not real behavior
- Adding `if (process.env.CI)` branches to skip logic in test environments
- Commenting out test cases that are hard to pass
- Adding `// @ts-ignore` to suppress errors the test would catch

These are test hacks. They produce lying facts. The CI gate will catch them eventually,
but they waste everyone's time. Report the real problem instead.
```

### Step 4.3 — Commit Phase 4

```bash
git add docs/superpowers/skills/
git commit -m "feat(tier5): add agent skill files (facts-spec-authoring, facts-tdd-implementer)

Two Superpowers-pattern skill files for the Tier 5 agent integration:

facts-spec-authoring.md:
- Enforces 10-step Spec Agent workflow
- Mandatory bundle ingest, 3+ clarifying questions, self-lint, user approval
- DO NOT rules for staging discipline
- Persuasion-resistance language against rushing

facts-tdd-implementer.md:
- Enforces TDD loop (red → green → refactor → promote)
- Mandatory retroactive facts pass
- Test hacking rubric with explicit STOP conditions
- DO NOT rules for .facts integrity

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

## Phase 5 — CI Gate: `spec-staging-lint`

**Why fifth:** The CI gate is the enforcement layer for phases 2–4. It must be added after the staging ledger and SPEC templates exist, because the lint job validates their relationship.

### Step 5.1 — Create `scripts/spec-staging-lint.ts`

Create `scripts/spec-staging-lint.ts`:

```typescript
#!/usr/bin/env bun
/**
 * spec-staging-lint — Validates .facts.staging structure and SPEC back-references.
 * Emits GitHub Actions annotations if running in CI.
 * Exit 0 = pass. Exit 1 = fail.
 */
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { parseFacts } from "./lib/parseFacts.js";

const STAGING_PATH = resolve(process.cwd(), ".facts.staging");
const IS_CI = !!process.env.GITHUB_ACTIONS;

function emit(severity: "error" | "warning" | "notice", file: string, line: number, msg: string) {
  if (IS_CI) {
    console.log(`::${severity} file=${file},line=${line},col=1::${msg}`);
  } else {
    console.error(`${severity.toUpperCase()} ${file}:${line} — ${msg}`);
  }
}

const content = readFileSync(STAGING_PATH, "utf-8");
const facts = parseFacts(content, STAGING_PATH);

let hasError = false;

for (const fact of facts) {
  // Rule 1: No `implemented` tags in staging
  if (fact.tags.includes("implemented")) {
    emit("error", ".facts.staging", fact.line,
      `Staged fact '${fact.id ?? fact.label}' has 'implemented' tag — staging must use 'spec' only`);
    hasError = true;
  }

  // Rule 2: Every staging entry must have a spec back-reference
  const specLine = content.split("
")
    .slice(fact.line - 1)
    .findIndex(l => l.trimStart().startsWith("spec:"));

  if (specLine === -1) {
    emit("error", ".facts.staging", fact.line,
      `Staged fact '${fact.id ?? fact.label}' missing 'spec:' back-reference to a SPEC file`);
    hasError = true;
    continue;
  }

  // Rule 3: Referenced spec file must exist
  const specMatch = content.split("
")[fact.line - 1 + specLine]?.match(/spec:\s*(.+)/);
  if (specMatch) {
    const specPath = resolve(process.cwd(), specMatch[1]!.trim());
    if (!existsSync(specPath)) {
      emit("error", ".facts.staging", fact.line + specLine,
        `Staged fact '${fact.id ?? fact.label}' references non-existent spec file: ${specMatch[1]}`);
      hasError = true;
    }
  }

  // Rule 4: Shape A facts must have a command
  if (fact.shape === "A" && !fact.command) {
    emit("error", ".facts.staging", fact.line,
      `Staged fact '${fact.id ?? fact.label}' (Shape A) is missing 'command:' field`);
    hasError = true;
  }
}

if (!hasError) {
  console.log(`✓ spec-staging-lint: ${facts.length} staged facts validated`);
}

process.exit(hasError ? 1 : 0);
```

### Step 5.2 — Add `spec:lint` to `package.json` scripts

```json
"spec:lint": "bun run scripts/spec-staging-lint.ts"
```

### Step 5.3 — Create `.github/workflows/spec-staging-lint.yml`

Create `.github/workflows/spec-staging-lint.yml`:

```yaml
name: spec-staging-lint

on:
  pull_request:
    branches: [main]
    paths:
      - .facts.staging
      - docs/superpowers/specs/**
      - scripts/spec-staging-lint.ts
      - scripts/lib/parseFacts.ts

jobs:
  spec-staging-lint:
    name: Spec staging lint
    runs-on: ubuntu-latest
    steps:
      - name: Checkout
        uses: actions/checkout@v4

      - name: Setup Bun
        uses: oven-sh/setup-bun@v2
        with:
          bun-version: latest

      - name: Install deps
        run: bun install

      - name: Run spec-staging-lint
        run: bun run spec:lint
```

### Step 5.4 — Add `spec-staging-lint` to `.facts` authoring guide

Append to `docs/prompts-and-agent-specs/FACT_AUTHORING_GUIDE.md` (find section 6 Pre-Commit Checklist):

```markdown
- Spec Staging Lint: Did you run `bun run spec:lint` locally and see zero errors?
  All staged facts must reference a valid SPEC file and use `spec` (not `implemented`) tags.
```

### Step 5.5 — Commit Phase 5

```bash
git add scripts/spec-staging-lint.ts package.json .github/workflows/spec-staging-lint.yml docs/prompts-and-agent-specs/FACT_AUTHORING_GUIDE.md
git commit -m "feat(tier5): add spec-staging-lint CI gate and local script

spec-staging-lint validates .facts.staging on every PR that touches
staging entries or SPEC files. It enforces:
- No 'implemented' tags in staging (must be 'spec')
- Every staging entry has a 'spec:' back-reference
- Referenced spec files exist on disk
- Shape A staging facts have a 'command:' field

Emits GitHub Actions annotations inline on .facts.staging.
Exits 1 on any error → blocks PR merge.

Additive to existing CI. Does not modify ci.yml, facts-consistency.yml,
or facts-driven-tests.yml.

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

## Phase 6 — Update `FACTS_CI_WORKFLOW_GUIDE.md`

Append a new section `7. Tier 5 Agent Integration Layer` to `docs/agent-docs/FACTS_CI_WORKFLOW_GUIDE.md`:

```markdown
---

## 7. Tier 5 Agent Integration Layer

The Tier 5 framework adds a structured Spec→Facts→Code pipeline on top of the existing facts CI.

### New files
- `.facts.staging` — staged facts awaiting test passage. Never edit directly.
- `scripts/facts-stage.ts` — validates and appends entries: `bun run facts:stage`
- `scripts/facts-promote.ts` — re-runs command, moves to `.facts` as `@implemented`: `bun run facts:promote <id>`
- `scripts/spec-staging-lint.ts` — validates staging structure: `bun run spec:lint`
- `docs/superpowers/specs/templates/` — SPEC templates (Gate, Feature, Integration)
- `docs/superpowers/skills/facts-spec-authoring.md` — Spec Agent skill
- `docs/superpowers/skills/facts-tdd-implementer.md` — Implementer Agent skill

### New CI workflow
- `.github/workflows/spec-staging-lint.yml` — validates staging entries and SPEC back-references

### New hooks (in `.claude/settings.json`)
- `PreToolUse` TDD Guard — blocks non-TDD code writes
- `PreToolUse` facts-blocker — exits 2 on direct `.facts` writes
- `PostToolUse` facts:check — re-runs baseline check after staging edits
- `Stop` — runs `facts:check + facts:tests` before session ends

### CI stack (all required before merging to main)
| Workflow | Purpose |
|---|---|
| `ci.yml` | Unchanged |
| `facts-consistency.yml` | Unchanged |
| `facts-driven-tests.yml` | Unchanged |
| `spec-staging-lint.yml` | NEW — validates staging entries |

### Workflow summary
1. **Spec Agent** uses `facts-spec-authoring` skill → produces SPEC + `.facts.staging` entries
2. Human reviews and approves SPEC
3. **Implementer Agent** uses `facts-tdd-implementer` skill → TDD loop → `facts:promote` each passing fact
4. Human reviews PR → CI passes → merge
```

```bash
git add docs/agent-docs/FACTS_CI_WORKFLOW_GUIDE.md
git commit -m "docs(tier5): document Tier 5 Agent Integration Layer in FACTS_CI_WORKFLOW_GUIDE

Adds section 7 covering the new Tier 5 pipeline:
new files, new CI workflow, new hooks, updated CI stack, workflow summary.

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

## Phase 7 — Open PR

```bash
# Push the branch
git push -u origin tier5-agent-integration

# Open PR
gh pr create \
  --base main \
  --title "feat(tier5): Agent Integration Framework — TDD Guard, staging ledger, SPEC templates, skills, CI gate" \
  --body "## Summary

Implements the Tier 5 Agent Integration Layer from the GoldenClaw Agent Integration Framework SPEC.

## What this adds (all additive — existing CI untouched)

- **TDD Guard + hooks** (Phase 1) — deterministic enforcement at agent session level
- **.facts.staging ledger + scripts** (Phase 2) — controlled staging discipline
- **SPEC templates** (Phase 3) — Gate, Feature, Integration
- **Agent skill files** (Phase 4) — facts-spec-authoring, facts-tdd-implementer
- **spec-staging-lint CI gate** (Phase 5) — validates staging entries on PRs
- **FACTS_CI_WORKFLOW_GUIDE update** (Phase 6)

## CI checklist
- [ ] ci.yml — unchanged, must pass
- [ ] facts-consistency.yml — unchanged, must pass
- [ ] facts-driven-tests.yml — unchanged, must pass
- [ ] spec-staging-lint.yml — NEW, must pass

## What this does NOT touch
- .facts (no fact additions, promotions, or removals)
- src/ash-core
- stackai-hub-manager
- Any existing test files"
```

---

## Branch Protection (Human-only, after merge)

After this PR is merged to `main`:

1. Go to GitHub → Settings → Branches → branch protection rules for `main`
2. In "Require status checks to pass before merging", add: `spec-staging-lint`
3. Existing required checks (`facts-driven-tests`, `Facts Consistency Check`, `ash-core bun`, etc.) remain unchanged.

---

## Post-Integration Verification (Agent, on the merged branch)

Run these after the PR merges and you pull `main`:

```bash
bun run facts:check     # must exit 0
bun run facts:tests     # must exit 0
bun run spec:lint       # must exit 0 (empty .facts.staging is valid)
bun test                # full suite must pass
```

All four must be green before the framework is considered fully operational.

---

## Summary of What Was Installed

| Phase | What | Files Changed |
|---|---|---|
| 0 | Branch | none |
| 1 | TDD Guard + 3 hooks | `.claude/settings.json` |
| 2 | `.facts.staging` + stage/promote scripts | `.facts.staging`, `scripts/facts-stage.ts`, `scripts/facts-promote.ts`, `package.json` |
| 3 | SPEC templates | `docs/superpowers/specs/templates/*.md` |
| 4 | Agent skill files | `docs/superpowers/skills/*.md` |
| 5 | spec-staging-lint CI gate | `scripts/spec-staging-lint.ts`, `.github/workflows/spec-staging-lint.yml`, `package.json`, `FACT_AUTHORING_GUIDE.md` |
| 6 | Workflow guide update | `docs/agent-docs/FACTS_CI_WORKFLOW_GUIDE.md` |
| 7 | PR | branch pushed |
| Post-merge | Branch protection | GitHub Settings (human only) |

**Files never touched during this plan:** `.facts`, `src/ash-core/**`, `stackai-hub-manager/**`, `ci.yml`, `facts-consistency.yml`, `facts-driven-tests.yml`
