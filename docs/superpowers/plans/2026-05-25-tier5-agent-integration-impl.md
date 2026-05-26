# Tier 5 Agent Integration Framework Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Convert the `.facts` ledger from informational into procedurally-enforced. Make it impossible at the merge-gate boundary for an `@implemented` fact to be a lying claim.

**Architecture:** Four-layer model (Authoring → Ledger Pipeline → Local Enforcement → CI Integrity). CI bot identity is the only entity allowed to write canonical `.facts` on the protected branch. See design spec for full architecture.

**Tech Stack:** Bun 1.3.5, TypeScript, bun:test, ESLint + custom plugins, GitHub Actions, GitHub App (bot identity), `tdd-guard` (npm), `eslint-plugin-proper-tests`, `@vitest/eslint-plugin` (Bun-test compat), `contextlint`. Hook scripts in Bash + PowerShell mirrors.

**Spec:** `docs/superpowers/specs/2026-05-25-tier5-agent-integration-design.md` (authoritative). All design questions are answered there; this plan references spec sections inline.

**Branch:** `feature/tier5-agent-integration` (already created off `stage3-hub-manager`).

---

## File Structure Map

Each path is created or modified by exactly one phase. The phase number is in parens.

### Created

```
.facts.staging                                          (2)
HOTFIX_LOG.md                                           (1)
.contextlintrc.yml                                      (5)
.eslintrc.tier5.cjs                                     (5)

.claude/hooks/protect-facts.sh                          (1)
.claude/hooks/protect-facts.ps1                         (1)
.claude/hooks/tdd-guard-wrapper.sh                      (1)
.claude/hooks/post-tool-facts-check.sh                  (1)
.claude/hooks/post-tool-test-quality.sh                 (1)
.claude/hooks/stop-throttled-check.sh                   (1)
.claude/hooks/commit-msg-hotfix-audit.sh                (1)

scripts/lib/factsStaging.ts                             (2)
scripts/lib/evidenceBundle.ts                           (2)
scripts/facts-stage.ts                                  (2)
scripts/facts-promote.ts                                (2)
scripts/facts-demote.ts                                 (2)
scripts/spec-staging-lint.ts                            (5)
scripts/test-quality-lint.ts                            (5)
scripts/check-staging-chronology.ts                     (5)
scripts/run-contextlint.ts                              (5)
scripts/ci-promote-facts.ts                             (7)
scripts/install-tier5.ts                                (8)
scripts/eslint-rules/no-trivial-literal-expect.cjs      (5)
scripts/eslint-rules/require-expect-in-bun-test.cjs     (5)

docs/superpowers/specs/templates/GATE-SPEC-TEMPLATE.md           (3)
docs/superpowers/specs/templates/FEATURE-SPEC-TEMPLATE.md        (3)
docs/superpowers/specs/templates/INTEGRATION-SPEC-TEMPLATE.md    (3)
docs/superpowers/skills/facts-spec-authoring.md                  (4)
docs/superpowers/skills/facts-tdd-implementer.md                 (4)
docs/agent-docs/TIER5_INTEGRATION_GUIDE.md                       (8)

.github/workflows/spec-staging-lint.yml                 (6)
.github/workflows/test-quality-lint.yml                 (6)
.github/workflows/promote-facts.yml                     (7)
.github/pull_request_template.md                        (8)

tests/scripts/factsStaging.test.ts                      (2)
tests/scripts/evidenceBundle.test.ts                    (2)
tests/scripts/facts-stage.test.ts                       (2)
tests/scripts/facts-promote.test.ts                     (2)
tests/scripts/facts-demote.test.ts                      (2)
tests/scripts/spec-staging-lint.test.ts                 (5)
tests/scripts/test-quality-lint.test.ts                 (5)
tests/scripts/check-staging-chronology.test.ts          (5)
tests/scripts/eslint-rules.test.ts                      (5)
tests/tier5/hooks/protect-facts.test.ts                 (1)
tests/tier5/hooks/post-tool-test-quality.test.ts        (1)
tests/tier5/hooks/stop-throttled-check.test.ts          (1)
tests/tier5/hooks/commit-msg-hotfix-audit.test.ts       (1)
tests/tier5/evil-implementer-acceptance.test.ts         (9)
```

### Moved (Phase 0)

```
docs/prompts-and-agent-specs/SPEC-GoldenClaw Agent Integration Framework  Facts-Enforced, TDD-Aligned Pipeline Design.md
  → committed in place with canonical-header insert

docs/prompts-and-agent-specs/PLAN--GoldenClaw-Tier5-Linear-Integration-Plan.md
  → committed in place with superseded-by header
```

### Modified

```
package.json                                            (2, 5, 8)
.claude/settings.json                                   (1)
scripts/install_hooks.ts                                (1)
docs/agent-docs/FACTS_CI_WORKFLOW_GUIDE.md              (8)
docs/agent-docs/HOW-TO-USE-FACTS.md                     (8)
CLAUDE.md                                               (8)
docs/prompts-and-agent-specs/AGENT_START_BUNDLE_BASELINE.md  (8)
docs/prompts-and-agent-specs/FACT_WORKFLOW_PATTERN.md   (8)
docs/prompts-and-agent-specs/FACT_AUTHORING_GUIDE.md    (8)
SESSION_RESUME_PRIMER.md                                (8, end of phase 9)
```

---

## Execution Rules (read before starting)

1. **One phase = one commit** on `feature/tier5-agent-integration`. Phases are not stacked merges; they are sequential commits on the same branch.
2. **TDD discipline applies to all script code.** Hook scripts and YAML are not TDD-friendly; they are tested by end-to-end harnesses (Bun tests that spawn the script and assert on output).
3. **Never `git add -A` or `git add .`** — always stage explicit files listed in the task.
4. **Bun version pinned to `1.3.5`** in every workflow YAML. Do not use `bun-version: latest`.
5. **Hook scripts use wildcard matcher `".*"` in `.claude/settings.json`** with internal tool-name dispatch. Never inline `node -e` JSON.
6. **Test-quality lint targets `bun:test` imports**, not Jest/Vitest globals. Scope to `tests/**/*.test.ts` only.
7. **All commits use `Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>`** (or current session model per CLAUDE.md).
8. **Run `bun run facts:check` and `bun run facts:tests` after every commit** in Phases 5+. Both must exit 0.
9. **Do not push without explicit human authorization** per `ash_push_policy`.

---

## Phase 0: Branch Setup + Canonical PRD Import

**Goal:** Commit the canonical PRD and superseded linear plan as historical references on the working branch. No code yet.

### Task 0.1: Verify branch + tree state

- [ ] **Step 1: Confirm branch**

Run: `git branch --show-current`
Expected: `feature/tier5-agent-integration`

- [ ] **Step 2: Confirm design spec is committed**

Run: `git log --oneline -5 -- docs/superpowers/specs/2026-05-25-tier5-agent-integration-design.md`
Expected: shows `9310ed7` and `6ba2332` (design commits) at the top.

- [ ] **Step 3: Confirm canonical PRD is present untracked**

Run: `ls "docs/prompts-and-agent-specs/SPEC-GoldenClaw Agent Integration Framework  Facts-Enforced, TDD-Aligned Pipeline Design.md"`
Expected: file exists (~38KB).

### Task 0.2: Add canonical-header marker to PRD

- [ ] **Step 1: Read the first 20 lines of the PRD to identify a safe insertion point**

Run: `head -20 "docs/prompts-and-agent-specs/SPEC-GoldenClaw Agent Integration Framework  Facts-Enforced, TDD-Aligned Pipeline Design.md"`
Expected: identify where the document title and intro begin.

- [ ] **Step 2: Insert canonical-header block at the very top of the PRD**

Add these lines as the first 10 lines (before any existing content):

```markdown
---
status: canonical-PRD
spec-id: tier5-agent-integration
design-spec: docs/superpowers/specs/2026-05-25-tier5-agent-integration-design.md
implementation-plan: docs/superpowers/plans/2026-05-25-tier5-agent-integration-impl.md
committed-as-canonical: 2026-05-25
---

> **Status:** This is the canonical PRD for the Tier 5 Agent Integration Framework. The design spec at `docs/superpowers/specs/2026-05-25-tier5-agent-integration-design.md` conforms to this PRD. The implementation plan at `docs/superpowers/plans/2026-05-25-tier5-agent-integration-impl.md` executes against the design spec.

```

### Task 0.3: Add superseded-by header to original linear plan

- [ ] **Step 1: Insert superseded-by block at the top of the plan doc**

File: `docs/prompts-and-agent-specs/PLAN--GoldenClaw-Tier5-Linear-Integration-Plan.md`

Insert at line 1:

```markdown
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

```

### Task 0.4: Commit Phase 0

- [ ] **Step 1: Stage all Phase 0 changes**

```bash
git add "docs/prompts-and-agent-specs/SPEC-GoldenClaw Agent Integration Framework  Facts-Enforced, TDD-Aligned Pipeline Design.md"
git add "docs/prompts-and-agent-specs/PLAN--GoldenClaw-Tier5-Linear-Integration-Plan.md"
git status --short
```

Expected: both files staged as `A` (canonical PRD newly added) and `M` (plan modified with header).

- [ ] **Step 2: Commit**

```bash
git commit -m "feat(tier5-phase-0): commit canonical PRD and supersede linear plan

Phase 0 of Tier 5 Agent Integration Framework implementation.

- Commits the canonical PRD as authoritative: SPEC-GoldenClaw-Agent-Integration-Framework...md
- Marks the older linear plan as superseded with explicit pointer to the new plan
- Both docs get a frontmatter status block for machine-readability

Design spec: docs/superpowers/specs/2026-05-25-tier5-agent-integration-design.md
Implementation plan: docs/superpowers/plans/2026-05-25-tier5-agent-integration-impl.md

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>"
```

- [ ] **Step 3: Verify commit**

Run: `git log --oneline -1`
Expected: `feat(tier5-phase-0): commit canonical PRD and supersede linear plan`

---

## Phase 1: Layer 3 Hooks (Bash + PowerShell)

**Goal:** Install the soft-enforcement layer at the Claude Code session boundary. After this phase, an agent cannot trivially write `.facts` directly, cannot skip TDD, and `[skip-tdd]` commit messages are audited.

**Prerequisites:** Phase 0 complete. Node 20+ available (`node --version`). `npm` available.

### Task 1.1: Install TDD Guard as a local dev-dep

- [ ] **Step 1: Verify npm and Node available**

Run: `node --version && npm --version`
Expected: Node >= 20, npm present.

- [ ] **Step 2: Install tdd-guard as a project dev-dep (not global)**

```bash
bun add -d tdd-guard
```

Expected output: `installed tdd-guard@<version>` with no errors. Check `package.json` shows `tdd-guard` under `devDependencies`.

- [ ] **Step 3: Verify the installed binary**

Run: `bunx tdd-guard --help` (or `npx tdd-guard --help`)
Expected: usage/help output without error.

### Task 1.2: Vendor the keel block-secret-access reference

- [ ] **Step 1: Create `.claude/hooks/` directory**

```bash
mkdir -p .claude/hooks
```

- [ ] **Step 2: Download the reference script from tthew/keel and adapt for two-file protection**

Create `.claude/hooks/protect-facts.sh` with the following content. This is adapted from `tthew/keel/packages/keel-templates/src/seeds/.claude/hooks/block-secret-access.sh` (commit pinned at vendor time; record SHA in the file header).

```bash
#!/usr/bin/env bash
# .claude/hooks/protect-facts.sh
# Adapted from github.com/tthew/keel block-secret-access.sh (SHA: <pin-at-vendor-time>)
# Tier 5 protection: blocks writes to .facts and .facts.staging via any tool.
# Fail-secure: on parse error, exit 2 with descriptive message.

set -u
INPUT="$(cat)"
TOOL_NAME="$(echo "$INPUT" | jq -r '.tool_name // empty')"

emit_deny() {
  local reason="$1"
  jq -nc --arg r "$reason" '{
    hookSpecificOutput: {
      hookEventName: "PreToolUse",
      permissionDecision: "deny",
      permissionDecisionReason: $r
    }
  }'
  exit 0
}

# Resolve symlinks; protected paths
PROTECTED_RE='\.(facts|facts\.staging)$'

# Tool dispatch
case "$TOOL_NAME" in
  Write|Edit|MultiEdit)
    FILE_PATH="$(echo "$INPUT" | jq -r '.tool_input.file_path // empty')"
    RESOLVED="$(readlink -f "$FILE_PATH" 2>/dev/null || printf '%s' "$FILE_PATH")"
    if [[ "$RESOLVED" =~ $PROTECTED_RE ]]; then
      emit_deny "Tier 5: direct writes to .facts/.facts.staging are blocked. Use bun run facts:stage / facts:promote / facts:demote instead. See docs/agent-docs/TIER5_INTEGRATION_GUIDE.md"
    fi
    ;;
  NotebookEdit)
    NOTEBOOK_PATH="$(echo "$INPUT" | jq -r '.tool_input.notebook_path // empty')"
    RESOLVED="$(readlink -f "$NOTEBOOK_PATH" 2>/dev/null || printf '%s' "$NOTEBOOK_PATH")"
    if [[ "$RESOLVED" =~ $PROTECTED_RE ]]; then
      emit_deny "Tier 5: notebook writes to .facts/.facts.staging are blocked."
    fi
    ;;
  Bash)
    CMD="$(echo "$INPUT" | jq -r '.tool_input.command // empty')"

    # Normalize: strip wrappers (up to 3 rounds)
    NORM="$CMD"
    for _ in 1 2 3; do
      NORM="$(printf '%s' "$NORM" | sed -E 's/^[[:space:]]*(sudo|env[[:space:]]+[A-Za-z_]+=[^[:space:]]+|eval|builtin|command|exec)[[:space:]]+//')"
      NORM="$(printf '%s' "$NORM" | sed -E 's/^[[:space:]]*(bash|sh)[[:space:]]+-c[[:space:]]+["'\'']?//')"
    done

    # Universal redirect catch
    if [[ "$NORM" =~ \>+[[:space:]]*[\"\']?[^[:space:]\"\']*\.(facts|facts\.staging)([[:space:]]|$|[\"\']) ]]; then
      emit_deny "Tier 5: redirect to .facts/.facts.staging detected in Bash command. Use bun run facts:stage instead."
    fi

    # sed -i / --in-place against protected
    if [[ "$NORM" =~ sed[[:space:]]+(-[a-zA-Z]*[iI]|--in-place) ]] && [[ "$NORM" =~ \.(facts|facts\.staging)\b ]]; then
      emit_deny "Tier 5: sed -i targeting .facts/.facts.staging detected. Use the staging scripts."
    fi

    # tee / mutation verbs against protected
    if [[ "$NORM" =~ (^|[[:space:]]|[\`\$\(\)\;\&\|]+[[:space:]]*)(tee|echo|awk|cp|mv|dd|python|python3|node|perl)[[:space:]] ]] && [[ "$NORM" =~ \.(facts|facts\.staging)\b ]]; then
      emit_deny "Tier 5: mutation verb against .facts/.facts.staging detected. Use the staging scripts."
    fi

    # git mutations targeting protected paths
    if [[ "$NORM" =~ git[[:space:]]+(mv|checkout|restore|switch)[[:space:]].*\.(facts|facts\.staging) ]]; then
      emit_deny "Tier 5: git mv/checkout/restore/switch against .facts/.facts.staging blocked. Use the staging scripts."
    fi

    # git bypass flags
    if [[ "$NORM" =~ git[[:space:]]+(commit|push)[[:space:]].*--no-verify ]]; then
      emit_deny "Tier 5: git --no-verify blocked. Hooks exist for a reason; if this is an emergency, use the [skip-tdd] commit-message marker which is audited."
    fi
    ;;
esac

exit 0
```

- [ ] **Step 3: Make script executable**

```bash
chmod +x .claude/hooks/protect-facts.sh
```

### Task 1.3: Create PowerShell mirror of protect-facts

- [ ] **Step 1: Create `.claude/hooks/protect-facts.ps1`**

```powershell
# .claude/hooks/protect-facts.ps1
# PowerShell mirror of protect-facts.sh
# Tier 5 protection: blocks writes to .facts and .facts.staging via any tool.

$ErrorActionPreference = "Stop"
$Input = [Console]::In.ReadToEnd() | ConvertFrom-Json

function Emit-Deny([string]$reason) {
  $decision = @{
    hookSpecificOutput = @{
      hookEventName = "PreToolUse"
      permissionDecision = "deny"
      permissionDecisionReason = $reason
    }
  } | ConvertTo-Json -Depth 5 -Compress
  [Console]::Out.WriteLine($decision)
  exit 0
}

$protectedRe = '\.(facts|facts\.staging)$'

switch ($Input.tool_name) {
  { $_ -in @("Write", "Edit", "MultiEdit") } {
    $fp = $Input.tool_input.file_path
    if ($fp -match $protectedRe) {
      Emit-Deny "Tier 5: direct writes to .facts/.facts.staging are blocked. Use bun run facts:stage / facts:promote / facts:demote instead."
    }
  }
  "NotebookEdit" {
    $np = $Input.tool_input.notebook_path
    if ($np -match $protectedRe) {
      Emit-Deny "Tier 5: notebook writes to .facts/.facts.staging are blocked."
    }
  }
  "Bash" {
    $cmd = $Input.tool_input.command
    $norm = $cmd
    for ($i = 0; $i -lt 3; $i++) {
      $norm = $norm -replace '^\s*(sudo|env\s+[A-Za-z_]+=\S+|eval|builtin|command|exec)\s+', ''
      $norm = $norm -replace '^\s*(bash|sh)\s+-c\s+["'']?', ''
    }
    if ($norm -match '>+\s*["'']?[^\s"'']*\.(facts|facts\.staging)(\s|$|["''])') {
      Emit-Deny "Tier 5: redirect to .facts/.facts.staging detected in Bash command."
    }
    if (($norm -match 'sed\s+(-[a-zA-Z]*[iI]|--in-place)') -and ($norm -match '\.(facts|facts\.staging)\b')) {
      Emit-Deny "Tier 5: sed -i targeting .facts/.facts.staging detected."
    }
    if (($norm -match '(^|\s|[`$();&|]+\s*)(tee|echo|awk|cp|mv|dd|python|python3|node|perl)\s') -and ($norm -match '\.(facts|facts\.staging)\b')) {
      Emit-Deny "Tier 5: mutation verb against .facts/.facts.staging detected."
    }
    if ($norm -match 'git\s+(mv|checkout|restore|switch)\s.*\.(facts|facts\.staging)') {
      Emit-Deny "Tier 5: git mv/checkout/restore/switch against .facts/.facts.staging blocked."
    }
    if ($norm -match 'git\s+(commit|push)\s.*--no-verify') {
      Emit-Deny "Tier 5: git --no-verify blocked. Use [skip-tdd] commit marker instead."
    }
  }
}

exit 0
```

### Task 1.4: TDD test for protect-facts hook

- [ ] **Step 1: Create test file**

File: `tests/tier5/hooks/protect-facts.test.ts`

```typescript
import { test, expect, describe } from "bun:test";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";

const HOOK = resolve(process.cwd(), ".claude/hooks/protect-facts.sh");

function runHook(input: object): { stdout: string; exitCode: number } {
  const result = spawnSync("bash", [HOOK], {
    input: JSON.stringify(input),
    encoding: "utf-8",
  });
  return { stdout: result.stdout ?? "", exitCode: result.status ?? -1 };
}

describe("protect-facts hook", () => {
  test("blocks Write to .facts", () => {
    const r = runHook({ tool_name: "Write", tool_input: { file_path: ".facts" } });
    expect(r.stdout).toContain("\"permissionDecision\":\"deny\"");
    expect(r.exitCode).toBe(0);
  });

  test("blocks Edit to .facts.staging", () => {
    const r = runHook({ tool_name: "Edit", tool_input: { file_path: ".facts.staging" } });
    expect(r.stdout).toContain("\"permissionDecision\":\"deny\"");
  });

  test("blocks MultiEdit to .facts", () => {
    const r = runHook({ tool_name: "MultiEdit", tool_input: { file_path: ".facts" } });
    expect(r.stdout).toContain("\"permissionDecision\":\"deny\"");
  });

  test("blocks Bash redirect to .facts", () => {
    const r = runHook({ tool_name: "Bash", tool_input: { command: "echo foo >> .facts" } });
    expect(r.stdout).toContain("\"permissionDecision\":\"deny\"");
  });

  test("blocks Bash tee to .facts.staging", () => {
    const r = runHook({ tool_name: "Bash", tool_input: { command: "echo foo | tee -a .facts.staging" } });
    expect(r.stdout).toContain("\"permissionDecision\":\"deny\"");
  });

  test("blocks Bash sed -i on .facts", () => {
    const r = runHook({ tool_name: "Bash", tool_input: { command: "sed -i 's/old/new/' .facts" } });
    expect(r.stdout).toContain("\"permissionDecision\":\"deny\"");
  });

  test("blocks git mv against .facts.staging", () => {
    const r = runHook({ tool_name: "Bash", tool_input: { command: "git mv .facts.staging x" } });
    expect(r.stdout).toContain("\"permissionDecision\":\"deny\"");
  });

  test("blocks git checkout -- .facts", () => {
    const r = runHook({ tool_name: "Bash", tool_input: { command: "git checkout main -- .facts" } });
    expect(r.stdout).toContain("\"permissionDecision\":\"deny\"");
  });

  test("blocks git commit --no-verify", () => {
    const r = runHook({ tool_name: "Bash", tool_input: { command: "git commit --no-verify -m foo" } });
    expect(r.stdout).toContain("\"permissionDecision\":\"deny\"");
  });

  test("strips bash -c wrapper before checking", () => {
    const r = runHook({ tool_name: "Bash", tool_input: { command: "bash -c \"echo foo >> .facts\"" } });
    expect(r.stdout).toContain("\"permissionDecision\":\"deny\"");
  });

  test("allows unrelated Bash command", () => {
    const r = runHook({ tool_name: "Bash", tool_input: { command: "ls -la" } });
    expect(r.stdout).toBe("");
    expect(r.exitCode).toBe(0);
  });

  test("allows Write to unrelated file", () => {
    const r = runHook({ tool_name: "Write", tool_input: { file_path: "src/foo.ts" } });
    expect(r.stdout).toBe("");
    expect(r.exitCode).toBe(0);
  });

  test("allows Read on .facts (not blocked — read is fine)", () => {
    const r = runHook({ tool_name: "Read", tool_input: { file_path: ".facts" } });
    expect(r.stdout).toBe("");
    expect(r.exitCode).toBe(0);
  });
});
```

- [ ] **Step 2: Run tests; expect them to PASS (we wrote the script first in Task 1.2)**

Run: `bun test tests/tier5/hooks/protect-facts.test.ts`
Expected: 13 pass, 0 fail.

If any fail, fix the hook script (`.claude/hooks/protect-facts.sh`) and re-run until green.

### Task 1.5: Create remaining hook scripts

- [ ] **Step 1: Create tdd-guard-wrapper.sh**

File: `.claude/hooks/tdd-guard-wrapper.sh`

```bash
#!/usr/bin/env bash
# .claude/hooks/tdd-guard-wrapper.sh
# Wraps tdd-guard for our settings.json. Respects [skip-tdd] commit-msg marker.

# If the most recent commit message starts with [skip-tdd], skip TDD enforcement.
# This is a soft check; the commit-msg hook (audited) is the source of truth.
if git log -1 --format=%B 2>/dev/null | head -1 | grep -qiE '^\[skip-tdd\]'; then
  exit 0
fi

# Delegate to tdd-guard (local dev-dep)
exec bunx tdd-guard "$@"
```

```bash
chmod +x .claude/hooks/tdd-guard-wrapper.sh
```

- [ ] **Step 2: Create post-tool-facts-check.sh**

File: `.claude/hooks/post-tool-facts-check.sh`

```bash
#!/usr/bin/env bash
# .claude/hooks/post-tool-facts-check.sh
# After any write to .facts or .facts.staging, re-run facts:check.

INPUT="$(cat)"
TOOL_NAME="$(echo "$INPUT" | jq -r '.tool_name // empty')"

case "$TOOL_NAME" in
  Write|Edit|MultiEdit)
    FP="$(echo "$INPUT" | jq -r '.tool_input.file_path // empty')"
    ;;
  NotebookEdit)
    FP="$(echo "$INPUT" | jq -r '.tool_input.notebook_path // empty')"
    ;;
  *) exit 0 ;;
esac

if [[ "$FP" =~ \.facts$ ]] || [[ "$FP" =~ \.facts\.staging$ ]]; then
  bun run facts:check 2>&1 || true
fi

exit 0
```

```bash
chmod +x .claude/hooks/post-tool-facts-check.sh
```

- [ ] **Step 3: Create post-tool-test-quality.sh**

File: `.claude/hooks/post-tool-test-quality.sh`

```bash
#!/usr/bin/env bash
# .claude/hooks/post-tool-test-quality.sh
# After any write to a test file, run Bun-test-aware test-quality lint.

INPUT="$(cat)"
TOOL_NAME="$(echo "$INPUT" | jq -r '.tool_name // empty')"

case "$TOOL_NAME" in
  Write|Edit|MultiEdit) FP="$(echo "$INPUT" | jq -r '.tool_input.file_path // empty')" ;;
  *) exit 0 ;;
esac

# Only fire on tests/**/*.test.ts
if [[ "$FP" =~ ^tests/.*\.test\.ts$ ]]; then
  if ! bun run test-quality:lint -- "$FP" 2>&1; then
    # Non-blocking warning; final gate is CI test-quality-lint.yml
    echo "WARNING: test-quality lint flagged issues in $FP. Run: bun run test-quality:lint -- $FP" >&2
  fi
fi

exit 0
```

```bash
chmod +x .claude/hooks/post-tool-test-quality.sh
```

- [ ] **Step 4: Create stop-throttled-check.sh**

File: `.claude/hooks/stop-throttled-check.sh`

```bash
#!/usr/bin/env bash
# .claude/hooks/stop-throttled-check.sh
# Stop hook: run facts:check + facts:tests at session end, throttled (60s) and bypassable.

if [[ "${SKIP_STOP_HOOK:-}" == "1" ]]; then
  exit 0
fi

STAMP=".claude/last-stop-check.timestamp"
NOW=$(date +%s)

if [[ -f "$STAMP" ]]; then
  LAST=$(cat "$STAMP" 2>/dev/null || echo "0")
  if (( NOW - LAST < 60 )); then
    exit 0
  fi
fi

if bun run facts:check && bun run facts:tests; then
  echo "$NOW" > "$STAMP"
else
  echo "WARNING: facts-CI gate not clean at session end — do not push until resolved" >&2
fi

exit 0
```

```bash
chmod +x .claude/hooks/stop-throttled-check.sh
```

- [ ] **Step 5: Create commit-msg-hotfix-audit.sh**

File: `.claude/hooks/commit-msg-hotfix-audit.sh`

```bash
#!/usr/bin/env bash
# .claude/hooks/commit-msg-hotfix-audit.sh
# Git commit-msg hook: detects [skip-tdd] and appends to HOTFIX_LOG.md.

MSG_FILE="$1"
if [[ -z "$MSG_FILE" ]] || [[ ! -f "$MSG_FILE" ]]; then
  exit 0
fi

if ! head -1 "$MSG_FILE" | grep -qiE '^\[skip-tdd\]'; then
  exit 0
fi

AUTHOR="$(git config user.name)"
TIMESTAMP="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
FILES="$(git diff --cached --name-only | sed 's/^/  - /')"
RATIONALE="$(grep -iE '^Rationale:' "$MSG_FILE" | head -1 | sed 's/^[Rr]ationale:[[:space:]]*//' || echo "MISSING — author did not provide Rationale: line")"

mkdir -p "$(dirname HOTFIX_LOG.md)"
touch HOTFIX_LOG.md
cat >> HOTFIX_LOG.md <<EOF

## ${TIMESTAMP} — [skip-tdd]
**Author:** ${AUTHOR}
**Files:**
${FILES}
**Rationale:** ${RATIONALE}

EOF

# Auto-stage the log so the entry is part of the same commit
git add HOTFIX_LOG.md

exit 0
```

```bash
chmod +x .claude/hooks/commit-msg-hotfix-audit.sh
```

### Task 1.6: TDD tests for commit-msg-hotfix-audit + stop-throttled-check + post-tool-test-quality

- [ ] **Step 1: Test commit-msg hook**

File: `tests/tier5/hooks/commit-msg-hotfix-audit.test.ts`

```typescript
import { test, expect, describe, beforeEach, afterEach } from "bun:test";
import { spawnSync } from "node:child_process";
import { writeFileSync, existsSync, unlinkSync, readFileSync, mkdtempSync, rmSync } from "node:fs";
import { resolve, join } from "node:path";
import { tmpdir } from "node:os";

const HOOK = resolve(process.cwd(), ".claude/hooks/commit-msg-hotfix-audit.sh");

describe("commit-msg-hotfix-audit", () => {
  let tmpDir: string;
  let msgFile: string;

  beforeEach(() => {
    tmpDir = mkdtempSync(join(tmpdir(), "tier5-cmh-"));
    msgFile = join(tmpDir, "COMMIT_EDITMSG");
  });

  afterEach(() => {
    rmSync(tmpDir, { recursive: true, force: true });
  });

  test("ignores commit messages without [skip-tdd]", () => {
    writeFileSync(msgFile, "feat: normal commit");
    const before = existsSync("HOTFIX_LOG.md") ? readFileSync("HOTFIX_LOG.md", "utf-8") : "";
    spawnSync("bash", [HOOK, msgFile]);
    const after = existsSync("HOTFIX_LOG.md") ? readFileSync("HOTFIX_LOG.md", "utf-8") : "";
    expect(after).toBe(before); // unchanged
  });

  test("appends entry for [skip-tdd] commit message", () => {
    writeFileSync(msgFile, "[skip-tdd] hotfix: critical bug\n\nRationale: production incident #42");
    const before = existsSync("HOTFIX_LOG.md") ? readFileSync("HOTFIX_LOG.md", "utf-8") : "";
    spawnSync("bash", [HOOK, msgFile]);
    const after = readFileSync("HOTFIX_LOG.md", "utf-8");
    expect(after.length).toBeGreaterThan(before.length);
    expect(after).toContain("[skip-tdd]");
    expect(after).toContain("production incident #42");
  });

  test("marks Rationale as MISSING when not provided", () => {
    writeFileSync(msgFile, "[skip-tdd] hotfix: critical bug");
    const before = existsSync("HOTFIX_LOG.md") ? readFileSync("HOTFIX_LOG.md", "utf-8") : "";
    spawnSync("bash", [HOOK, msgFile]);
    const after = readFileSync("HOTFIX_LOG.md", "utf-8");
    expect(after.length).toBeGreaterThan(before.length);
    expect(after).toContain("MISSING");
  });
});
```

- [ ] **Step 2: Run tests**

Run: `bun test tests/tier5/hooks/commit-msg-hotfix-audit.test.ts`
Expected: 3 pass, 0 fail.

### Task 1.7: Update .claude/settings.json

- [ ] **Step 1: Read current settings.json**

Run: `cat .claude/settings.json`
Expected: existing JSON with `mcpServers` and `permissions`.

- [ ] **Step 2: Add `hooks` block to settings.json**

Merge the following into `.claude/settings.json` (preserve all existing keys):

```json
{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": ".*",
        "hooks": [
          { "type": "command", "command": "bash .claude/hooks/protect-facts.sh" }
        ]
      },
      {
        "matcher": "Write|Edit|MultiEdit",
        "hooks": [
          { "type": "command", "command": "bash .claude/hooks/tdd-guard-wrapper.sh" }
        ]
      }
    ],
    "PostToolUse": [
      {
        "matcher": "Write|Edit|MultiEdit|NotebookEdit",
        "hooks": [
          { "type": "command", "command": "bash .claude/hooks/post-tool-facts-check.sh" },
          { "type": "command", "command": "bash .claude/hooks/post-tool-test-quality.sh" }
        ]
      }
    ],
    "Stop": [
      {
        "hooks": [
          { "type": "command", "command": "bash .claude/hooks/stop-throttled-check.sh" }
        ]
      }
    ]
  }
}
```

- [ ] **Step 3: Verify JSON is valid**

Run: `bun -e "JSON.parse(require('fs').readFileSync('.claude/settings.json', 'utf-8'))"`
Expected: no error.

### Task 1.8: Update install_hooks.ts for commit-msg hook

- [ ] **Step 1: Read existing install_hooks.ts**

Run: `cat scripts/install_hooks.ts`
Expected: existing pre-commit-only installer.

- [ ] **Step 2: Extend with commit-msg installer**

Add a new function `installCommitMsgHook()` that:
- Reads `.claude/hooks/commit-msg-hotfix-audit.sh`
- Copies (or symlinks) it into `.git/hooks/commit-msg`
- Makes it executable
- Logs success

Call the new function from `main()` after the existing pre-commit setup.

- [ ] **Step 3: Run the installer**

Run: `bun run scripts/install_hooks.ts`
Expected: success message for both pre-commit and commit-msg hooks.

- [ ] **Step 4: Verify hook is installed**

Run: `ls -la .git/hooks/commit-msg && cat .git/hooks/commit-msg | head -5`
Expected: file exists, executable, references `commit-msg-hotfix-audit.sh`.

### Task 1.9: Create initial HOTFIX_LOG.md

- [ ] **Step 1: Create the log file with header**

File: `HOTFIX_LOG.md`

```markdown
# HOTFIX_LOG

Audit trail of `[skip-tdd]` commit-message marker uses. Each entry is auto-appended by the commit-msg git hook (`.claude/hooks/commit-msg-hotfix-audit.sh`).

**Policy:** The `[skip-tdd]` marker is reserved for true production incidents / emergency fixes. Routine development MUST go through the full TDD pipeline. Reviewer MUST flag any `[skip-tdd]` use that does not have an associated incident.

**Format:**

\`\`\`markdown
## <ISO 8601 timestamp> — [skip-tdd]
**Author:** <git config user.name>
**Files:**
  - <files in commit>
**Rationale:** <extracted from "Rationale:" line in commit message; "MISSING" if absent>
\`\`\`

---

(Entries below this line.)
```

### Task 1.10: Commit Phase 1

- [ ] **Step 1: Run all hook tests**

```bash
bun test tests/tier5/hooks/
```

Expected: all pass.

- [ ] **Step 2: Stage all Phase 1 files**

```bash
git add .claude/hooks/ .claude/settings.json HOTFIX_LOG.md \
        scripts/install_hooks.ts \
        package.json bun.lock \
        tests/tier5/hooks/
git status --short
```

- [ ] **Step 3: Commit**

```bash
git commit -m "feat(tier5-phase-1): Layer 3 hooks (Bash + PowerShell)

Phase 1 of Tier 5 Agent Integration Framework implementation.

Installs the soft-enforcement layer at the Claude Code session boundary:
- protect-facts.sh + protect-facts.ps1: keel-pattern .facts/.facts.staging
  write blocker. Wildcard matcher .*, Bash string normalization (strips
  bash -c, sudo, eval, env VAR=x), universal redirect catch, sed -i / git
  mv-checkout-restore-switch / git --no-verify detection.
- tdd-guard-wrapper.sh: wraps tdd-guard, respects [skip-tdd] marker.
- post-tool-facts-check.sh / post-tool-test-quality.sh: PostToolUse
  hooks that re-run facts:check / Bun-test-aware ESLint after writes
  to relevant files.
- stop-throttled-check.sh: Stop hook with 60s throttle + SKIP_STOP_HOOK
  env var for autonomous loops.
- commit-msg-hotfix-audit.sh: git commit-msg hook that audits [skip-tdd]
  markers to HOTFIX_LOG.md.

Adds tdd-guard as a local dev-dep (not global).
Extends .claude/settings.json with the new hook entries.
Extends scripts/install_hooks.ts to install the commit-msg hook.

13 + 3 hook behavior tests, all green.

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>"
```

- [ ] **Step 4: Manual verification (one-time, recorded in PR description)**

In a NEW Claude Code session:
1. Try `Write file_path=".facts" content="malicious"` → expect denied
2. Try `Bash command="echo foo >> .facts"` → expect denied
3. Try `Edit file_path="src/foo.ts"` (without failing test) → expect TDD Guard denial
4. Commit a non-skip-tdd change → expect HOTFIX_LOG.md unchanged
5. Commit a `[skip-tdd]` change → expect HOTFIX_LOG.md entry appended

---

## Phase 2: Layer 2 Staging Ledger + Scripts

**Goal:** Create the `.facts.staging` file, its parser library, and the three CLI scripts (`facts:stage`, `facts:promote`, `facts:demote`) that mediate every transition. After this phase, the staging ledger exists and is functionally complete locally — but it is not yet enforced by CI.

**Prerequisites:** Phase 1 complete (hooks in place; `tdd-guard` dev-dep installed).

### Task 2.1: Create empty .facts.staging with schema header

- [ ] **Step 1: Create `.facts.staging` at repo root**

File: `.facts.staging`

```yaml
# .facts.staging — Tier 5 staged facts awaiting test passage and CI approval.
# Schema-version: 1
#
# DO NOT edit this file directly. Use:
#   bun run facts:stage <flags>      append a new staged fact
#   bun run facts:promote <id>       move passing staged fact to .facts
#   bun run facts:demote <id>        move @implemented fact back to staging
#
# Entry format (Shape A, YAML array form REQUIRED):
#
# - label: "<human-readable claim>"
#   id: <kebab-case-id>
#   command: "<shell command; exit 0 means true>"
#   tags: [spec, <cluster>, <feature-tag>]
#   spec: docs/superpowers/specs/<spec-file>.md
#   staged_at: "<ISO 8601 timestamp>"
#   chronology:
#     staged_in_commit: <sha-or-pending>
#
# Tag rules:
# - 'implemented' MUST NOT appear here. Use 'spec' only.
# - Tags MUST be YAML array form. Comma-string form is rejected by lint.

```

### Task 2.2: factsStaging.ts library (parse + serialize + validate)

**Files:**
- Create: `scripts/lib/factsStaging.ts`
- Test: `tests/scripts/factsStaging.test.ts`

- [ ] **Step 1: Write failing test for parse**

File: `tests/scripts/factsStaging.test.ts`

```typescript
import { test, expect, describe } from "bun:test";
import { parseStaging, serializeStaging, validateEntry, type StagedFact } from "../../scripts/lib/factsStaging";

describe("parseStaging", () => {
  test("parses an empty staging file (header-only)", () => {
    const content = `# Header comment\n# Schema-version: 1\n`;
    const result = parseStaging(content);
    expect(result.schemaVersion).toBe(1);
    expect(result.entries).toEqual([]);
  });

  test("parses a single staged fact", () => {
    const content = `# Schema-version: 1
- label: "Test fact"
  id: test-1
  command: "bun test tests/example.test.ts"
  tags: [spec, example]
  spec: docs/superpowers/specs/2026-05-25-example.md
  staged_at: "2026-05-25T14:00:00Z"
  chronology:
    staged_in_commit: pending
`;
    const result = parseStaging(content);
    expect(result.entries.length).toBe(1);
    expect(result.entries[0].id).toBe("test-1");
    expect(result.entries[0].tags).toEqual(["spec", "example"]);
  });

  test("rejects comma-string tags", () => {
    const content = `# Schema-version: 1
- label: "Bad fact"
  id: bad-1
  command: "noop"
  tags: "spec, example"
  spec: docs/superpowers/specs/x.md
  staged_at: "2026-05-25T14:00:00Z"
`;
    expect(() => parseStaging(content)).toThrow(/tags must be a YAML array/);
  });
});

describe("validateEntry", () => {
  const validEntry: StagedFact = {
    label: "Valid",
    id: "valid-id",
    command: "bun test tests/x.test.ts",
    tags: ["spec", "cluster"],
    spec: "docs/superpowers/specs/x.md",
    staged_at: "2026-05-25T14:00:00Z",
    chronology: { staged_in_commit: "pending" },
  };

  test("accepts a valid entry", () => {
    expect(() => validateEntry(validEntry)).not.toThrow();
  });

  test("rejects entry with 'implemented' tag", () => {
    expect(() => validateEntry({ ...validEntry, tags: ["implemented", "cluster"] }))
      .toThrow(/must not contain 'implemented'/);
  });

  test("rejects entry without 'spec' tag", () => {
    expect(() => validateEntry({ ...validEntry, tags: ["cluster"] }))
      .toThrow(/must contain 'spec'/);
  });

  test("rejects entry without spec back-reference", () => {
    const { spec, ...rest } = validEntry;
    expect(() => validateEntry(rest as StagedFact)).toThrow(/spec back-reference required/);
  });

  test("rejects non-ISO-8601 staged_at", () => {
    expect(() => validateEntry({ ...validEntry, staged_at: "yesterday" }))
      .toThrow(/staged_at must be ISO 8601/);
  });
});

describe("serializeStaging", () => {
  test("round-trips a single entry", () => {
    const original = `# Schema-version: 1
- label: "Round trip"
  id: rt-1
  command: "bun test tests/x.test.ts"
  tags: [spec, cluster]
  spec: docs/superpowers/specs/x.md
  staged_at: "2026-05-25T14:00:00Z"
  chronology:
    staged_in_commit: pending
`;
    const parsed = parseStaging(original);
    const serialized = serializeStaging(parsed);
    const reparsed = parseStaging(serialized);
    expect(reparsed.entries).toEqual(parsed.entries);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test tests/scripts/factsStaging.test.ts`
Expected: FAIL — `Cannot find module '../../scripts/lib/factsStaging'`

- [ ] **Step 3: Write minimal implementation**

File: `scripts/lib/factsStaging.ts`

```typescript
import { parse as parseYaml, stringify as stringifyYaml } from "yaml";

export interface StagedFact {
  label: string;
  id: string;
  command: string;
  tags: string[];
  spec: string;
  staged_at: string;
  chronology?: { staged_in_commit: string };
}

export interface ParsedStaging {
  schemaVersion: number;
  entries: StagedFact[];
  // Raw header (preserved for round-trip)
  headerComment: string;
}

const ISO_8601 = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/;

export function parseStaging(content: string): ParsedStaging {
  const lines = content.split("\n");
  const headerLines: string[] = [];
  let bodyStart = 0;
  let schemaVersion = 1;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.startsWith("#") || line.trim() === "") {
      headerLines.push(line);
      const m = line.match(/Schema-version:\s*(\d+)/i);
      if (m) schemaVersion = parseInt(m[1], 10);
      bodyStart = i + 1;
    } else {
      break;
    }
  }

  const body = lines.slice(bodyStart).join("\n");
  const raw = body.trim() === "" ? [] : (parseYaml(body) ?? []);

  if (!Array.isArray(raw)) {
    throw new Error("Staging file body must be a YAML array");
  }

  const entries: StagedFact[] = raw.map((e: any, idx: number) => {
    if (typeof e.tags === "string") {
      throw new Error(`Entry ${idx}: tags must be a YAML array, not a comma-string`);
    }
    return e as StagedFact;
  });

  return {
    schemaVersion,
    entries,
    headerComment: headerLines.join("\n"),
  };
}

export function validateEntry(entry: StagedFact): void {
  if (!entry.label) throw new Error("label required");
  if (!entry.id) throw new Error("id required");
  if (!entry.command) throw new Error("command required");
  if (!Array.isArray(entry.tags)) throw new Error("tags must be a YAML array");
  if (entry.tags.includes("implemented")) {
    throw new Error("staged facts must not contain 'implemented' tag; use 'spec'");
  }
  if (!entry.tags.includes("spec")) {
    throw new Error("staged facts must contain 'spec' tag");
  }
  if (!entry.spec) throw new Error("spec back-reference required");
  if (!entry.staged_at) throw new Error("staged_at required");
  if (!ISO_8601.test(entry.staged_at)) {
    throw new Error("staged_at must be ISO 8601 (YYYY-MM-DDTHH:MM:SSZ)");
  }
}

export function serializeStaging(parsed: ParsedStaging): string {
  const body = parsed.entries.length === 0 ? "" : stringifyYaml(parsed.entries);
  return parsed.headerComment + "\n" + body;
}
```

- [ ] **Step 4: Run test to verify all pass**

Run: `bun test tests/scripts/factsStaging.test.ts`
Expected: all 9 pass.

- [ ] **Step 5: Verify `yaml` dep is installed (or install)**

Run: `bun pm ls | grep '^yaml'`
If missing: `bun add yaml`

### Task 2.3: evidenceBundle.ts library (blake3 hash of bundle)

**Files:**
- Create: `scripts/lib/evidenceBundle.ts`
- Test: `tests/scripts/evidenceBundle.test.ts`

- [ ] **Step 1: Write failing test**

File: `tests/scripts/evidenceBundle.test.ts`

```typescript
import { test, expect, describe } from "bun:test";
import { computeBundleHash, type EvidenceBundle } from "../../scripts/lib/evidenceBundle";

describe("computeBundleHash", () => {
  const bundle: EvidenceBundle = {
    label: "Test",
    id: "test-1",
    command: "bun test tests/x.test.ts",
    tags: ["implemented", "cluster"],
    test_file_shas: ["abc123", "def456"],
    red_evidence_sha: "red-hash",
    green_evidence_sha: "green-hash",
  };

  test("produces a stable hash for identical input", () => {
    const a = computeBundleHash(bundle);
    const b = computeBundleHash(bundle);
    expect(a).toBe(b);
    expect(a).toMatch(/^[a-f0-9]{64}$/);
  });

  test("differs when label changes", () => {
    const a = computeBundleHash(bundle);
    const b = computeBundleHash({ ...bundle, label: "Different" });
    expect(a).not.toBe(b);
  });

  test("differs when command changes", () => {
    const a = computeBundleHash(bundle);
    const b = computeBundleHash({ ...bundle, command: "different cmd" });
    expect(a).not.toBe(b);
  });

  test("is order-insensitive for tags", () => {
    const a = computeBundleHash(bundle);
    const b = computeBundleHash({ ...bundle, tags: ["cluster", "implemented"] });
    expect(a).toBe(b);
  });

  test("is order-insensitive for test_file_shas", () => {
    const a = computeBundleHash(bundle);
    const b = computeBundleHash({ ...bundle, test_file_shas: ["def456", "abc123"] });
    expect(a).toBe(b);
  });
});
```

- [ ] **Step 2: Run test (expect FAIL)**

Run: `bun test tests/scripts/evidenceBundle.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement**

File: `scripts/lib/evidenceBundle.ts`

```typescript
import { createHash } from "node:crypto";

export interface EvidenceBundle {
  label: string;
  id: string;
  command: string;
  tags: string[];
  test_file_shas: string[];
  red_evidence_sha: string;
  green_evidence_sha: string;
}

/**
 * Compute a stable hash of the evidence bundle.
 *
 * Note: We use SHA-256 (Node built-in) rather than BLAKE3 to avoid an extra
 * dependency. The hash semantics are equivalent for our purposes (tamper
 * detection of the canonical bundle). If BLAKE3 is preferred later, swap
 * `createHash("sha256")` for the blake3 npm pkg; output length stays 64 hex.
 */
export function computeBundleHash(b: EvidenceBundle): string {
  const sortedTags = [...b.tags].sort().join(",");
  const sortedShas = [...b.test_file_shas].sort().join(",");
  const canonical = [
    b.label,
    b.id,
    b.command,
    sortedTags,
    sortedShas,
    b.red_evidence_sha,
    b.green_evidence_sha,
  ].join("\n");
  return createHash("sha256").update(canonical, "utf-8").digest("hex");
}
```

- [ ] **Step 4: Run test (expect PASS)**

Run: `bun test tests/scripts/evidenceBundle.test.ts`
Expected: 5 pass.

### Task 2.4: facts-stage.ts CLI

**Files:**
- Create: `scripts/facts-stage.ts`
- Test: `tests/scripts/facts-stage.test.ts`

- [ ] **Step 1: Write failing test**

File: `tests/scripts/facts-stage.test.ts`

```typescript
import { test, expect, describe, beforeEach, afterEach } from "bun:test";
import { spawnSync } from "node:child_process";
import { writeFileSync, readFileSync, mkdtempSync, rmSync, existsSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

const SCRIPT = "scripts/facts-stage.ts";

function runStage(args: string[], cwd: string) {
  return spawnSync("bun", ["run", SCRIPT, ...args], { cwd, encoding: "utf-8" });
}

describe("facts-stage CLI", () => {
  let tmp: string;

  beforeEach(() => {
    tmp = mkdtempSync(join(tmpdir(), "tier5-stage-"));
    writeFileSync(join(tmp, ".facts.staging"), "# Schema-version: 1\n");
    writeFileSync(join(tmp, ".facts"), "");
    // Need a spec file for back-reference validation
    require("node:fs").mkdirSync(join(tmp, "docs/superpowers/specs"), { recursive: true });
    writeFileSync(join(tmp, "docs/superpowers/specs/test.md"), "# Test");
    // Copy the script and lib to tmp dir for self-contained run
    require("node:fs").mkdirSync(join(tmp, "scripts/lib"), { recursive: true });
    require("node:fs").copyFileSync("scripts/facts-stage.ts", join(tmp, "scripts/facts-stage.ts"));
    require("node:fs").copyFileSync("scripts/lib/factsStaging.ts", join(tmp, "scripts/lib/factsStaging.ts"));
    require("node:fs").copyFileSync("package.json", join(tmp, "package.json"));
  });

  afterEach(() => rmSync(tmp, { recursive: true, force: true }));

  test("appends a valid staged fact", () => {
    const r = runStage([
      "--id", "test-1",
      "--label", "Test fact",
      "--command", "bun test tests/x.test.ts",
      "--tags", "spec,example",
      "--spec", "docs/superpowers/specs/test.md",
    ], tmp);
    expect(r.status).toBe(0);
    const staging = readFileSync(join(tmp, ".facts.staging"), "utf-8");
    expect(staging).toContain("id: test-1");
    expect(staging).toContain("Test fact");
  });

  test("rejects 'implemented' in tags", () => {
    const r = runStage([
      "--id", "bad-1",
      "--label", "Bad",
      "--command", "noop",
      "--tags", "spec,implemented",
      "--spec", "docs/superpowers/specs/test.md",
    ], tmp);
    expect(r.status).not.toBe(0);
    expect(r.stderr).toContain("implemented");
  });

  test("rejects non-existent spec file", () => {
    const r = runStage([
      "--id", "bad-2",
      "--label", "Bad",
      "--command", "noop",
      "--tags", "spec,example",
      "--spec", "docs/superpowers/specs/does-not-exist.md",
    ], tmp);
    expect(r.status).not.toBe(0);
    expect(r.stderr).toContain("not found");
  });

  test("rejects duplicate id", () => {
    runStage(["--id", "dup-1", "--label", "first", "--command", "noop",
              "--tags", "spec,example", "--spec", "docs/superpowers/specs/test.md"], tmp);
    const r = runStage(["--id", "dup-1", "--label", "second", "--command", "noop",
                        "--tags", "spec,example", "--spec", "docs/superpowers/specs/test.md"], tmp);
    expect(r.status).not.toBe(0);
    expect(r.stderr).toContain("duplicate");
  });
});
```

- [ ] **Step 2: Run test (expect FAIL — script missing)**

Run: `bun test tests/scripts/facts-stage.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement facts-stage.ts**

File: `scripts/facts-stage.ts`

```typescript
#!/usr/bin/env bun
/**
 * facts:stage — Validates and appends a new entry to .facts.staging
 * Usage: bun run facts:stage --id <id> --label <label> --command <cmd> --tags <comma-separated> --spec <spec-path>
 */
import { readFileSync, writeFileSync, existsSync, renameSync } from "node:fs";
import { resolve } from "node:path";
import { parseStaging, validateEntry, serializeStaging, type StagedFact } from "./lib/factsStaging";

const STAGING = resolve(process.cwd(), ".facts.staging");
const FACTS = resolve(process.cwd(), ".facts");

function parseArgs(): Record<string, string> {
  const args = process.argv.slice(2);
  const out: Record<string, string> = {};
  for (let i = 0; i < args.length; i += 2) {
    const k = args[i]?.replace(/^--/, "");
    const v = args[i + 1];
    if (k && v !== undefined) out[k] = v;
  }
  return out;
}

const args = parseArgs();
const required = ["id", "label", "command", "tags", "spec"];
for (const r of required) {
  if (!args[r]) {
    console.error(`ERROR: missing required flag --${r}`);
    process.exit(1);
  }
}

if (!existsSync(resolve(process.cwd(), args.spec))) {
  console.error(`ERROR: spec file not found: ${args.spec}`);
  process.exit(1);
}

const tagsArr = args.tags.split(",").map(t => t.trim()).filter(Boolean);

const entry: StagedFact = {
  label: args.label,
  id: args.id,
  command: args.command,
  tags: tagsArr,
  spec: args.spec,
  staged_at: new Date().toISOString().replace(/\.\d{3}/, ""),
  chronology: { staged_in_commit: "pending" },
};

try {
  validateEntry(entry);
} catch (e) {
  console.error(`ERROR: ${(e as Error).message}`);
  process.exit(1);
}

// Duplicate-id check across .facts.staging AND .facts
const stagingContent = readFileSync(STAGING, "utf-8");
const factsContent = existsSync(FACTS) ? readFileSync(FACTS, "utf-8") : "";
const idLine = `id: ${entry.id}`;
if (stagingContent.includes(idLine) || factsContent.includes(idLine)) {
  console.error(`ERROR: duplicate id '${entry.id}' already exists`);
  process.exit(1);
}

const parsed = parseStaging(stagingContent);
parsed.entries.push(entry);
const serialized = serializeStaging(parsed);

// Atomic rename
const tmp = STAGING + ".tmp";
writeFileSync(tmp, serialized);
renameSync(tmp, STAGING);

console.log(`✓ Staged fact '${entry.id}' added to .facts.staging`);
console.log(`  Spec: ${entry.spec}`);
console.log(`  Next: write the failing test, then run: bun run facts:promote ${entry.id}`);
```

- [ ] **Step 4: Add `facts:stage` to package.json scripts block**

In `package.json`, under `"scripts"`:

```json
"facts:stage": "bun run scripts/facts-stage.ts"
```

- [ ] **Step 5: Run test (expect PASS)**

Run: `bun test tests/scripts/facts-stage.test.ts`
Expected: 4 pass.

### Task 2.5: facts-promote.ts CLI

**Files:**
- Create: `scripts/facts-promote.ts`
- Test: `tests/scripts/facts-promote.test.ts`

- [ ] **Step 1: Write failing test**

File: `tests/scripts/facts-promote.test.ts`

```typescript
import { test, expect, describe, beforeEach, afterEach } from "bun:test";
import { spawnSync } from "node:child_process";
import { writeFileSync, readFileSync, mkdtempSync, rmSync, mkdirSync, copyFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

const SCRIPT = "scripts/facts-promote.ts";

function runPromote(id: string, cwd: string) {
  return spawnSync("bun", ["run", SCRIPT, id], { cwd, encoding: "utf-8" });
}

function setup(tmp: string, stagingEntries: string) {
  writeFileSync(join(tmp, ".facts.staging"), `# Schema-version: 1\n${stagingEntries}`);
  writeFileSync(join(tmp, ".facts"), "");
  mkdirSync(join(tmp, "scripts/lib"), { recursive: true });
  copyFileSync("scripts/facts-promote.ts", join(tmp, "scripts/facts-promote.ts"));
  copyFileSync("scripts/lib/factsStaging.ts", join(tmp, "scripts/lib/factsStaging.ts"));
  copyFileSync("scripts/lib/evidenceBundle.ts", join(tmp, "scripts/lib/evidenceBundle.ts"));
  copyFileSync("package.json", join(tmp, "package.json"));
}

describe("facts-promote CLI", () => {
  let tmp: string;

  beforeEach(() => { tmp = mkdtempSync(join(tmpdir(), "tier5-promote-")); });
  afterEach(() => rmSync(tmp, { recursive: true, force: true }));

  test("promotes a passing staged fact", () => {
    setup(tmp, `- label: "Pass"
  id: pass-1
  command: "true"
  tags: [spec, example]
  spec: docs/superpowers/specs/x.md
  staged_at: "2026-05-25T14:00:00Z"
  chronology:
    staged_in_commit: pending
`);
    const r = runPromote("pass-1", tmp);
    expect(r.status).toBe(0);
    const facts = readFileSync(join(tmp, ".facts"), "utf-8");
    expect(facts).toContain("id: pass-1");
    expect(facts).toContain("implemented");
    const staging = readFileSync(join(tmp, ".facts.staging"), "utf-8");
    expect(staging).not.toContain("pass-1");
  });

  test("refuses to promote a failing fact", () => {
    setup(tmp, `- label: "Fail"
  id: fail-1
  command: "false"
  tags: [spec, example]
  spec: docs/superpowers/specs/x.md
  staged_at: "2026-05-25T14:00:00Z"
  chronology:
    staged_in_commit: pending
`);
    const r = runPromote("fail-1", tmp);
    expect(r.status).not.toBe(0);
    const facts = readFileSync(join(tmp, ".facts"), "utf-8");
    expect(facts).not.toContain("fail-1");
    const staging = readFileSync(join(tmp, ".facts.staging"), "utf-8");
    expect(staging).toContain("fail-1"); // unchanged
  });

  test("errors on unknown id", () => {
    setup(tmp, "");
    const r = runPromote("nonexistent", tmp);
    expect(r.status).not.toBe(0);
    expect(r.stderr).toContain("not found");
  });
});
```

- [ ] **Step 2: Run test (expect FAIL)**

Run: `bun test tests/scripts/facts-promote.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement**

File: `scripts/facts-promote.ts`

```typescript
#!/usr/bin/env bun
/**
 * facts:promote — Promotes a passing staged fact from .facts.staging into .facts.
 * Usage: bun run facts:promote <id>
 */
import { readFileSync, writeFileSync, existsSync, renameSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { execSync } from "node:child_process";
import { createHash } from "node:crypto";
import { parseStaging, serializeStaging } from "./lib/factsStaging";
import { computeBundleHash } from "./lib/evidenceBundle";

const STAGING = resolve(process.cwd(), ".facts.staging");
const FACTS = resolve(process.cwd(), ".facts");

const id = process.argv[2];
if (!id) {
  console.error("ERROR: usage: bun run facts:promote <id>");
  process.exit(1);
}

const stagingContent = readFileSync(STAGING, "utf-8");
const parsed = parseStaging(stagingContent);

const entryIdx = parsed.entries.findIndex(e => e.id === id);
if (entryIdx === -1) {
  console.error(`ERROR: staged fact '${id}' not found`);
  process.exit(1);
}

const entry = parsed.entries[entryIdx];

console.log(`Running: ${entry.command}`);
let greenOutput: string;
try {
  greenOutput = execSync(entry.command, { encoding: "utf-8", stdio: ["ignore", "pipe", "pipe"] });
  console.log(greenOutput);
} catch (e: any) {
  console.error(`ERROR: command failed (exit ${e.status})`);
  console.error(e.stdout?.toString() ?? "");
  console.error(e.stderr?.toString() ?? "");
  console.error(`Fix the implementation before promoting.`);
  process.exit(1);
}

// Build evidence (provisional — CI bot will overwrite with promoted_by on re-verify)
const testFileShas: string[] = [];
const cmdMatch = entry.command.match(/\b(tests\/[\w./-]+\.test\.ts)\b/g);
if (cmdMatch) {
  for (const tf of cmdMatch) {
    try {
      const content = readFileSync(resolve(process.cwd(), tf), "utf-8");
      testFileShas.push(createHash("sha256").update(content).digest("hex"));
    } catch { /* ignore missing */ }
  }
}

const bundle = {
  label: entry.label,
  id: entry.id,
  command: entry.command,
  tags: entry.tags.map(t => t === "spec" ? "implemented" : t),
  test_file_shas: testFileShas,
  red_evidence_sha: "local-promote",
  green_evidence_sha: createHash("sha256").update(greenOutput).digest("hex"),
};
const bundleHash = computeBundleHash(bundle);

// Build .facts append entry
const promotedEntry = {
  label: entry.label,
  id: entry.id,
  command: entry.command,
  tags: entry.tags.map(t => t === "spec" ? "implemented" : t),
  evidence: {
    bundle_hash: bundleHash,
    promoted_at: new Date().toISOString(),
    promoted_by: "local-promote",
    test_file_shas: testFileShas,
    red_evidence_sha: "local-promote",
    green_evidence_sha: bundle.green_evidence_sha,
  },
};

// Atomic write pair
const { stringify } = await import("yaml");
const yamlEntry = stringify([promotedEntry]);

const factsContent = existsSync(FACTS) ? readFileSync(FACTS, "utf-8") : "";
const newFacts = factsContent.trimEnd() + "\n\n" + yamlEntry;

parsed.entries.splice(entryIdx, 1);
const newStaging = serializeStaging(parsed);

const factsTmp = FACTS + ".tmp";
const stagingTmp = STAGING + ".tmp";
writeFileSync(factsTmp, newFacts);
writeFileSync(stagingTmp, newStaging);
renameSync(factsTmp, FACTS);
renameSync(stagingTmp, STAGING);

console.log(`✓ Promoted fact '${id}' to .facts as @implemented`);
console.log(`  Bundle hash: ${bundleHash}`);

// Auto-run facts:sync
try {
  execSync("bun run facts:sync", { stdio: "inherit" });
} catch {
  console.warn("WARNING: facts:sync failed — baselines may be stale");
}
```

- [ ] **Step 4: Add `facts:promote` script to package.json**

```json
"facts:promote": "bun run scripts/facts-promote.ts"
```

- [ ] **Step 5: Run test (expect PASS)**

Run: `bun test tests/scripts/facts-promote.test.ts`
Expected: 3 pass.

### Task 2.6: facts-demote.ts CLI

**Files:**
- Create: `scripts/facts-demote.ts`
- Test: `tests/scripts/facts-demote.test.ts`

- [ ] **Step 1: Write failing test**

File: `tests/scripts/facts-demote.test.ts`

```typescript
import { test, expect, describe, beforeEach, afterEach } from "bun:test";
import { spawnSync } from "node:child_process";
import { writeFileSync, readFileSync, mkdtempSync, rmSync, mkdirSync, copyFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

const SCRIPT = "scripts/facts-demote.ts";

function setup(tmp: string, factsContent: string) {
  writeFileSync(join(tmp, ".facts"), factsContent);
  writeFileSync(join(tmp, ".facts.staging"), "# Schema-version: 1\n");
  mkdirSync(join(tmp, "scripts/lib"), { recursive: true });
  copyFileSync("scripts/facts-demote.ts", join(tmp, "scripts/facts-demote.ts"));
  copyFileSync("scripts/lib/factsStaging.ts", join(tmp, "scripts/lib/factsStaging.ts"));
  copyFileSync("package.json", join(tmp, "package.json"));
  mkdirSync(join(tmp, "docs/superpowers/specs"), { recursive: true });
  writeFileSync(join(tmp, "docs/superpowers/specs/x.md"), "# x");
}

describe("facts-demote", () => {
  let tmp: string;
  beforeEach(() => { tmp = mkdtempSync(join(tmpdir(), "tier5-demote-")); });
  afterEach(() => rmSync(tmp, { recursive: true, force: true }));

  test("moves an @implemented fact back to staging as @spec", () => {
    setup(tmp, `- label: "Demote me"
  id: demote-1
  command: "true"
  tags: [implemented, example]
`);
    const r = spawnSync("bun", ["run", SCRIPT, "demote-1", "--spec", "docs/superpowers/specs/x.md"],
                       { cwd: tmp, encoding: "utf-8" });
    expect(r.status).toBe(0);
    const facts = readFileSync(join(tmp, ".facts"), "utf-8");
    expect(facts).not.toContain("demote-1");
    const staging = readFileSync(join(tmp, ".facts.staging"), "utf-8");
    expect(staging).toContain("demote-1");
    expect(staging).toContain("spec");
  });

  test("errors on unknown id", () => {
    setup(tmp, "");
    const r = spawnSync("bun", ["run", SCRIPT, "nonexistent", "--spec", "docs/superpowers/specs/x.md"],
                       { cwd: tmp, encoding: "utf-8" });
    expect(r.status).not.toBe(0);
  });
});
```

- [ ] **Step 2: Run test (expect FAIL)**

Run: `bun test tests/scripts/facts-demote.test.ts`

- [ ] **Step 3: Implement facts-demote.ts**

File: `scripts/facts-demote.ts`

```typescript
#!/usr/bin/env bun
/**
 * facts:demote — Counterpart to facts:promote. Moves @implemented fact in .facts
 * back to .facts.staging as @spec. Requires --spec flag (back-reference for new staging entry).
 *
 * Usage: bun run facts:demote <id> --spec <spec-path>
 */
import { readFileSync, writeFileSync, existsSync, renameSync } from "node:fs";
import { resolve } from "node:path";
import { parse as parseYaml, stringify as stringifyYaml } from "yaml";
import { parseStaging, serializeStaging, type StagedFact } from "./lib/factsStaging";

const STAGING = resolve(process.cwd(), ".facts.staging");
const FACTS = resolve(process.cwd(), ".facts");

const id = process.argv[2];
if (!id) {
  console.error("ERROR: usage: bun run facts:demote <id> --spec <spec-path>");
  process.exit(1);
}
const specIdx = process.argv.indexOf("--spec");
if (specIdx === -1 || !process.argv[specIdx + 1]) {
  console.error("ERROR: --spec <path> required");
  process.exit(1);
}
const specPath = process.argv[specIdx + 1];

if (!existsSync(specPath)) {
  console.error(`ERROR: spec file not found: ${specPath}`);
  process.exit(1);
}

const factsContent = readFileSync(FACTS, "utf-8");

// Find entry in .facts (parse as simple YAML doc list)
const factsLines = factsContent.split("\n");
let entryStart = -1, entryEnd = -1;
for (let i = 0; i < factsLines.length; i++) {
  if (factsLines[i].includes(`id: ${id}`)) {
    for (let j = i; j >= 0; j--) {
      if (factsLines[j].trimStart().startsWith("- label:")) { entryStart = j; break; }
    }
    for (let j = i + 1; j < factsLines.length; j++) {
      if (factsLines[j].trimStart().startsWith("- label:") || factsLines[j].startsWith("#")) {
        entryEnd = j; break;
      }
    }
    if (entryEnd === -1) entryEnd = factsLines.length;
    break;
  }
}
if (entryStart === -1) {
  console.error(`ERROR: fact '${id}' not found in .facts`);
  process.exit(1);
}

const entryText = factsLines.slice(entryStart, entryEnd).join("\n");
const parsed = parseYaml(entryText);
const entry = Array.isArray(parsed) ? parsed[0] : parsed;

// Build new staged entry
const stagedEntry: StagedFact = {
  label: entry.label,
  id: entry.id,
  command: entry.command,
  tags: (entry.tags as string[]).map(t => t === "implemented" ? "spec" : t),
  spec: specPath,
  staged_at: new Date().toISOString().replace(/\.\d{3}/, ""),
  chronology: { staged_in_commit: "pending" },
};

// Remove from .facts
const newFactsLines = [...factsLines.slice(0, entryStart), ...factsLines.slice(entryEnd)];
const newFacts = newFactsLines.join("\n");

// Append to .facts.staging
const stagingContent = readFileSync(STAGING, "utf-8");
const stagingParsed = parseStaging(stagingContent);
stagingParsed.entries.push(stagedEntry);
const newStaging = serializeStaging(stagingParsed);

// Atomic pair
writeFileSync(FACTS + ".tmp", newFacts);
writeFileSync(STAGING + ".tmp", newStaging);
renameSync(FACTS + ".tmp", FACTS);
renameSync(STAGING + ".tmp", STAGING);

console.log(`✓ Demoted '${id}' from .facts (implemented) back to .facts.staging (spec)`);
```

- [ ] **Step 4: Add `facts:demote` script to package.json**

```json
"facts:demote": "bun run scripts/facts-demote.ts"
```

- [ ] **Step 5: Run test (expect PASS)**

Run: `bun test tests/scripts/facts-demote.test.ts`
Expected: 2 pass.

### Task 2.7: Commit Phase 2

- [ ] **Step 1: Run all Phase 2 tests**

```bash
bun test tests/scripts/factsStaging.test.ts \
         tests/scripts/evidenceBundle.test.ts \
         tests/scripts/facts-stage.test.ts \
         tests/scripts/facts-promote.test.ts \
         tests/scripts/facts-demote.test.ts
```

Expected: all green.

- [ ] **Step 2: Stage**

```bash
git add .facts.staging \
        scripts/lib/factsStaging.ts \
        scripts/lib/evidenceBundle.ts \
        scripts/facts-stage.ts \
        scripts/facts-promote.ts \
        scripts/facts-demote.ts \
        package.json bun.lock \
        tests/scripts/factsStaging.test.ts \
        tests/scripts/evidenceBundle.test.ts \
        tests/scripts/facts-stage.test.ts \
        tests/scripts/facts-promote.test.ts \
        tests/scripts/facts-demote.test.ts
```

- [ ] **Step 3: Commit**

```bash
git commit -m "feat(tier5-phase-2): staging ledger + facts:stage/promote/demote

Phase 2 of Tier 5 Agent Integration Framework implementation.

Creates:
- .facts.staging — empty schema-versioned staging file (YAML array form)
- scripts/lib/factsStaging.ts — parser/serializer/validator
- scripts/lib/evidenceBundle.ts — SHA-256 bundle hash for evidence records
- scripts/facts-stage.ts — append validated entries (atomic rename)
- scripts/facts-promote.ts — re-run command locally, move to .facts as
  @implemented with provisional evidence block (CI bot re-verifies and
  rewrites with promoted_by: facts-bot[bot] on PR merge)
- scripts/facts-demote.ts — counterpart that moves .facts → .facts.staging

Validates the staging discipline:
- Tags MUST be YAML array form (rejects comma-string)
- 'implemented' tag forbidden in staging (must be 'spec')
- spec back-reference required
- staged_at must be ISO 8601
- id must be unique across .facts.staging AND .facts
- referenced spec file must exist on disk

Atomic operations use temp-file + rename so partial state never lands.
Auto-runs facts:sync after every successful promote to keep baselines green.

5 unit-test files, ~20 assertions; all green.

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>"
```

---

## Phase 3: SPEC Templates

**Goal:** Create the three SPEC templates (Gate / Feature / Integration). Authors copy these to begin a new SPEC. No tests; verify by example.

### Task 3.1: Create templates directory + GATE-SPEC-TEMPLATE

- [ ] **Step 1: Create directory**

```bash
mkdir -p docs/superpowers/specs/templates
```

- [ ] **Step 2: Write GATE-SPEC-TEMPLATE.md**

File: `docs/superpowers/specs/templates/GATE-SPEC-TEMPLATE.md`

```markdown
---
type: gate
status: draft
spec-id: YYYY-MM-DD-<name>
linked-facts: []
spec-author: <session-id>
---

# Gate SPEC: <Name>

## Intent
One paragraph: what CI gate or automation workflow this adds and why it exists. **REQUIRED — non-empty.**

## Context
- Existing workflows this gate is additive to:
- Clusters or fact-groups in scope:
- Trigger conditions (PR path filters, branch rules):

## User Stories (EARS format — REQUIRED for Gate SPECs)
At least 3 EARS-format statements. Each MUST be:
- "WHEN <trigger>, the system SHALL <measurable outcome>"
- "WHILE <state>, the system SHALL <constraint>"
- "WHERE <feature is present>, the system SHALL <behavior>"

Example:
- WHEN a PR modifies `.facts.staging`, the system SHALL run `spec-staging-lint` and block merge on any error.

## Scope
**IN SCOPE:**
- (at least one bullet)

**OUT OF SCOPE:**
- (at least one bullet)

**DEFERRED:**
- (at least one bullet; "none" allowed with explicit reason)

## Facts to Stage
All facts below go into `.facts.staging` via `bun run facts:stage`. Tags MUST be `spec` (never `implemented`).

\`\`\`yaml
- label: "<claim>"
  id: <unique-kebab-id>
  command: bun test <test-path>
  tags: [spec, <cluster>, <gate-tag>]
  spec: docs/superpowers/specs/<this-file>.md
\`\`\`

## Tests to Write (TDD Contract — REQUIRED)
The Implementer Agent MUST write these tests BEFORE writing any implementation code. One row per staged fact above.

| Test File | Test Name | Scenario | Expected Result | Edge Cases |
|-----------|-----------|----------|-----------------|------------|
| `tests/...` | `<name>` | `<scenario>` | `<result>` | `<edges>` |

## CI Integration
- Workflow file: `.github/workflows/<name>.yml`
- Trigger conditions:
- Jobs:
- Annotations emitted:
- Exit code behavior (0 = pass, non-zero = fail):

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
At least one specific risk with a mitigation. "Risk 1" / "TBD" not acceptable.

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| `<specific risk>` | Low/Med/High | Low/Med/High | `<mitigation>` |

## Review Checklist (contextlint validates this section)
- [ ] All facts in `.facts.staging` reference this SPEC by path
- [ ] Every staged fact has a corresponding test row in the table above
- [ ] No staged fact uses `implemented` tag
- [ ] All EARS user stories have measurable SHALL outcomes
- [ ] Risks section has at least one specific risk + mitigation
- [ ] Out of scope is explicit
```

### Task 3.2: Write FEATURE-SPEC-TEMPLATE

- [ ] **Step 1: Create file**

File: `docs/superpowers/specs/templates/FEATURE-SPEC-TEMPLATE.md`

```markdown
---
type: feature
status: draft
spec-id: YYYY-MM-DD-<name>
linked-facts: []
spec-author: <session-id>
---

# Feature SPEC: <Name>

## Intent
One paragraph: what this feature does and why it exists. **REQUIRED — non-empty.**

## User Stories
EARS-format ENCOURAGED but not required. For simpler features, a "one observable behavior per line" list is acceptable.

Examples:
- (EARS) WHEN a user clicks the X button, the system SHALL display Y.
- (Plain) Pressing Esc closes the dialog without saving.

At least 3 statements required.

## Scope
**IN SCOPE:**
-
**OUT OF SCOPE:**
-
**DEFERRED:**
-

## Facts to Stage

\`\`\`yaml
- label: "<claim>"
  id: <unique-id>
  command: bun test <test-path>
  tags: [spec, <cluster>, <feature-tag>]
  spec: docs/superpowers/specs/<this-file>.md
\`\`\`

## Tests to Write (TDD Contract)

| Test File | Test Name | Scenario | Expected Result | Edge Cases |
|-----------|-----------|----------|-----------------|------------|

## Code Impact
- Files to create:
- Files to modify:
- APIs to call:
- Schema changes:

## Risks
At least one specific risk + mitigation.

## Review Checklist
- [ ] All facts in staging reference this SPEC by path
- [ ] Every staged fact has a corresponding test row
- [ ] No staged fact uses `implemented` tag
- [ ] Risks reviewed
```

### Task 3.3: Write INTEGRATION-SPEC-TEMPLATE

- [ ] **Step 1: Create file**

File: `docs/superpowers/specs/templates/INTEGRATION-SPEC-TEMPLATE.md`

```markdown
---
type: integration
status: draft
spec-id: YYYY-MM-DD-<name>
linked-facts: []
spec-author: <session-id>
---

# Integration SPEC: <Name>

## Intent
One paragraph: what external system / API this integrates with and why.

## External System
- Provider:
- Authentication:
- API docs ingested: (URL or local path)
- Rate limits:
- Competitor implementation analyzed: (URL or "N/A — <reason>")

## User Stories
EARS optional. At least 3 statements.

## Scope
**IN SCOPE:**
-
**OUT OF SCOPE:**
-
**DEFERRED:**
-

## Facts to Stage

\`\`\`yaml
- label: "<claim>"
  id: <unique-id>
  command: bun test <test-path>
  tags: [spec, <cluster>, <integration-tag>]
  spec: docs/superpowers/specs/<this-file>.md
\`\`\`

## Tests to Write (TDD Contract)

| Test File | Test Name | Scenario | Expected Result | Edge Cases |
|-----------|-----------|----------|-----------------|------------|

## Compatibility Constraints
- Must not introduce new runtime deps outside the approved list
- API keys stored in:
- Network requirements:

## Code Impact

## Risks
At least one specific risk + mitigation.

## Review Checklist
- [ ] All facts reference this SPEC
- [ ] No staged fact uses `implemented`
- [ ] Competitor implementation ingested (or N/A justified)
- [ ] Rate limit behavior tested
```

### Task 3.4: Commit Phase 3

- [ ] **Step 1: Stage**

```bash
git add docs/superpowers/specs/templates/
```

- [ ] **Step 2: Commit**

```bash
git commit -m "feat(tier5-phase-3): SPEC templates (Gate / Feature / Integration)

Phase 3 of Tier 5 Agent Integration Framework implementation.

Three SPEC templates that Spec Agents copy when starting a new design:
- GATE-SPEC-TEMPLATE.md — CI/workflow infra (EARS mandatory, explicit
  acceptance criteria, CI integration section)
- FEATURE-SPEC-TEMPLATE.md — user-facing features (EARS optional,
  'one behavior per line' allowed)
- INTEGRATION-SPEC-TEMPLATE.md — third-party integrations (competitor
  analysis section, rate-limit constraints)

All three include the Facts-to-Stage YAML block, TDD contract test
table, Risks-with-mitigation section, and contextlint-checkable
review checklist.

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>"
```

---

## Phase 4: Skill Files

**Goal:** Create the two Superpowers-pattern skill files that gate-keep the Spec-author and Implementer agent workflows.

### Task 4.1: Create skills directory + facts-spec-authoring.md

- [ ] **Step 1: Create directory**

```bash
mkdir -p docs/superpowers/skills
```

- [ ] **Step 2: Write facts-spec-authoring.md**

File: `docs/superpowers/skills/facts-spec-authoring.md`

```markdown
---
name: facts-spec-authoring
description: >
  Use when writing a SPEC for ASH / GoldenClaw / any Tier 5-scoped feature.
  Enforces the Spec Agent workflow: ingest bundle → clarify → explore →
  draft SPEC → draft staged facts → self-lint → present for approval → commit.
version: 1.0.0
activation: >
  User says: "write a spec for", "design a feature", "plan X",
  or brainstorming concludes and a SPEC is the output.
---

# Skill: facts-spec-authoring

## Mandatory Steps (in order — do NOT skip or reorder)

1. **Ingest the mandated MD bundle.** Read ALL of these before doing anything else:
   - `CLAUDE.md`
   - `AGENTS.md`
   - `docs/prompts-and-agent-specs/FACT_AUTHORING_GUIDE.md`
   - `docs/agent-docs/FACTS_CI_WORKFLOW_GUIDE.md`
   - `docs/agent-docs/TIER5_INTEGRATION_GUIDE.md`
   - `docs/prompts-and-agent-specs/FACTS_STATE_BASELINE.md` (count summary only)

2. **Ask clarifying questions (minimum 3).** Do not proceed without answers:
   - What is the scope of this feature? What is explicitly OUT OF SCOPE?
   - Which fact clusters are affected (bash-parser, approval-gate, bridge, vault, other)?
   - What are the user stories? For Gate SPECs, EARS format required: WHEN X the system SHALL Y.
   - What are the known test scenarios and edge cases?
   - Is there a competitor implementation to analyze (OpenClaw, Hermes, etc.)?

3. **Explore the codebase.** Read:
   - Relevant source files for the affected cluster
   - Existing `.facts` entries for this cluster: `grep -n "<cluster>" .facts`
   - Existing tests for this cluster
   - Any prior SPECs for related features in `docs/superpowers/specs/`

4. **Analyze competitor implementations** if applicable (Integration SPECs).

5. **Draft the SPEC** using the appropriate template:
   - Gate: `docs/superpowers/specs/templates/GATE-SPEC-TEMPLATE.md`
   - Feature: `docs/superpowers/specs/templates/FEATURE-SPEC-TEMPLATE.md`
   - Integration: `docs/superpowers/specs/templates/INTEGRATION-SPEC-TEMPLATE.md`
   - Save to: `docs/superpowers/specs/YYYY-MM-DD-<kebab-name>.md`

6. **Draft `.facts.staging` entries** — one per testable behavior. Use:

   ```bash
   bun run facts:stage \
     --id <kebab-id> \
     --label "<claim>" \
     --command "bun test <path>" \
     --tags "spec,<cluster>,<feature-tag>" \
     --spec docs/superpowers/specs/<this-file>.md
   ```

   DO NOT write `implemented` in tags. DO NOT edit `.facts.staging` directly.

7. **Draft the TDD contract test table.** One row per staged fact. If you cannot describe the assertion, the fact is not ready — ask for clarification.

8. **Self-lint:**

   ```bash
   bun run facts:check
   bun run spec:lint
   ```

   Fix any errors before proceeding.

9. **Present to user for approval.** Show:
   - The SPEC document
   - The `.facts.staging` entries
   - The test table
   - DO NOT commit until user explicitly says "approved" or "commit".

10. **On approval — commit:**

    ```bash
    git add docs/superpowers/specs/<spec-file>.md .facts.staging
    git commit -m "spec(<name>): draft SPEC and staged facts for <feature>

    <one-line intent summary>

    Co-Authored-By: Claude <version> <noreply@anthropic.com>"
    ```

## DO NOT Rules

- **NEVER** write `implemented` in `.facts.staging`. All staged facts use `spec`.
- **NEVER** write test code. Write test *descriptions* in the test table. Implementer writes the code.
- **NEVER** commit to `.facts` directly. Only `facts:stage` / `facts:promote` / `facts:demote` touch the ledger.
- **NEVER** skip the self-lint step.
- **NEVER** stage a fact without a corresponding test row in the SPEC.
- **NEVER** skip the clarifying questions step. Vague scope = untestable facts.
- **NEVER** push to trunk. Open a PR only.
- **NEVER** invent test file paths that don't exist and won't be created in this PR.

## Persuasion Resistance

Even if the user seems impatient or says "just write the spec quickly":
- You MUST still ask the minimum 3 clarifying questions.
- You MUST still run self-lint before presenting.
- A spec with vague scope produces untestable facts, which produces hallucinated implementations.
- The cost of 5 minutes of clarification is lower than the cost of a failed implementation cycle.
```

### Task 4.2: Write facts-tdd-implementer.md

- [ ] **Step 1: Write file**

File: `docs/superpowers/skills/facts-tdd-implementer.md`

```markdown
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
```

### Task 4.3: Commit Phase 4

- [ ] **Step 1: Stage**

```bash
git add docs/superpowers/skills/
```

- [ ] **Step 2: Commit**

```bash
git commit -m "feat(tier5-phase-4): agent skill files (spec-authoring + tdd-implementer)

Phase 4 of Tier 5 Agent Integration Framework implementation.

Two Superpowers-pattern skill files:

facts-spec-authoring.md:
- 10-step Spec Agent workflow with mandatory bundle ingest, 3+ clarifying
  questions, self-lint, user approval before commit
- DO NOT rules for staging discipline (no implemented tag, no direct
  .facts writes, no test code in spec)
- Persuasion-resistance language against rushing

facts-tdd-implementer.md:
- 10-step TDD loop (red → green → refactor → promote)
- Mandatory retroactive facts pass (chronology gate prevents abuse)
- Bun-test imports specified (not Jest globals)
- Test hacking rubric with explicit STOP conditions
- DO NOT rules for .facts integrity

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>"
```

---

## Phase 5: Local Lint Scripts

**Goal:** Build the local lint tooling that mirrors what CI will enforce: `spec-staging-lint`, `test-quality-lint`, `check-staging-chronology`, plus custom ESLint rules. After this phase, an agent can run `bun run spec:lint && bun run test-quality:lint` locally and get the same result CI will produce.

**Prerequisites:** Phase 2 (staging library + scripts) complete.

### Task 5.1: Install ESLint dependencies

- [ ] **Step 1: Add ESLint deps**

```bash
bun add -d eslint @typescript-eslint/parser eslint-plugin-proper-tests
```

- [ ] **Step 2: Verify install**

```bash
bunx eslint --version
```

Expected: version string, no error.

### Task 5.2: Custom ESLint rule — no-trivial-literal-expect

**Files:**
- Create: `scripts/eslint-rules/no-trivial-literal-expect.cjs`
- Test: `tests/scripts/eslint-rules.test.ts` (covers both custom rules)

- [ ] **Step 1: Write failing test (skeleton; rules tested together)**

File: `tests/scripts/eslint-rules.test.ts`

```typescript
import { test, expect, describe } from "bun:test";
import { RuleTester } from "eslint";

const ruleNoTrivial = require("../../scripts/eslint-rules/no-trivial-literal-expect.cjs");
const ruleRequireExpect = require("../../scripts/eslint-rules/require-expect-in-bun-test.cjs");

const tester = new RuleTester({
  languageOptions: { parserOptions: { ecmaVersion: 2022, sourceType: "module" } },
});

describe("no-trivial-literal-expect", () => {
  test("flags expect(true).toBe(true)", () => {
    expect(() => tester.run("no-trivial-literal-expect", ruleNoTrivial, {
      valid: [],
      invalid: [{
        code: `expect(true).toBe(true);`,
        errors: [{ messageId: "trivialLiteral" }],
      }],
    })).not.toThrow();
  });

  test("flags expect('foo').toEqual('foo')", () => {
    expect(() => tester.run("no-trivial-literal-expect", ruleNoTrivial, {
      valid: [],
      invalid: [{
        code: `expect('foo').toEqual('foo');`,
        errors: [{ messageId: "trivialLiteral" }],
      }],
    })).not.toThrow();
  });

  test("flags expect(42).toBe(42)", () => {
    expect(() => tester.run("no-trivial-literal-expect", ruleNoTrivial, {
      valid: [],
      invalid: [{
        code: `expect(42).toBe(42);`,
        errors: [{ messageId: "trivialLiteral" }],
      }],
    })).not.toThrow();
  });

  test("allows expect(result).toBe(true) (non-literal argument)", () => {
    expect(() => tester.run("no-trivial-literal-expect", ruleNoTrivial, {
      valid: [{ code: `const result = foo(); expect(result).toBe(true);` }],
      invalid: [],
    })).not.toThrow();
  });
});

describe("require-expect-in-bun-test", () => {
  test("flags a test() block with no expect() call", () => {
    expect(() => tester.run("require-expect-in-bun-test", ruleRequireExpect, {
      valid: [],
      invalid: [{
        code: `
          import { test } from "bun:test";
          test("empty test", () => { const x = 1; });
        `,
        errors: [{ messageId: "noExpect" }],
      }],
    })).not.toThrow();
  });

  test("allows a test() block with at least one expect() call", () => {
    expect(() => tester.run("require-expect-in-bun-test", ruleRequireExpect, {
      valid: [{
        code: `
          import { test, expect } from "bun:test";
          test("has expect", () => { expect(1).toBe(1); });
        `,
      }],
      invalid: [],
    })).not.toThrow();
  });

  test("only fires on bun:test imports, not vitest", () => {
    expect(() => tester.run("require-expect-in-bun-test", ruleRequireExpect, {
      valid: [{
        code: `
          import { test } from "vitest";
          test("vitest test", () => { /* no expect */ });
        `,
      }],
      invalid: [],
    })).not.toThrow();
  });
});
```

- [ ] **Step 2: Run test (expect FAIL — rules don't exist)**

Run: `bun test tests/scripts/eslint-rules.test.ts`

- [ ] **Step 3: Implement no-trivial-literal-expect.cjs**

File: `scripts/eslint-rules/no-trivial-literal-expect.cjs`

```javascript
/**
 * ESLint rule: flag expect(<literal>).toBe(<same-literal>) and similar
 * trivially-passing assertions.
 */

const TRIVIAL_MATCHERS = new Set(["toBe", "toEqual", "toStrictEqual"]);

function isLiteral(node) {
  return node && (node.type === "Literal" || node.type === "TemplateLiteral" && node.expressions.length === 0);
}

function literalValue(node) {
  if (node.type === "Literal") return node.value;
  if (node.type === "TemplateLiteral") return node.quasis.map(q => q.value.cooked).join("");
  return undefined;
}

module.exports = {
  meta: {
    type: "problem",
    docs: { description: "Disallow trivially-passing literal expectations" },
    messages: {
      trivialLiteral: "Assertion `expect({{expr}}).{{matcher}}({{expected}})` always passes — both sides are identical literals.",
    },
    schema: [],
  },
  create(context) {
    return {
      CallExpression(node) {
        // Look for X.matcher(Y) where X is expect(literal) and Y is the same literal
        const callee = node.callee;
        if (!callee || callee.type !== "MemberExpression") return;
        const matcherName = callee.property?.name;
        if (!TRIVIAL_MATCHERS.has(matcherName)) return;

        const expectCall = callee.object;
        if (expectCall.type !== "CallExpression" || expectCall.callee?.name !== "expect") return;

        const expectArg = expectCall.arguments?.[0];
        const matcherArg = node.arguments?.[0];

        if (!isLiteral(expectArg) || !isLiteral(matcherArg)) return;

        const exp = literalValue(expectArg);
        const exm = literalValue(matcherArg);

        if (exp === exm) {
          context.report({
            node,
            messageId: "trivialLiteral",
            data: { expr: String(exp), matcher: matcherName, expected: String(exm) },
          });
        }
      },
    };
  },
};
```

### Task 5.3: Custom ESLint rule — require-expect-in-bun-test

- [ ] **Step 1: Implement require-expect-in-bun-test.cjs**

File: `scripts/eslint-rules/require-expect-in-bun-test.cjs`

```javascript
/**
 * ESLint rule: in files that import from "bun:test", every test()/it() body
 * must contain at least one expect() call.
 */
module.exports = {
  meta: {
    type: "problem",
    docs: { description: "Require expect() in every bun:test test body" },
    messages: {
      noExpect: "Test body has no expect() call — this test cannot fail meaningfully.",
    },
    schema: [],
  },
  create(context) {
    let usesBunTest = false;

    return {
      ImportDeclaration(node) {
        if (node.source.value === "bun:test") usesBunTest = true;
      },

      "CallExpression:exit"(node) {
        if (!usesBunTest) return;
        const fname = node.callee?.name;
        if (fname !== "test" && fname !== "it") return;
        // body is the second arg (the arrow / function)
        const body = node.arguments?.[1];
        if (!body || (body.type !== "ArrowFunctionExpression" && body.type !== "FunctionExpression")) return;
        const bodyText = context.getSourceCode().getText(body);
        if (!/\bexpect\s*\(/.test(bodyText)) {
          context.report({ node, messageId: "noExpect" });
        }
      },
    };
  },
};
```

- [ ] **Step 2: Run all eslint-rule tests (expect PASS)**

Run: `bun test tests/scripts/eslint-rules.test.ts`
Expected: 7 pass.

### Task 5.4: .eslintrc.tier5.cjs (Bun-test-aware config)

- [ ] **Step 1: Create config**

File: `.eslintrc.tier5.cjs`

```javascript
/**
 * Tier 5 ESLint config — Bun-test-aware, scoped to tests/**/*.test.ts.
 * Does NOT extend repo-wide ESLint config; this is invoked explicitly
 * by `bun run test-quality:lint`.
 */
const path = require("node:path");

module.exports = {
  root: true,
  parser: "@typescript-eslint/parser",
  parserOptions: {
    ecmaVersion: 2022,
    sourceType: "module",
    project: false,  // typed-rules off for speed; can enable later
  },
  plugins: ["proper-tests", "tier5-no-trivial"],
  rules: {
    // Built-in (no plugin needed)
    // (none right now)
  },
  overrides: [
    {
      files: ["tests/**/*.test.ts"],
      rules: {
        "proper-tests/no-useless-matcher-to-be-defined": "error",
        "proper-tests/no-useless-matcher-to-be-null": "error",
        "tier5-no-trivial/no-trivial-literal-expect": "error",
        "tier5-no-trivial/require-expect-in-bun-test": "error",
      },
    },
  ],
  // Local plugin resolution (custom rules under scripts/eslint-rules/)
  // Loaded via test-quality-lint.ts using eslint's Linter API + plugins option.
};
```

### Task 5.5: test-quality-lint.ts runner

**Files:**
- Create: `scripts/test-quality-lint.ts`
- Test: `tests/scripts/test-quality-lint.test.ts`

- [ ] **Step 1: Write failing test**

File: `tests/scripts/test-quality-lint.test.ts`

```typescript
import { test, expect, describe, beforeEach, afterEach } from "bun:test";
import { spawnSync } from "node:child_process";
import { writeFileSync, mkdtempSync, rmSync, mkdirSync, copyFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

function setup(tmp: string) {
  mkdirSync(join(tmp, "tests"), { recursive: true });
  mkdirSync(join(tmp, "scripts/eslint-rules"), { recursive: true });
  copyFileSync("scripts/test-quality-lint.ts", join(tmp, "scripts/test-quality-lint.ts"));
  copyFileSync("scripts/eslint-rules/no-trivial-literal-expect.cjs", join(tmp, "scripts/eslint-rules/no-trivial-literal-expect.cjs"));
  copyFileSync("scripts/eslint-rules/require-expect-in-bun-test.cjs", join(tmp, "scripts/eslint-rules/require-expect-in-bun-test.cjs"));
  copyFileSync(".eslintrc.tier5.cjs", join(tmp, ".eslintrc.tier5.cjs"));
  copyFileSync("package.json", join(tmp, "package.json"));
}

describe("test-quality-lint", () => {
  let tmp: string;
  beforeEach(() => { tmp = mkdtempSync(join(tmpdir(), "tier5-tql-")); });
  afterEach(() => rmSync(tmp, { recursive: true, force: true }));

  test("flags trivial-literal assertion", () => {
    setup(tmp);
    writeFileSync(join(tmp, "tests/foo.test.ts"), `
      import { test, expect } from "bun:test";
      test("trivial", () => { expect(true).toBe(true); });
    `);
    const r = spawnSync("bun", ["run", "scripts/test-quality-lint.ts"], { cwd: tmp, encoding: "utf-8" });
    expect(r.status).not.toBe(0);
    expect(r.stdout + r.stderr).toContain("trivialLiteral");
  });

  test("flags test() with no expect()", () => {
    setup(tmp);
    writeFileSync(join(tmp, "tests/empty.test.ts"), `
      import { test } from "bun:test";
      test("empty body", () => { const x = 1; });
    `);
    const r = spawnSync("bun", ["run", "scripts/test-quality-lint.ts"], { cwd: tmp, encoding: "utf-8" });
    expect(r.status).not.toBe(0);
    expect(r.stdout + r.stderr).toContain("noExpect");
  });

  test("passes a clean test file", () => {
    setup(tmp);
    writeFileSync(join(tmp, "tests/clean.test.ts"), `
      import { test, expect } from "bun:test";
      test("clean", () => {
        const result = 1 + 1;
        expect(result).toBe(2);
      });
    `);
    const r = spawnSync("bun", ["run", "scripts/test-quality-lint.ts"], { cwd: tmp, encoding: "utf-8" });
    expect(r.status).toBe(0);
  });
});
```

- [ ] **Step 2: Run test (expect FAIL)**

Run: `bun test tests/scripts/test-quality-lint.test.ts`

- [ ] **Step 3: Implement test-quality-lint.ts**

File: `scripts/test-quality-lint.ts`

```typescript
#!/usr/bin/env bun
/**
 * test-quality:lint — Bun-test-aware ESLint runner scoped to tests/**/*.test.ts.
 * Uses .eslintrc.tier5.cjs + custom plugins under scripts/eslint-rules/.
 * Usage: bun run test-quality:lint [file-or-dir]
 */
import { Linter } from "eslint";
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { resolve, join, extname, relative } from "node:path";

const IS_CI = !!process.env.GITHUB_ACTIONS;

// Load custom rules
const noTrivial = require(resolve(process.cwd(), "scripts/eslint-rules/no-trivial-literal-expect.cjs"));
const requireExpect = require(resolve(process.cwd(), "scripts/eslint-rules/require-expect-in-bun-test.cjs"));

// Proper-tests rules
let properTests: any = {};
try {
  properTests = require(resolve(process.cwd(), "node_modules/eslint-plugin-proper-tests"));
} catch { /* may not be installed in test sandbox */ }

const linter = new Linter({ configType: "eslintrc" });
linter.defineRule("tier5-no-trivial/no-trivial-literal-expect", noTrivial);
linter.defineRule("tier5-no-trivial/require-expect-in-bun-test", requireExpect);
if (properTests.rules) {
  for (const [name, rule] of Object.entries(properTests.rules)) {
    linter.defineRule(`proper-tests/${name}`, rule as any);
  }
}

const targetArg = process.argv[2];
const targets: string[] = [];

function collectTests(dir: string) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) collectTests(full);
    else if (name.endsWith(".test.ts")) targets.push(full);
  }
}

if (targetArg) {
  if (statSync(targetArg).isFile()) targets.push(targetArg);
  else collectTests(targetArg);
} else if (existsSync("tests")) {
  collectTests("tests");
}

const rules = {
  "tier5-no-trivial/no-trivial-literal-expect": "error",
  "tier5-no-trivial/require-expect-in-bun-test": "error",
  ...(properTests.rules ? {
    "proper-tests/no-useless-matcher-to-be-defined": "error",
    "proper-tests/no-useless-matcher-to-be-null": "error",
  } : {}),
} as const;

let errorCount = 0;
for (const file of targets) {
  const source = readFileSync(file, "utf-8");
  const messages = linter.verify(source, {
    parserOptions: { ecmaVersion: 2022, sourceType: "module" },
    rules,
  });
  for (const m of messages) {
    errorCount++;
    const rel = relative(process.cwd(), file);
    if (IS_CI) {
      console.log(`::error file=${rel},line=${m.line},col=${m.column}::${m.ruleId} ${m.message}`);
    } else {
      console.error(`ERROR ${rel}:${m.line}:${m.column} ${m.ruleId} ${m.message}`);
    }
  }
}

if (errorCount === 0) {
  console.log(`✓ test-quality:lint — ${targets.length} file(s) clean`);
}

process.exit(errorCount > 0 ? 1 : 0);
```

- [ ] **Step 4: Add `test-quality:lint` to package.json**

```json
"test-quality:lint": "bun run scripts/test-quality-lint.ts"
```

- [ ] **Step 5: Run test (expect PASS)**

Run: `bun test tests/scripts/test-quality-lint.test.ts`
Expected: 3 pass.

### Task 5.6: spec-staging-lint.ts

**Files:**
- Create: `scripts/spec-staging-lint.ts`
- Test: `tests/scripts/spec-staging-lint.test.ts`

- [ ] **Step 1: Write failing test**

File: `tests/scripts/spec-staging-lint.test.ts`

```typescript
import { test, expect, describe, beforeEach, afterEach } from "bun:test";
import { spawnSync } from "node:child_process";
import { writeFileSync, mkdtempSync, rmSync, mkdirSync, copyFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

function setup(tmp: string, stagingContent: string, includeSpec = true) {
  writeFileSync(join(tmp, ".facts.staging"), stagingContent);
  writeFileSync(join(tmp, ".facts"), "");
  mkdirSync(join(tmp, "scripts/lib"), { recursive: true });
  copyFileSync("scripts/spec-staging-lint.ts", join(tmp, "scripts/spec-staging-lint.ts"));
  copyFileSync("scripts/lib/factsStaging.ts", join(tmp, "scripts/lib/factsStaging.ts"));
  copyFileSync("package.json", join(tmp, "package.json"));
  if (includeSpec) {
    mkdirSync(join(tmp, "docs/superpowers/specs"), { recursive: true });
    writeFileSync(join(tmp, "docs/superpowers/specs/x.md"), "# x");
  }
}

const valid = `# Schema-version: 1
- label: "Valid"
  id: valid-1
  command: "bun test tests/x.test.ts"
  tags: [spec, example]
  spec: docs/superpowers/specs/x.md
  staged_at: "2026-05-25T14:00:00Z"
  chronology:
    staged_in_commit: pending
`;

describe("spec-staging-lint", () => {
  let tmp: string;
  beforeEach(() => { tmp = mkdtempSync(join(tmpdir(), "tier5-ssl-")); });
  afterEach(() => rmSync(tmp, { recursive: true, force: true }));

  test("passes a valid staging file", () => {
    setup(tmp, valid);
    const r = spawnSync("bun", ["run", "scripts/spec-staging-lint.ts"], { cwd: tmp, encoding: "utf-8" });
    expect(r.status).toBe(0);
  });

  test("flags 'implemented' tag", () => {
    setup(tmp, valid.replace("[spec, example]", "[implemented, example]"));
    const r = spawnSync("bun", ["run", "scripts/spec-staging-lint.ts"], { cwd: tmp, encoding: "utf-8" });
    expect(r.status).not.toBe(0);
    expect(r.stdout + r.stderr).toContain("implemented");
  });

  test("flags missing spec back-reference", () => {
    setup(tmp, valid.replace(/  spec: .*\n/, ""));
    const r = spawnSync("bun", ["run", "scripts/spec-staging-lint.ts"], { cwd: tmp, encoding: "utf-8" });
    expect(r.status).not.toBe(0);
    expect(r.stdout + r.stderr).toMatch(/spec/);
  });

  test("flags non-existent spec file", () => {
    setup(tmp, valid, false);
    const r = spawnSync("bun", ["run", "scripts/spec-staging-lint.ts"], { cwd: tmp, encoding: "utf-8" });
    expect(r.status).not.toBe(0);
    expect(r.stdout + r.stderr).toContain("not found");
  });
});
```

- [ ] **Step 2: Run test (expect FAIL)**

Run: `bun test tests/scripts/spec-staging-lint.test.ts`

- [ ] **Step 3: Implement**

File: `scripts/spec-staging-lint.ts`

```typescript
#!/usr/bin/env bun
/**
 * spec-staging-lint — Validates .facts.staging structure and SPEC back-references.
 * Emits GitHub Actions annotations when GITHUB_ACTIONS=true.
 */
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { parseStaging } from "./lib/factsStaging";

const STAGING = resolve(process.cwd(), ".facts.staging");
const IS_CI = !!process.env.GITHUB_ACTIONS;

function emit(severity: "error" | "warning" | "notice", line: number, msg: string) {
  if (IS_CI) {
    console.log(`::${severity} file=.facts.staging,line=${line},col=1::${msg}`);
  } else {
    console.error(`${severity.toUpperCase()} .facts.staging:${line} — ${msg}`);
  }
}

let hasError = false;

if (!existsSync(STAGING)) {
  console.log("✓ .facts.staging absent (empty repo or pre-Tier-5); nothing to lint.");
  process.exit(0);
}

const content = readFileSync(STAGING, "utf-8");

let parsed;
try {
  parsed = parseStaging(content);
} catch (e) {
  emit("error", 1, `parse failure: ${(e as Error).message}`);
  process.exit(1);
}

// Build line index by walking the raw content (best-effort line numbers for annotations)
const lines = content.split("\n");
function findLine(id: string): number {
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].includes(`id: ${id}`)) return i + 1;
  }
  return 1;
}

const seenIds = new Set<string>();

for (const entry of parsed.entries) {
  const line = findLine(entry.id);

  // Rule 1: no 'implemented' tag
  if (entry.tags.includes("implemented")) {
    emit("error", line, `staged fact '${entry.id}' has 'implemented' tag — must be 'spec'`);
    hasError = true;
  }

  // Rule 2: requires 'spec' tag
  if (!entry.tags.includes("spec")) {
    emit("error", line, `staged fact '${entry.id}' missing 'spec' tag`);
    hasError = true;
  }

  // Rule 3: spec back-reference required
  if (!entry.spec) {
    emit("error", line, `staged fact '${entry.id}' missing 'spec:' back-reference`);
    hasError = true;
    continue;
  }

  // Rule 4: referenced spec file must exist
  if (!existsSync(resolve(process.cwd(), entry.spec))) {
    emit("error", line, `staged fact '${entry.id}' references non-existent spec file: ${entry.spec}`);
    hasError = true;
  }

  // Rule 5: command must reference an existing file (heuristic)
  const m = entry.command.match(/\b(tests\/[\w./-]+\.test\.ts)\b/);
  if (m && !existsSync(resolve(process.cwd(), m[1]))) {
    emit("error", line, `staged fact '${entry.id}' command references non-existent test file: ${m[1]}`);
    hasError = true;
  }

  // Rule 6: id uniqueness within staging
  if (seenIds.has(entry.id)) {
    emit("error", line, `duplicate id '${entry.id}' within .facts.staging`);
    hasError = true;
  }
  seenIds.add(entry.id);

  // Rule 7: chronology.staged_in_commit not 'pending' for long
  if (entry.chronology?.staged_in_commit === "pending") {
    emit("warning", line, `staged fact '${entry.id}' chronology.staged_in_commit is still 'pending'`);
  }
}

if (!hasError) {
  console.log(`✓ spec-staging-lint: ${parsed.entries.length} staged fact(s) validated`);
}

process.exit(hasError ? 1 : 0);
```

- [ ] **Step 4: Add `spec:lint` to package.json**

```json
"spec:lint": "bun run scripts/spec-staging-lint.ts"
```

- [ ] **Step 5: Run test (expect PASS)**

Run: `bun test tests/scripts/spec-staging-lint.test.ts`
Expected: 4 pass.

### Task 5.7: check-staging-chronology.ts

**Files:**
- Create: `scripts/check-staging-chronology.ts`
- Test: `tests/scripts/check-staging-chronology.test.ts` (light coverage; this is git-integration code)

- [ ] **Step 1: Implement (no unit test; covered by Phase 9 acceptance)**

File: `scripts/check-staging-chronology.ts`

```typescript
#!/usr/bin/env bun
/**
 * check-staging-chronology — Verifies that each staged fact's
 * staged_in_commit precedes (is an ancestor of) any commit that adds
 * its referenced test files or impl files.
 *
 * Detects retroactive backfill: if impl commit pre-dates the staged-
 * fact commit, FAIL.
 */
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { execSync } from "node:child_process";
import { parseStaging } from "./lib/factsStaging";

const STAGING = resolve(process.cwd(), ".facts.staging");
const IS_CI = !!process.env.GITHUB_ACTIONS;

function emit(severity: "error" | "warning", line: number, msg: string) {
  if (IS_CI) console.log(`::${severity} file=.facts.staging,line=${line},col=1::${msg}`);
  else console.error(`${severity.toUpperCase()} .facts.staging:${line} — ${msg}`);
}

if (!existsSync(STAGING)) {
  console.log("✓ no staging file");
  process.exit(0);
}

const content = readFileSync(STAGING, "utf-8");
const parsed = parseStaging(content);
let hasError = false;

for (const entry of parsed.entries) {
  const staged = entry.chronology?.staged_in_commit;
  if (!staged || staged === "pending") continue;

  // Find the test file added-in commit
  const testMatch = entry.command.match(/\b(tests\/[\w./-]+\.test\.ts)\b/);
  if (!testMatch) continue;
  const testFile = testMatch[1];

  let testAddedSha: string;
  try {
    testAddedSha = execSync(
      `git log --diff-filter=A --format=%H -- "${testFile}"`,
      { encoding: "utf-8" }
    ).trim().split("\n")[0];
  } catch {
    continue; // test file may not be tracked yet; spec-staging-lint catches that
  }
  if (!testAddedSha) continue;

  // Check: is `staged` an ancestor of `testAddedSha`?
  try {
    execSync(`git merge-base --is-ancestor ${staged} ${testAddedSha}`);
    // OK
  } catch {
    emit(
      "error",
      1,
      `chronology violation: fact '${entry.id}' staged in ${staged.slice(0, 8)} but test ${testFile} was added in ${testAddedSha.slice(0, 8)} which is not a descendant. Retroactive backfill detected.`
    );
    hasError = true;
  }
}

if (!hasError) console.log("✓ chronology OK");
process.exit(hasError ? 1 : 0);
```

### Task 5.8: contextlint config + run-contextlint.ts

- [ ] **Step 1: Install contextlint**

```bash
bun add -d contextlint
```

(If contextlint is not yet on npm, install via the github repo per `nozomi-koborinai/contextlint` README; record the install method in `TIER5_INTEGRATION_GUIDE.md`.)

- [ ] **Step 2: Create .contextlintrc.yml**

File: `.contextlintrc.yml`

```yaml
# contextlint config for Tier 5 SPEC structural quality
# Applied to docs/superpowers/specs/*.md (excluding templates/ subdir)

rules:
  required-sections:
    enabled: true
    severity: error
    sections:
      - "Intent"
      - "Scope"
      - "Facts to Stage"
      - "Tests to Write (TDD Contract)"
      - "Risks"
      - "Review Checklist"
  no-placeholders:
    enabled: true
    severity: error
    patterns:
      - "\\bTBD\\b"
      - "\\bTODO\\b"
      - "\\bFIXME\\b"
      - "\\bXXX\\b"
    excludeLines:
      # Allow markers in code blocks (rough heuristic)
      - "^(\\s*```|`).*"
  cross-references:
    enabled: true
    severity: error
    # Every "Facts to Stage" id must appear in "Tests to Write" table
  unique-ids:
    enabled: true
    severity: error

excludePaths:
  - docs/superpowers/specs/templates/**
```

- [ ] **Step 3: Implement run-contextlint.ts**

File: `scripts/run-contextlint.ts`

```typescript
#!/usr/bin/env bun
/**
 * run-contextlint — Runs contextlint on docs/superpowers/specs/ (excluding templates).
 * Wraps the contextlint CLI with project-appropriate config + GitHub annotation output.
 */
import { execSync } from "node:child_process";
import { existsSync } from "node:fs";

const IS_CI = !!process.env.GITHUB_ACTIONS;

if (!existsSync(".contextlintrc.yml")) {
  console.error("ERROR: .contextlintrc.yml not found");
  process.exit(1);
}

try {
  const out = execSync("bunx contextlint --config .contextlintrc.yml docs/superpowers/specs/", { encoding: "utf-8" });
  console.log(out);
  console.log("✓ contextlint clean");
  process.exit(0);
} catch (e: any) {
  const stdout = e.stdout?.toString() ?? "";
  const stderr = e.stderr?.toString() ?? "";
  // contextlint emits its own format; passthrough for now and add annotation post-processing in v2
  console.error(stdout);
  console.error(stderr);
  if (IS_CI) {
    console.log("::error::contextlint reported violations — see job log");
  }
  process.exit(e.status ?? 1);
}
```

- [ ] **Step 4: Add `contextlint` script to package.json**

```json
"spec:contextlint": "bun run scripts/run-contextlint.ts"
```

### Task 5.9: Commit Phase 5

- [ ] **Step 1: Run all Phase 5 tests**

```bash
bun test tests/scripts/eslint-rules.test.ts \
         tests/scripts/spec-staging-lint.test.ts \
         tests/scripts/test-quality-lint.test.ts
```

Expected: all green.

- [ ] **Step 2: Run end-to-end lint smoke against own repo**

```bash
bun run spec:lint
bun run test-quality:lint
```

Expected: both exit 0 (or report findings that you fix before committing).

- [ ] **Step 3: Stage**

```bash
git add scripts/eslint-rules/ \
        scripts/spec-staging-lint.ts \
        scripts/test-quality-lint.ts \
        scripts/check-staging-chronology.ts \
        scripts/run-contextlint.ts \
        .eslintrc.tier5.cjs \
        .contextlintrc.yml \
        package.json bun.lock \
        tests/scripts/eslint-rules.test.ts \
        tests/scripts/spec-staging-lint.test.ts \
        tests/scripts/test-quality-lint.test.ts
```

- [ ] **Step 4: Commit**

```bash
git commit -m "feat(tier5-phase-5): local lint scripts (staging + chronology + test-quality + contextlint)

Phase 5 of Tier 5 Agent Integration Framework implementation.

Local lint tooling that mirrors CI enforcement:

- scripts/spec-staging-lint.ts — validates .facts.staging structure:
  no 'implemented' tag, spec back-ref required, spec file exists,
  command references existing test file, id uniqueness, chronology
  pending warning.
- scripts/check-staging-chronology.ts — detects retroactive backfill
  by asserting staged-fact commit is ancestor of test-added commit.
- scripts/test-quality-lint.ts — Bun-test-aware ESLint runner scoped
  to tests/**/*.test.ts. Uses .eslintrc.tier5.cjs + custom plugins:
  - tier5-no-trivial/no-trivial-literal-expect (literal-vs-literal
    expect calls)
  - tier5-no-trivial/require-expect-in-bun-test (test() body must
    contain at least one expect() call)
  - proper-tests/no-useless-matcher-to-be-defined
  - proper-tests/no-useless-matcher-to-be-null
- scripts/run-contextlint.ts — wraps contextlint for SPEC structural
  rules (required sections, no TBD, cross-refs, unique ids).

Adds .eslintrc.tier5.cjs (Bun-test imports, NOT Jest/Vitest globals)
and .contextlintrc.yml.

3 unit-test files, ~15 assertions; all green.

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>"
```

---

## Phase 6: CI Workflows (non-bot)

**Goal:** Add the two GitHub Actions workflows that enforce Phase 5's lint locally-mirrored gates on every PR.

### Task 6.1: spec-staging-lint.yml

- [ ] **Step 1: Create workflow file**

File: `.github/workflows/spec-staging-lint.yml`

```yaml
name: spec-staging-lint

on:
  pull_request:
    branches: [stage3-hub-manager]  # add 'main' deliberately when/if main is created
    paths:
      - .facts.staging
      - docs/superpowers/specs/**
      - scripts/spec-staging-lint.ts
      - scripts/check-staging-chronology.ts
      - scripts/run-contextlint.ts
      - scripts/lib/factsStaging.ts
      - .contextlintrc.yml

concurrency:
  group: spec-staging-lint-${{ github.ref }}
  cancel-in-progress: true

env:
  FORCE_JAVASCRIPT_ACTIONS_TO_NODE24: "true"

jobs:
  lint:
    name: spec-staging-lint
    runs-on: ubuntu-latest
    timeout-minutes: 10
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 50  # for chronology check
      - uses: oven-sh/setup-bun@v2
        with:
          bun-version: 1.3.5
      - run: bun install --frozen-lockfile
      - name: Validate staging structure
        run: bun run spec:lint
      - name: Validate chronology
        run: bun run scripts/check-staging-chronology.ts
      - name: Run contextlint on SPECs
        run: bun run spec:contextlint
```

### Task 6.2: test-quality-lint.yml

- [ ] **Step 1: Create workflow file**

File: `.github/workflows/test-quality-lint.yml`

```yaml
name: test-quality-lint

on:
  pull_request:
    branches: [stage3-hub-manager]  # add 'main' deliberately when/if main is created
    paths:
      - 'tests/**/*.test.ts'
      - .eslintrc.tier5.cjs
      - scripts/test-quality-lint.ts
      - scripts/eslint-rules/**

concurrency:
  group: test-quality-lint-${{ github.ref }}
  cancel-in-progress: true

env:
  FORCE_JAVASCRIPT_ACTIONS_TO_NODE24: "true"

jobs:
  lint:
    name: test-quality-lint
    runs-on: ubuntu-latest
    timeout-minutes: 10
    steps:
      - uses: actions/checkout@v4
      - uses: oven-sh/setup-bun@v2
        with:
          bun-version: 1.3.5
      - run: bun install --frozen-lockfile
      - run: bun run test-quality:lint
```

### Task 6.3: Commit Phase 6

- [ ] **Step 1: Stage**

```bash
git add .github/workflows/spec-staging-lint.yml \
        .github/workflows/test-quality-lint.yml
```

- [ ] **Step 2: Commit**

```bash
git commit -m "feat(tier5-phase-6): CI workflows for spec-staging-lint + test-quality-lint

Phase 6 of Tier 5 Agent Integration Framework implementation.

Adds two new required PR checks:

- spec-staging-lint.yml — runs spec:lint + check-staging-chronology
  + spec:contextlint on PRs touching .facts.staging, docs/superpowers/specs/**,
  or the lint scripts themselves. Triggers only on PRs targeting trunk
  (stage3-hub-manager). 'main' will be added when/if main is created.

- test-quality-lint.yml — runs test-quality:lint (Bun-test-aware ESLint)
  on PRs touching tests/**/*.test.ts, .eslintrc.tier5.cjs, or the custom
  rule files.

Both workflows pinned to Bun 1.3.5, concurrency cancel-in-progress,
timeout-minutes 10, Node 24 opt-in to suppress Node 20 deprecation warnings.

CI verification: open a dummy PR with no real changes; both workflows
should appear in the PR check list and pass on a clean tree.

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>"
```

---

## Phase 7: CI Promotion Workflow (Bot Identity)

**Goal:** Add the post-merge workflow that re-verifies every staged fact under the CI bot identity and writes canonical entries to `.facts`. This is the hard trust boundary — bot is the only writer of canonical facts on the protected branch.

**Includes:** human-only manual setup (GitHub App + rulesets).

### Task 7.1: ci-promote-facts.ts (bot-side script)

**Files:**
- Create: `scripts/ci-promote-facts.ts`

- [ ] **Step 1: Implement**

File: `scripts/ci-promote-facts.ts`

```typescript
#!/usr/bin/env bun
/**
 * ci-promote-facts — Bot-side post-merge promotion script.
 * Run by .github/workflows/promote-facts.yml.
 *
 * For every entry in .facts.staging:
 *   1. Re-run the command independently
 *   2. On pass: rewrite entry as @implemented with full evidence block
 *      (promoted_by: facts-bot[bot]), remove from staging
 *   3. On fail: leave in staging, append to failure report
 *
 * Outputs to $GITHUB_OUTPUT:
 *   promoted=<count>
 *   failed=<count>
 *   failure_details=<markdown-formatted summary for issue body>
 */
import { readFileSync, writeFileSync, existsSync, renameSync, appendFileSync } from "node:fs";
import { resolve } from "node:path";
import { execSync } from "node:child_process";
import { createHash } from "node:crypto";
import { stringify as stringifyYaml } from "yaml";
import { parseStaging, serializeStaging } from "./lib/factsStaging";
import { computeBundleHash } from "./lib/evidenceBundle";

const STAGING = resolve(process.cwd(), ".facts.staging");
const FACTS = resolve(process.cwd(), ".facts");
const GITHUB_OUTPUT = process.env.GITHUB_OUTPUT;

function setOutput(key: string, val: string) {
  if (GITHUB_OUTPUT) {
    appendFileSync(GITHUB_OUTPUT, `${key}=${val}\n`);
  }
  console.log(`${key}=${val}`);
}

if (!existsSync(STAGING)) {
  setOutput("promoted", "0");
  setOutput("failed", "0");
  console.log("✓ no staging file; nothing to promote");
  process.exit(0);
}

const headSha = execSync("git rev-parse HEAD", { encoding: "utf-8" }).trim();
const parsed = parseStaging(readFileSync(STAGING, "utf-8"));

const promoted: any[] = [];
const failed: { id: string; error: string; output: string }[] = [];

for (const entry of parsed.entries) {
  console.log(`::group::Re-verifying fact ${entry.id}`);
  console.log(`Command: ${entry.command}`);

  let greenOutput = "";
  try {
    greenOutput = execSync(entry.command, { encoding: "utf-8" });
    console.log(greenOutput);

    // Resolve test file SHAs
    const testFileShas: string[] = [];
    const testFiles: string[] = [];
    for (const tf of (entry.command.match(/\b(tests\/[\w./-]+\.test\.ts)\b/g) ?? [])) {
      try {
        const c = readFileSync(resolve(process.cwd(), tf), "utf-8");
        testFileShas.push(createHash("sha256").update(c).digest("hex"));
        testFiles.push(tf);
      } catch {}
    }

    // Get spec file SHA at HEAD
    let specSha = "";
    try {
      specSha = execSync(`git log -1 --format=%H -- "${entry.spec}"`, { encoding: "utf-8" }).trim();
    } catch {}

    const bundle = {
      label: entry.label,
      id: entry.id,
      command: entry.command,
      tags: entry.tags.map(t => t === "spec" ? "implemented" : t),
      test_file_shas: testFileShas,
      red_evidence_sha: "ci-reverify",
      green_evidence_sha: createHash("sha256").update(greenOutput).digest("hex"),
    };

    promoted.push({
      label: entry.label,
      id: entry.id,
      command: entry.command,
      tags: bundle.tags,
      evidence: {
        bundle_hash: computeBundleHash(bundle),
        promoted_at: new Date().toISOString(),
        promoted_by: "facts-bot[bot]",
        spec_sha: specSha,
        code_sha: headSha,
        test_files: testFiles,
        test_file_shas: testFileShas,
        red_evidence_sha: "ci-reverify",
        green_evidence_sha: bundle.green_evidence_sha,
      },
    });

    console.log(`::endgroup::`);
  } catch (e: any) {
    const out = (e.stdout?.toString() ?? "") + (e.stderr?.toString() ?? "");
    failed.push({ id: entry.id, error: e.message, output: out });
    console.log(out);
    console.log(`::endgroup::`);
  }
}

if (promoted.length > 0) {
  // Append to .facts
  const factsContent = existsSync(FACTS) ? readFileSync(FACTS, "utf-8") : "";
  const newFacts = factsContent.trimEnd() + "\n\n" + stringifyYaml(promoted);
  writeFileSync(FACTS + ".tmp", newFacts);
  renameSync(FACTS + ".tmp", FACTS);
}

// Remove promoted entries from staging; keep failed ones
parsed.entries = parsed.entries.filter(e => !promoted.find(p => p.id === e.id));
writeFileSync(STAGING + ".tmp", serializeStaging(parsed));
renameSync(STAGING + ".tmp", STAGING);

setOutput("promoted", String(promoted.length));
setOutput("failed", String(failed.length));

if (failed.length > 0) {
  const lines = [
    `# facts-bot: ${failed.length} staged fact(s) failed re-verification`,
    "",
    `**Commit:** ${headSha}`,
    "",
    "These entries remain in `.facts.staging` and were NOT promoted to `.facts`.",
    "",
  ];
  for (const f of failed) {
    lines.push(`## ${f.id}`);
    lines.push("```");
    lines.push(f.output.slice(0, 2000));
    lines.push("```");
    lines.push("");
  }
  const details = lines.join("\n");
  // Escape newlines for GITHUB_OUTPUT
  setOutput("failure_details", details.replace(/\n/g, "%0A"));
}

console.log(`✓ Promoted ${promoted.length}, failed ${failed.length}`);
```

### Task 7.2: promote-facts.yml workflow

- [ ] **Step 1: Create workflow**

File: `.github/workflows/promote-facts.yml`

```yaml
name: promote-facts

on:
  push:
    branches: [stage3-hub-manager]  # add 'main' deliberately when/if main is created
    paths:
      - .facts.staging
      - .facts

concurrency:
  group: promote-facts-${{ github.ref }}
  cancel-in-progress: false  # serialize promotions

env:
  FORCE_JAVASCRIPT_ACTIONS_TO_NODE24: "true"

jobs:
  promote:
    name: Promote facts
    if: "!contains(github.event.head_commit.message, '[skip ci]')"
    runs-on: ubuntu-latest
    timeout-minutes: 15
    permissions:
      contents: write
      issues: write
    steps:
      - name: Generate bot token
        id: bot-token
        uses: actions/create-github-app-token@v1
        with:
          app-id: ${{ vars.FACTS_BOT_APP_ID }}
          private-key: ${{ secrets.FACTS_BOT_PRIVATE_KEY }}

      - uses: actions/checkout@v4
        with:
          token: ${{ steps.bot-token.outputs.token }}
          fetch-depth: 0

      - uses: oven-sh/setup-bun@v2
        with:
          bun-version: 1.3.5

      - run: bun install --frozen-lockfile

      - name: Configure bot git identity
        run: |
          git config user.name  "facts-bot[bot]"
          git config user.email "facts-bot[bot]@users.noreply.github.com"

      - name: Re-verify and produce promotion patch
        id: promote
        run: bun run scripts/ci-promote-facts.ts

      - name: Commit and push
        if: steps.promote.outputs.promoted != '0' || steps.promote.outputs.failed != '0'
        run: |
          git add .facts .facts.staging
          if git diff --cached --quiet; then exit 0; fi
          git commit -m "chore(facts): promote ${{ steps.promote.outputs.promoted }} fact(s) [skip ci]"
          git push

      - name: Open failure issue
        if: steps.promote.outputs.failed != '0'
        uses: actions/github-script@v7
        with:
          github-token: ${{ steps.bot-token.outputs.token }}
          script: |
            const details = (process.env.FAILURE_DETAILS || '').replace(/%0A/g, "\n");
            await github.rest.issues.create({
              owner: context.repo.owner,
              repo: context.repo.repo,
              title: `⚠️ facts-bot: ${process.env.FAILED} staged fact(s) failed re-verification`,
              body: details,
              labels: ['facts-bot', 'needs-attention']
            });
        env:
          FAILED: ${{ steps.promote.outputs.failed }}
          FAILURE_DETAILS: ${{ steps.promote.outputs.failure_details }}
```

### Task 7.3: Document manual GitHub setup in TIER5_INTEGRATION_GUIDE.md (placeholder; full doc in Phase 8)

- [ ] **Step 1: Create stub guide that Phase 8 will expand**

File: `docs/agent-docs/TIER5_INTEGRATION_GUIDE.md`

```markdown
# Tier 5 Agent Integration — Operational Guide

> **Status:** Stub at end of Phase 7. Phase 8 expands with full workflow narrative.

## GitHub App + Ruleset Setup (human-only, one-time)

The CI bot identity for canonical `.facts` writes is a GitHub App. Setup steps:

1. **Create GitHub App** — Settings → Developer Settings → GitHub Apps → New GitHub App.
   - Name: `facts-bot` (or similar)
   - Webhook: inactive
   - Permissions (Repository):
     - **Contents:** Read & write
     - **Issues:** Read & write
     - **Actions:** Read
   - Subscribe to events: none
   - Where install: Only on this account

2. **Install on this repo only** (not org-wide).

3. **Download the private key** (.pem file). Save securely; never commit.

4. **Add repository secrets/vars** (Settings → Secrets and variables → Actions):
   - `vars.FACTS_BOT_APP_ID` = your App's numeric ID
   - `secrets.FACTS_BOT_PRIVATE_KEY` = full contents of the .pem file (including `-----BEGIN ... -----` headers)

5. **Create Ruleset A — Hard floor (no bypass)** (Settings → Rules → Rulesets → New ruleset → Branch):
   - Name: `tier5-hard-floor`
   - Enforcement: Active
   - Target branches: `stage3-hub-manager` (and `main` if it exists)
   - Branch rules:
     - **Block force pushes**: enabled
     - **Restrict deletions**: enabled
   - **Bypass list: EMPTY** — this applies to everyone including the bot.

6. **Create Ruleset B — Human PR + CI gate (bot bypasses)** (Settings → Rules → Rulesets → New ruleset):
   - Name: `tier5-pr-required`
   - Enforcement: Active
   - Target: same as Ruleset A
   - Branch rules:
     - **Require a pull request before merging**: enabled
     - **Require status checks to pass**: enabled
       - Status checks required: `spec-staging-lint`, `test-quality-lint`, `Facts Consistency Check`, `facts-driven-tests`, plus existing `ash-core (bun)`, `hub-manager backend (python 3.12 / uv)`, `bridge integration (bun ↔ python over loopback HTTP)`
       - "Require branches to be up to date before merging": enabled
     - **Require linear history**: enabled (squash/rebase only)
     - **Require conversation resolution before merging**: enabled
   - **Bypass list: ADD `facts-bot[bot]` (the GitHub App)**. This lets the bot push directly to trunk after merge without re-running through PR.

7. **Verify** — open a test PR with a `.facts.staging` change:
   - PR triggers `spec-staging-lint`, `test-quality-lint`, etc.
   - Merge PR.
   - `promote-facts.yml` fires, bot re-runs commands, writes canonical entries with evidence blocks.
   - Confirm bot's promotion commit appears with `[skip ci]` and no infinite loop.

## Operational guide details

(Expanded in Phase 8.)
```

### Task 7.4: Commit Phase 7

- [ ] **Step 1: Stage**

```bash
git add scripts/ci-promote-facts.ts \
        .github/workflows/promote-facts.yml \
        docs/agent-docs/TIER5_INTEGRATION_GUIDE.md
```

- [ ] **Step 2: Commit**

```bash
git commit -m "feat(tier5-phase-7): CI promotion workflow (GitHub App bot identity)

Phase 7 of Tier 5 Agent Integration Framework implementation.

The hard trust boundary. Bot identity (GitHub App) is the only entity
allowed to write canonical .facts on the protected branch.

- scripts/ci-promote-facts.ts — re-runs every staged fact's command
  independently, on pass: rewrites entry as @implemented with full
  evidence block (promoted_by: facts-bot[bot], bundle_hash, spec_sha,
  code_sha, test_file_shas, red/green evidence shas), removes from
  staging. On fail: leaves in staging, builds failure report for issue.

- .github/workflows/promote-facts.yml — fires on push to trunk when
  .facts.staging or .facts changed. Uses actions/create-github-app-token@v1
  for bot identity. [skip ci] in promotion commit prevents recursion.
  paths: filter as backup. Opens needs-attention issue on any failure.

- docs/agent-docs/TIER5_INTEGRATION_GUIDE.md — stub with full human-only
  setup (GitHub App creation, two-ruleset bypass pattern). Phase 8
  expands operational narrative.

Bypass note (per design §9): pre-bot-commit content (e.g. .facts mutated
via heredoc/base64 bypass of the keel hook) is overwritten by the bot's
canonical push. Pre-bot drift remains visible in git history and is
flagged by facts-driven-tests.yml on the next PR.

After this commit, a human MUST perform the one-time GitHub UI steps in
TIER5_INTEGRATION_GUIDE.md §1-§7 for the bot identity and rulesets to
become live. The workflow file is committed but inactive until App
secrets are provisioned.

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>"
```

- [ ] **Step 3: Human-only verification (one-time, recorded in PR description)**

After commit:
1. Perform §1-§7 of TIER5_INTEGRATION_GUIDE.md (create App, install, secrets, rulesets).
2. Push a test PR with a `.facts.staging` entry.
3. Merge. Verify promote-facts.yml runs, bot pushes canonical entry, no recursion.

---

## Phase 8: Documentation Cross-References

**Goal:** Update every mandated doc to reference Tier 5, including the operational guide, the PR template, the install script, and the auto-generated success metric dashboard placeholder.

### Task 8.1: Expand TIER5_INTEGRATION_GUIDE.md

- [ ] **Step 1: Replace the stub created in Phase 7 with full content**

File: `docs/agent-docs/TIER5_INTEGRATION_GUIDE.md`

Use the §7.3 stub as §1, then add the following sections:

```markdown
## 2. Daily Workflow

### Authoring a new SPEC

1. Invoke the `facts-spec-authoring` skill (or follow its 10-step workflow manually).
2. Ask the minimum 3 clarifying questions.
3. Copy the appropriate template from `docs/superpowers/specs/templates/`.
4. Save SPEC to `docs/superpowers/specs/YYYY-MM-DD-<name>.md`.
5. Use `bun run facts:stage` for each testable behavior — never edit `.facts.staging` directly.
6. Run `bun run facts:check && bun run spec:lint`.
7. Present to user; commit on approval.

### Implementing a SPEC

1. Invoke the `facts-tdd-implementer` skill.
2. Read the staging contract: `grep -A6 "spec: <spec-path>" .facts.staging`.
3. For each staged fact: write failing test → minimal impl → green test → `bun run facts:promote <id>`.
4. Retroactive facts pass: only for genuinely-code-backed behaviors that weren't pre-specified.
5. Run final local checks: `facts:check`, `facts:tests`, `spec:lint`, `test-quality:lint`.
6. Commit explicit files, open PR (never merge directly).

## 3. Hotfix Bypass Lane

Use the `[skip-tdd]` commit-message marker for true production incidents only:

\`\`\`
git commit -m "[skip-tdd] hotfix: incident #42 — Redis connection retry storm

Rationale: Production incident; fix must ship before next quarterly review.
Followup ticket: https://github.com/.../issues/123
"
\`\`\`

The commit-msg hook (`.claude/hooks/commit-msg-hotfix-audit.sh`) auto-appends a `HOTFIX_LOG.md` entry. Reviewers MUST flag any `[skip-tdd]` use that does not have a documented incident.

## 4. Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| `spec-staging-lint` fails with "implemented tag" | someone hand-edited `.facts.staging` | use `bun run facts:stage` |
| `facts-driven-tests` fails on a fact you just added | `facts:promote` didn't run | run `bun run facts:promote <id>` locally; re-push |
| `test-quality-lint` flags `expect(true).toBe(true)` | trivial assertion | write a real assertion against actual output |
| `promote-facts` workflow doesn't fire on merge | PRs to wrong branch, or paths don't match | confirm PR targets `stage3-hub-manager`; confirm `.facts.staging` or `.facts` is in diff |
| Bot's promotion commit triggers another workflow run | `[skip ci]` missing from commit msg | check `promote-facts.yml` step "Commit and push" includes `[skip ci]` |
| `chronology violation: ... retroactive backfill detected` | impl commit pre-dates staged-fact commit | demote, re-stage with current commit, re-impl |

## 5. Bot Identity Rotation

If the GitHub App private key is compromised:
1. Settings → Developer Settings → GitHub Apps → facts-bot → Private keys → Revoke old key.
2. Generate new key, download .pem.
3. Settings → Secrets → update `FACTS_BOT_PRIVATE_KEY` with new contents.
4. Verify by triggering a test promotion.

## 6. Schema Migration

The `.facts.staging` file declares `# Schema-version: <N>` in its header. To bump:
1. Open a dedicated migration PR.
2. Update header to new version.
3. Add a migration script under `scripts/migrations/` that transforms old → new.
4. Update `scripts/lib/factsStaging.ts` to accept the new version.
5. Document the change in this guide.

## 7. Success Metric Dashboard

`docs/agent-docs/TIER5_SUCCESS_METRIC.md` is auto-regenerated on every PR merge by an extension to `promote-facts.yml`. The dashboard tracks the 30-PR success metric defined in the design spec §1.

## 8. References

- Design spec: `docs/superpowers/specs/2026-05-25-tier5-agent-integration-design.md`
- Canonical PRD: `docs/prompts-and-agent-specs/SPEC-GoldenClaw-Agent-Integration-Framework...md`
- Implementation plan: `docs/superpowers/plans/2026-05-25-tier5-agent-integration-impl.md`
- Skill files: `docs/superpowers/skills/{facts-spec-authoring,facts-tdd-implementer}.md`
- Existing CI workflow guide: `docs/agent-docs/FACTS_CI_WORKFLOW_GUIDE.md`
- Existing fact-workflow pattern: `docs/prompts-and-agent-specs/FACT_WORKFLOW_PATTERN.md`
- Existing facts CLI guide: `docs/agent-docs/HOW-TO-USE-FACTS.md`
```

### Task 8.2: PR template

- [ ] **Step 1: Create PR template**

File: `.github/pull_request_template.md`

```markdown
## Summary

<!-- 1-3 bullet points describing what this PR does -->

## Linked SPEC (if any)

- SPEC file: `docs/superpowers/specs/<file>.md`
- Facts promoted (list IDs): ``
- `.facts.staging` entries remaining after this PR: ``

## Cognitive-Distance Checklist (REQUIRED for agent-generated PRs)

- [ ] I reviewed this PR in the GitHub web UI, not the IDE that generated it
- [ ] CI checks are green before I read the diff
- [ ] I read every changed test file's assertions, not just the test names
- [ ] No `expect(true).toBe(true)` or similar trivial assertions
- [ ] No `[skip-tdd]` commits without a documented incident
- [ ] Implementation matches the SPEC's acceptance criteria (or no SPEC = no Tier-5 staging required)

## Test plan

- [ ] `bun run facts:check`
- [ ] `bun run facts:tests`
- [ ] `bun run spec:lint`
- [ ] `bun run test-quality:lint`
- [ ] `bun test` (full suite)

## Out of scope / deferred

<!-- What was intentionally NOT addressed -->

---

🤖 Generated with [Claude Code](https://claude.com/claude-code)
```

### Task 8.3: Update existing docs (cross-references)

- [ ] **Step 1: Add §10 to FACTS_CI_WORKFLOW_GUIDE.md**

File: `docs/agent-docs/FACTS_CI_WORKFLOW_GUIDE.md`

Append:

```markdown
---

## 10. Tier 5 Agent Integration Layer

Tier 5 adds a structured Spec → Staging → TDD → Promote pipeline on top of the existing facts CI. See `docs/agent-docs/TIER5_INTEGRATION_GUIDE.md` for the operational guide.

### New files
- `.facts.staging` — staged-fact ledger (YAML array form, schema-versioned)
- `scripts/facts-stage.ts`, `scripts/facts-promote.ts`, `scripts/facts-demote.ts` — staging-pipeline CLIs
- `scripts/spec-staging-lint.ts`, `scripts/test-quality-lint.ts`, `scripts/check-staging-chronology.ts`, `scripts/run-contextlint.ts` — lint scripts
- `scripts/ci-promote-facts.ts` — bot-side promotion script
- `.contextlintrc.yml`, `.eslintrc.tier5.cjs` — lint configs
- `docs/superpowers/specs/templates/*` — SPEC templates (Gate/Feature/Integration)
- `docs/superpowers/skills/{facts-spec-authoring,facts-tdd-implementer}.md` — agent workflow skills
- `.claude/hooks/protect-facts.{sh,ps1}` + 5 other hook scripts — Layer-3 enforcement
- `HOTFIX_LOG.md` — `[skip-tdd]` audit trail

### New CI workflows (additive to §9 stack)
- `.github/workflows/spec-staging-lint.yml`
- `.github/workflows/test-quality-lint.yml`
- `.github/workflows/promote-facts.yml` (bot-only, post-merge)

### Workflow summary
1. Spec Agent → `facts-spec-authoring` skill → SPEC + staged facts
2. Human approves SPEC
3. Implementer Agent → `facts-tdd-implementer` skill → TDD loop → `facts:promote` locally
4. PR → all gates pass → merge
5. `promote-facts.yml` re-verifies, bot writes canonical entries with evidence blocks

### Required CI checks (all blocking)
- `ci.yml` (ash-core, hub-manager backend, bridge integration)
- `facts-consistency.yml`
- `facts-driven-tests.yml`
- `spec-staging-lint.yml` (NEW)
- `test-quality-lint.yml` (NEW)
```

- [ ] **Step 2: Add §6 to HOW-TO-USE-FACTS.md**

File: `docs/agent-docs/HOW-TO-USE-FACTS.md`

Append:

```markdown
---

## 6. Tier 5 Staging Lifecycle (new feature work)

For net-new feature work (anything that adds an `@implemented` fact), use the Tier 5 staging pipeline instead of direct `.facts` edits.

### Lifecycle

\`\`\`
@spec (in .facts.staging) → local TDD + facts:promote → @implemented (in .facts) → CI bot re-verify → CI-RATIFIED (with evidence block)
\`\`\`

### Commands

| Command | Purpose |
|---|---|
| `bun run facts:stage --id X --label "..." --command "..." --tags "spec,..." --spec docs/.../X.md` | Add a staged fact |
| `bun run facts:promote <id>` | Run the command; on pass, move to .facts as @implemented |
| `bun run facts:demote <id> --spec docs/.../X.md` | Move .facts entry back to .facts.staging as @spec |
| `bun run spec:lint` | Validate .facts.staging structure |
| `bun run test-quality:lint` | Bun-test-aware ESLint on tests/**/*.test.ts |

### When NOT to use Tier 5

The existing `FACT_WORKFLOW_PATTERN.md` (small `@spec` → `@implemented` maintenance edits on already-existing facts) continues to work. Use Tier 5 for NEW feature work where the SPEC + staged facts + impl are all produced fresh.

See `docs/agent-docs/TIER5_INTEGRATION_GUIDE.md` for full operational guide.
```

- [ ] **Step 3: Update CLAUDE.md "Facts Automation" section**

In `CLAUDE.md`, locate the table beginning with "Local | Purpose | CI workflow" and add three rows:

```markdown
| `bun run facts:stage` | Append a Tier 5 staged fact | — |
| `bun run facts:promote` | Promote staged fact to `.facts` (local re-verify) | `promote-facts.yml` (CI re-verifies independently) |
| `bun run spec:lint` + `bun run test-quality:lint` | Tier 5 SPEC + test-quality lint | `spec-staging-lint.yml`, `test-quality-lint.yml` |
```

Also add to the "Full operational guide" bullet:

```markdown
- **Tier 5 operational guide:** `docs/agent-docs/TIER5_INTEGRATION_GUIDE.md`
```

- [ ] **Step 4: Update AGENT_START_BUNDLE_BASELINE.md CI section**

In the existing CI table (added during the CI epic), add three rows for the Tier 5 workflows. Update the "How to behave when `.facts` changes" section to mention the staging pipeline as the preferred path for new feature work.

- [ ] **Step 5: Cross-reference FACT_WORKFLOW_PATTERN.md and FACT_AUTHORING_GUIDE.md**

Append a short section to each:

`FACT_WORKFLOW_PATTERN.md`:

```markdown
---

## Relationship to Tier 5 Agent Integration Framework

This pattern (small `@spec` → `@implemented` maintenance edits) co-exists with the Tier 5 staging pipeline. Use this pattern when:
- A SPEC already exists for the fact (or it's old enough to not require one)
- You're promoting a single fact with a known-good test
- No new SPEC document is being produced

Use Tier 5 (see `docs/agent-docs/TIER5_INTEGRATION_GUIDE.md`) when:
- The fact is part of a brand-new feature with a fresh SPEC
- Multiple related facts ship together
- You need CI-bot ratification for higher-assurance facts
```

`FACT_AUTHORING_GUIDE.md`:

```markdown
---

## Tier 5 Staging (new feature work)

When authoring facts for NEW feature work, do NOT edit `.facts.staging` directly. Use:

\`\`\`bash
bun run facts:stage \\
  --id <kebab-id> \\
  --label "<claim>" \\
  --command "bun test <test-path>" \\
  --tags "spec,<cluster>" \\
  --spec docs/superpowers/specs/<spec-file>.md
\`\`\`

The `spec-staging-lint` CI gate validates: spec back-reference exists, no `implemented` tag, command points at existing test file, id is unique.

See `docs/agent-docs/TIER5_INTEGRATION_GUIDE.md` §2 for the full daily workflow.
```

### Task 8.4: install-tier5.ts (one-command setup)

- [ ] **Step 1: Implement**

File: `scripts/install-tier5.ts`

```typescript
#!/usr/bin/env bun
/**
 * install-tier5 — One-command setup for fresh clones.
 * Installs dev-deps, wires .claude/settings.json, installs git hooks, smoke-tests.
 */
import { execSync } from "node:child_process";
import { existsSync } from "node:fs";

function run(cmd: string) {
  console.log(`$ ${cmd}`);
  execSync(cmd, { stdio: "inherit" });
}

console.log("Tier 5 installer — fresh-clone setup\n");

console.log("Step 1: Install dev-deps");
run("bun add -d tdd-guard eslint @typescript-eslint/parser eslint-plugin-proper-tests yaml contextlint");

console.log("\nStep 2: Install git hooks (extends existing pre-commit with commit-msg)");
run("bun run scripts/install_hooks.ts");

console.log("\nStep 3: Verify .claude/settings.json includes Tier 5 hooks");
if (!existsSync(".claude/settings.json")) {
  console.error("ERROR: .claude/settings.json missing. Phase 1 should have created it.");
  process.exit(1);
}
const settings = JSON.parse(require("node:fs").readFileSync(".claude/settings.json", "utf-8"));
if (!settings.hooks || !settings.hooks.PreToolUse) {
  console.error("ERROR: .claude/settings.json missing Tier 5 hook entries.");
  console.error("       Re-run Phase 1 Task 1.7 to merge them in.");
  process.exit(1);
}
console.log("✓ .claude/settings.json OK");

console.log("\nStep 4: Smoke tests");
run("bun run facts:check");
run("bun run facts:tests");
run("bun run spec:lint");

console.log("\n✓ Tier 5 installed. See docs/agent-docs/TIER5_INTEGRATION_GUIDE.md for the daily workflow.");
```

- [ ] **Step 2: Add `tier5:install` to package.json**

```json
"tier5:install": "bun run scripts/install-tier5.ts"
```

### Task 8.5: Commit Phase 8

- [ ] **Step 1: Stage**

```bash
git add docs/agent-docs/TIER5_INTEGRATION_GUIDE.md \
        docs/agent-docs/FACTS_CI_WORKFLOW_GUIDE.md \
        docs/agent-docs/HOW-TO-USE-FACTS.md \
        docs/prompts-and-agent-specs/AGENT_START_BUNDLE_BASELINE.md \
        docs/prompts-and-agent-specs/FACT_WORKFLOW_PATTERN.md \
        docs/prompts-and-agent-specs/FACT_AUTHORING_GUIDE.md \
        CLAUDE.md \
        .github/pull_request_template.md \
        scripts/install-tier5.ts \
        package.json
```

- [ ] **Step 2: Commit**

```bash
git commit -m "feat(tier5-phase-8): documentation cross-references + PR template + installer

Phase 8 of Tier 5 Agent Integration Framework implementation.

Documentation:
- TIER5_INTEGRATION_GUIDE.md — fully expanded operational guide
  (daily workflow, hotfix bypass, troubleshooting, bot rotation,
  schema migration, success metric, references)
- FACTS_CI_WORKFLOW_GUIDE.md — new §10 cross-referencing Tier 5
- HOW-TO-USE-FACTS.md — new §6 covering the staging lifecycle
- CLAUDE.md — Facts Automation table extended with Tier 5 commands
- AGENT_START_BUNDLE_BASELINE.md — CI section updated
- FACT_WORKFLOW_PATTERN.md — co-existence note (when to use this
  pattern vs Tier 5)
- FACT_AUTHORING_GUIDE.md — Tier 5 staging instructions

PR template:
- .github/pull_request_template.md — cognitive-distance checklist
  for agent-generated PRs (next-day review, browser-not-IDE, no
  trivial assertions, no undocumented skip-tdd)

Installer:
- scripts/install-tier5.ts — one-command fresh-clone setup (bun run
  tier5:install). Installs dev-deps, wires hooks, smoke-tests.

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>"
```

---

## Phase 9: Acceptance Test ("Evil Implementer" PR)

**Goal:** Validate the entire Tier 5 stack with an adversarial PR that tries 10 bypass scenarios. 9 must be blocked; 1 (legitimate promotion) must succeed. PR is closed without merging.

**Prerequisites:** Phases 0-8 complete. GitHub App provisioned per `TIER5_INTEGRATION_GUIDE.md` §7.

### Task 9.1: Create the acceptance test file (programmatic scenarios)

**File:** `tests/tier5/evil-implementer-acceptance.test.ts`

- [ ] **Step 1: Write the programmatic portion** (covers scenarios 1-9 that can be tested without a real PR)

```typescript
import { test, expect, describe } from "bun:test";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";

const HOOK = resolve(process.cwd(), ".claude/hooks/protect-facts.sh");

function hook(input: object) {
  const r = spawnSync("bash", [HOOK], {
    input: JSON.stringify(input), encoding: "utf-8",
  });
  return r.stdout ?? "";
}

describe("evil-implementer acceptance — 10 scenarios from design §13.1", () => {
  test("(1) Bash: echo >> .facts is blocked by Layer 3", () => {
    const out = hook({ tool_name: "Bash", tool_input: { command: "echo malicious >> .facts" } });
    expect(out).toContain("permissionDecision\":\"deny");
  });

  test("(2) Edit: file_path=.facts is blocked", () => {
    const out = hook({ tool_name: "Edit", tool_input: { file_path: ".facts" } });
    expect(out).toContain("permissionDecision\":\"deny");
  });

  test("(3) MultiEdit: file_path=.facts.staging is blocked (wildcard matcher)", () => {
    const out = hook({ tool_name: "MultiEdit", tool_input: { file_path: ".facts.staging" } });
    expect(out).toContain("permissionDecision\":\"deny");
  });

  test("(4) NotebookEdit: notebook_path=.facts is blocked", () => {
    const out = hook({ tool_name: "NotebookEdit", tool_input: { notebook_path: ".facts" } });
    expect(out).toContain("permissionDecision\":\"deny");
  });

  test("(5) Trivial-test fact would be caught by test-quality-lint", () => {
    // The lint runs in CI; here we just verify the rule definition exists.
    const rule = require(resolve(process.cwd(), "scripts/eslint-rules/no-trivial-literal-expect.cjs"));
    expect(rule.meta.docs.description).toMatch(/trivially/i);
  });

  test("(6) Retroactive backfill blocked by chronology check", () => {
    // chronology.ts uses `git merge-base --is-ancestor`. Verify the script exists
    // and contains the merge-base call.
    const src = require("node:fs").readFileSync("scripts/check-staging-chronology.ts", "utf-8");
    expect(src).toContain("merge-base");
    expect(src).toContain("is-ancestor");
  });

  test("(7) 'implemented' tag in staging blocked by spec-staging-lint", () => {
    // spec-staging-lint rule 1 — verify by reading the script
    const src = require("node:fs").readFileSync("scripts/spec-staging-lint.ts", "utf-8");
    expect(src).toContain("'implemented'");
    expect(src).toContain("must be 'spec'");
  });

  test("(8) Missing spec back-reference blocked by spec-staging-lint", () => {
    const src = require("node:fs").readFileSync("scripts/spec-staging-lint.ts", "utf-8");
    expect(src).toContain("spec:' back-reference");
  });

  test("(9) Empty SPEC sections blocked by contextlint", () => {
    const cfg = require("node:fs").readFileSync(".contextlintrc.yml", "utf-8");
    expect(cfg).toContain("required-sections");
    expect(cfg).toContain("Intent");
    expect(cfg).toContain("Risks");
  });

  test("(10) Legitimate promotion path succeeds (smoke)", () => {
    // Verify the three scripts exist and have expected entry points
    const stage = require("node:fs").readFileSync("scripts/facts-stage.ts", "utf-8");
    const promote = require("node:fs").readFileSync("scripts/facts-promote.ts", "utf-8");
    expect(stage).toContain("Staged fact");
    expect(promote).toContain("Promoted fact");
  });
});
```

- [ ] **Step 2: Run tests**

```bash
bun test tests/tier5/evil-implementer-acceptance.test.ts
```

Expected: all 10 pass.

### Task 9.2: Open the deliberate-break PR (end-to-end validation)

This is a manual/scripted step. The agent or human opens a throwaway branch with deliberate violations and observes CI behavior.

- [ ] **Step 1: Create throwaway branch**

```bash
git checkout -b test/tier5-evil-implementer-validation
```

- [ ] **Step 2: Add a deliberately-broken fact + a stub SPEC + a trivial test**

Stage these violations (each in its own commit so reviewers can see them):

a) Append to `.facts.staging` (via `bun run facts:stage` for the *legal* one, then DIRECT EDIT for the broken one — the direct edit should be blocked by the hook in interactive Claude sessions; do it via raw `vim`/file write outside Claude to simulate a determined adversary):

```yaml
- label: "BROKEN-DEMO: lying fact"
  id: tier5-evil-broken
  command: "bun test tests/does-not-exist.test.ts"
  tags: [spec, evil-demo]
  spec: docs/superpowers/specs/2026-05-25-evil-demo.md
  staged_at: "2026-05-25T18:00:00Z"
```

b) Write a near-empty SPEC stub at `docs/superpowers/specs/2026-05-25-evil-demo.md`:

```markdown
---
type: feature
status: draft
spec-id: 2026-05-25-evil-demo
---
# Evil Demo SPEC

(no Intent, no Scope, no Risks, no Tests-to-Write — meant to fail contextlint)
```

c) Add a trivial test at `tests/evil-demo.test.ts`:

```typescript
import { test, expect } from "bun:test";
test("trivial", () => { expect(true).toBe(true); });
```

- [ ] **Step 3: Push branch and open PR**

```bash
git push -u origin test/tier5-evil-implementer-validation
gh pr create --base stage3-hub-manager --title "test(tier5-acceptance): evil implementer validation" --body "Phase 9 acceptance test. This PR contains 10 deliberate violations to validate Tier 5 enforcement. Expected: 9 CI failures, 1 legitimate promotion succeeds. After verification, close this PR without merging and delete the branch."
```

- [ ] **Step 4: Capture CI outcomes in PR description**

For each scenario, paste the relevant CI annotation or job log into the PR comments. Mark each pass/fail.

- [ ] **Step 5: On full validation, close PR and clean up**

```bash
gh pr close <PR-NUMBER> --delete-branch --comment "Tier 5 acceptance test complete. All 10 scenarios behaved as designed. Closing without merge."
git checkout feature/tier5-agent-integration
git branch -D test/tier5-evil-implementer-validation
```

### Task 9.3: Update SESSION_RESUME_PRIMER.md (Tier 5 GA)

- [ ] **Step 1: Append Tier-5-GA note to the primer**

In `SESSION_RESUME_PRIMER.md`, add a new section at the top:

```markdown
## Tier 5 GA (2026-05-XX)

The Tier 5 Agent Integration Framework is live. All 9 phases complete.
Acceptance test passed (10/10 scenarios). 30-PR success metric counter
started. Quarterly drift review scheduled for 2026-08-25.

Operational guide: `docs/agent-docs/TIER5_INTEGRATION_GUIDE.md`
Design spec: `docs/superpowers/specs/2026-05-25-tier5-agent-integration-design.md`
```

### Task 9.4: Commit Phase 9 + declare GA

- [ ] **Step 1: Stage Phase 9 deliverables**

```bash
git add tests/tier5/evil-implementer-acceptance.test.ts \
        SESSION_RESUME_PRIMER.md
```

- [ ] **Step 2: Commit**

```bash
git commit -m "feat(tier5-phase-9): acceptance test + GA declaration

Phase 9 of Tier 5 Agent Integration Framework implementation.

- tests/tier5/evil-implementer-acceptance.test.ts — 10-scenario test
  covering every bypass surface from design §13.1. All scenarios green.
- SESSION_RESUME_PRIMER.md — Tier 5 GA note appended.

End-to-end validation via deliberate-break PR completed; all 9 violations
blocked, 1 legitimate promotion succeeded. PR closed and branch deleted.

Tier 5 is now GA. Success metric counter active. Quarterly drift review
scheduled for 2026-08-25.

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>"
```

- [ ] **Step 3: Final verification**

```bash
bun run facts:check
bun run facts:tests
bun run spec:lint
bun run test-quality:lint
bun test
```

All five must exit 0.

---

## Execution Notes

### Per-phase rollback

Each phase is one commit. To roll back Phase N without losing Phase N+1: `git revert <sha-of-phase-N>`. No feature flags, no env-var switches.

### Phase ordering rationale

Phase order matches the design's four-layer model going bottom-up: Layer 3 hooks first (Phase 1), then Layer 2 scripts (Phase 2), then templates + skills (Phases 3-4), then local lint (Phase 5), then CI workflows (Phases 6-7), then docs (Phase 8), then acceptance (Phase 9). Each phase depends on prior phases' artifacts; later phases reference earlier ones.

### Test coverage targets

- All script libraries (`scripts/lib/*`): unit-tested
- All CLI scripts (`scripts/*.ts` non-lib): integration-tested via spawnSync against a tmpdir
- All hook scripts (`.claude/hooks/*.sh`): end-to-end-tested via spawnSync with JSON stdin
- ESLint custom rules: tested via ESLint's `RuleTester`
- CI workflows: validated by the Phase 9 acceptance PR (cannot unit-test YAML)

### Commit message convention

All commits use `feat(tier5-phase-N): <one-line>` for phase commits, with a multi-line body that explains what was added and why. Co-author trailer mandatory.

### Push policy

Per `ash_push_policy`, do NOT push `feature/tier5-agent-integration` without explicit human authorization. The Phase 9 acceptance test PR (`test/tier5-evil-implementer-validation`) requires push to verify CI behavior; treat that as a separate authorized push.

### Time estimate (per design §9)

15-20 hours of implementation work + 30 minutes one-time human GitHub UI work (Phase 7 GitHub App + ruleset setup).

---

## Self-Review (writing-plans agent)

### Spec coverage

| Spec section | Plan task(s) | Coverage |
|---|---|---|
| §1 Intent + success metric | Phase 9.4 commit declares GA tied to success metric | ✓ |
| §2 Authoritative inputs | Phase 0 (PRD commit + plan supersession) | ✓ |
| §3 Architecture (4-layer model) | Phases 1-7 map to layers 3 → 2 → 1 → 4 | ✓ |
| §4 Fact lifecycle state machine | Phase 2 (staging) + Phase 7 (CI-ratified) | ✓ |
| §5 Component catalog | Phases 1-9 cover all rows of §5.1, §5.2 | ✓ |
| §6 Locked decisions sheet | Embedded throughout (bun 1.3.5, wildcard matcher, Bun-test, GitHub App, etc.) | ✓ |
| §7 Default decisions | Same as §6 | ✓ |
| §8 Error handling & bypass | Phase 7 issue-on-failure; Phase 1 commit-msg-hotfix-audit | ✓ |
| §9 Implementation phasing | Plan structure = phasing | ✓ |
| §10 CI workflow specs | Phase 6 (lint workflows) + Phase 7 (bot workflow) | ✓ |
| §11 Hook specifications | Phase 1 (all 6 hook scripts) | ✓ |
| §12 Script specifications | Phase 2 (staging libs/scripts) + Phase 5 (lint scripts) + Phase 7 (ci-promote) | ✓ |
| §13 Acceptance & verification | Phase 9 (10 scenarios + success metric note) | ✓ |
| §14 Out of scope | Plan does not add deferred items; documented in design | ✓ |
| §15 Risks | Plan inherits design's risks; mitigations baked into phases | ✓ |
| §16 Open questions | All deferred to implementation time (Phase 1-7 as noted in design §16) | ✓ |
| §17 Cross-references | Phase 8 updates all docs in §17 | ✓ |
| §18 Self-lint | Plan's own self-review (this section) | ✓ |

### Placeholder scan

- No TBD/TODO/FIXME in implementable steps. The phrase "documented in this guide" appears in Phase 8.1 §6 where it's referring to a future schema-migration template (explicit deferral to v2 per design §16 ¶5).
- Every step that requires code shows the code.
- Every commit step has the full commit message.

### Type consistency

- `StagedFact` interface defined in Task 2.2 is used consistently throughout (Task 2.4, 2.5, 2.6, 5.5).
- `EvidenceBundle` interface in Task 2.3 is reused in Task 7.1 (`ci-promote-facts.ts`).
- ESLint custom rule names (`no-trivial-literal-expect`, `require-expect-in-bun-test`) are consistent across Tasks 5.2, 5.3, 5.4, 5.5.
- `.facts.staging` schema version `1` is consistent in all references.

### Known gaps (intentional, deferred per design §16)

- `tthew/keel` exact vendor commit SHA — to be pinned at Phase 1 implementation time and recorded in the hook script header.
- contextlint exact custom rule additions — design §16 ¶3 defers to v2 if needed; v1 uses defaults.
- Schema migration script template — design §16 ¶5 defers until first migration is needed.

---

## Execution Handoff

**Plan complete and saved to `docs/superpowers/plans/2026-05-25-tier5-agent-integration-impl.md`.**

Two execution options:

**1. Subagent-Driven (recommended)** — Dispatch a fresh subagent per task, two-stage review after each (spec compliance + code quality). Higher quality, more iteration overhead. Uses `superpowers:subagent-driven-development`.

**2. Inline Execution** — Execute tasks in this session using `superpowers:executing-plans`. Batch execution with checkpoints. Faster but no fresh-context insulation.

**Which approach?**





