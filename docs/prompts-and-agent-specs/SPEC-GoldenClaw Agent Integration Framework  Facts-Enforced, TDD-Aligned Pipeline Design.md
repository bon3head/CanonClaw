---
status: canonical-PRD
spec-id: tier5-agent-integration
design-spec: docs/superpowers/specs/2026-05-25-tier5-agent-integration-design.md
implementation-plan: docs/superpowers/plans/2026-05-25-tier5-agent-integration-impl.md
committed-as-canonical: 2026-05-25
---

> **Status:** This is the canonical PRD for the Tier 5 Agent Integration Framework. The design spec at `docs/superpowers/specs/2026-05-25-tier5-agent-integration-design.md` conforms to this PRD. The implementation plan at `docs/superpowers/plans/2026-05-25-tier5-agent-integration-impl.md` executes against the design spec.

# GoldenClaw Agent Integration Framework: Facts-Enforced, TDD-Aligned Pipeline Design

## Executive Summary

This report synthesizes research across five domains — test-driven agentic workflows, skills frameworks, agent CI/PR integration, spec-driven development tooling, and hallucination-resistance architecture — into a concrete design for the ASH / GoldenClaw two-phase agent pipeline. The core finding is that the architectural pattern you have intuitively designed (SPEC→FACTS→CODE with `.facts.staging` gating) is validated by both academic research and production tooling, and can be assembled from an ecosystem of open-source components rather than built from scratch. The highest-leverage decisions are: (1) adopting **TDD Guard + Claude Code Hooks** as the local enforcement layer, (2) adopting **GitHub Spec Kit + CI Guard** as the CI gate, and (3) structuring agent skills as composable Markdown files in the Superpowers/Hermes pattern rather than adopting a full external framework immediately.

***

## Phase R1: Survey of Existing Patterns and Frameworks

### TDFlow — Test-Driven Agentic Workflow (CMU / ACL 2026)

TDFlow is the most directly relevant academic work to your pipeline. Its core insight: **framing all software engineering as test-resolution tasks** — given a set of failing tests, agents propose, revise, and debug until all tests pass. Key patterns applicable to your design:[^1][^2]

- **Forced sub-agent decomposition** into four specialized roles: `Explore Files` (repo navigation + patch proposal), `Revise Patch` (malformed patch repair), `Debug One` (single-test failure analysis), and optionally `Generate Tests`. Each sub-agent has a minimal tool set and narrow mandate, deliberately preventing the context pollution that monolithic agents suffer.[^3]
- **Human-written tests as the gold standard**: TDFlow achieves 94.3% pass rate on SWE-Bench Verified when human-written tests are provided, versus 68% when the agent writes its own tests. This validates your model — having the Spec Agent design test scenarios (but not write code), so the Implementer Agent is solving human-specified tests.[^1]
- **Test hacking mitigation** via system prompt engineering, restricting patches from touching test folders, and tool-constrained sub-agents. Only 7 of 800 runs exhibited test hacking. Your `.facts` read-only policy and CI gates serve the same function.[^2]
- **The final bottleneck is test generation quality, not code resolution**: Once reproduction tests are correctly written, LLMs already achieve human-level resolution. This confirms that the Spec Agent's primary value is in high-quality test descriptions and SPEC facts, not in coding.[^3]

### Superpowers Skills Framework (obra/superpowers, 57k stars)

Superpowers is the dominant open-source framework for enforcing structured agent behavior without an external orchestrator. Its entire architecture is directly applicable to your skills design:[^4][^5]

- **Skills are mandatory, not suggestions**: The agent checks for available skills before acting. This is the model for your `facts-spec-authoring.md` and `facts-tdd-implementer.md` skills — they must be checked and followed before the agent does anything.[^4]
- **Subagent-driven development pattern**: Fresh context subagent per task → spec reviewer → code quality reviewer → mark complete. This maps directly to your Phase 1 (Spec Agent) → Phase 2 (fresh-context Implementer) handoff.[^6][^4]
- **Embedded persuasion principles** against common failure modes: time pressure, sunk cost, overconfidence. Your skill files should include explicit "You MUST NOT skip this even if..." language.[^4]
- **`writing-skills` skill** allows creating TDD-tested skill files — apply this to build and validate your custom ASH skills.[^4]
- Key skills to adopt or adapt: `brainstorming`, `writing-plans`, `subagent-driven-development`, `test-driven-development`, `verification-before-completion`.[^4]

### Claude Code Hooks — Deterministic Enforcement Layer

Claude Code Hooks are the most important local-enforcement tool for your pipeline. The key conceptual insight from the Hooks documentation: **prompts and memory are probabilistic; hooks are deterministic**. You are building a system where certain behaviors must *always* happen, not *usually* happen.[^7][^8][^9]

The five hook events critical to your workflow:

| Event | ASH / GoldenClaw Use |
|---|---|
| `SessionStart` | Inject mandated MD bundle; verify CLAUDE.md and skills loaded |
| `PreToolUse` | Block direct `.facts` writes (must go to `.facts.staging`); enforce test-first via TDD Guard |
| `PostToolUse` | Re-run `bun run facts:check` after any `.facts` or `.facts.staging` edit |
| `Stop` | Final validation: all facts consistent, no staged facts orphaned |
| `TaskCompleted` | Enforce "definition of done": tests green + facts consistent + spec referenced |

Hooks use exit codes to communicate with the agent: exit 0 = proceed, exit 2 = block and explain. This is how you build hard enforcement of the "no direct `.facts` write" policy — a `PreToolUse` hook on Write/Edit operations that checks if the target path is `.facts` and blocks with an explanation if the agent didn't go through staging.[^10]

### TDD Guard (nizos/tdd-guard)

TDD Guard is the most battle-tested, immediately installable TDD enforcement tool for Claude Code. It is directly installable as a plugin:[^11][^12][^13]

```bash
/plugin marketplace add obra/superpowers-marketplace
/plugin install tdd-guard@tdd-guard
/tdd-guard:setup
```

Key behaviors:

- **Blocks implementation without failing tests** — intercepts `Write`/`Edit`/`MultiEdit` operations and validates against current test state.[^13]
- **Prevents over-implementation** — ensures code stays minimal relative to passing tests.[^11]
- **Persists context between hooks via files** — allows TDD validation (PreToolUse) and lint checks (PostToolUse) to share state without IPC complexity.[^11]
- **Supports Bun** (as well as Jest, Vitest, pytest).[^13]

One validated limitation: without explicit refactoring guidance, agents follow TDD mechanically but produce low-quality designs. Your SPEC files should include explicit design constraints to compensate.[^11]

### GitHub Spec Kit (github/spec-kit, 66k stars)

GitHub Spec Kit is the leading open-source spec-driven development framework, maintained by GitHub. Its core workflow is `constitution → specify → plan → tasks → implement`, and it ships with a full extension ecosystem. The most directly relevant components for your pipeline:[^14][^15]

- **`/speckit.constitution`**: Creates `.specify/memory/constitution.md` — the equivalent of your mandated MD bundle. Your CLAUDE.md philosophy maps exactly to this.[^14]
- **`CI Guard` extension** (`spec-kit-ci-guard`): Spec compliance gates for CI/CD — verify specs exist, check drift, and block merges on gaps. This is a near drop-in replacement for the spec-gating CI job you described.[^16][^14]
- **`Spec Validate` extension**: Comprehension validation and approval state — requires spec to pass structured review before `/speckit.implement` runs. Maps to your "CI FAIL: SPEC lacks TDD basis" gate.[^14]
- **`V-Model Extension Pack`**: Enforces paired generation of development specs and test specs with full traceability.[^14]
- **`Superpowers Bridge` extensions** (three available): Bridges Spec Kit with Superpowers skills for TDD, subagent dispatch, review, and verification in a unified workflow. These are ready-made connectors between the two frameworks most relevant to your work.[^14]
- **`MAQA` (Multi-Agent QA)** with `MAQA CI/CD Gate`: Coordinator → feature → QA agent workflow; auto-detects GitHub Actions and blocks QA handoff until CI is green.[^14]
- **`Reconcile Extension`**: Detects and reconciles spec-to-implementation drift — the equivalent of your `facts-consistency.yml` but at the spec level.[^14]

### Hermes Agent (NousResearch/hermes-agent)

Hermes is the most sophisticated open-source learning agent, distinct from OpenClaw in its self-improvement architecture:[^17][^18][^19]

- **Three memory tiers**: `MEMORY.md` (2,200 char, always in context) + SQLite full-text session history + 8 pluggable external providers. This maps to your session-persistent MD bundle requirement.[^17]
- **Skill documents** (`SKILL.md` files): Agent writes reusable workflow markdown after completing complex tasks. Skills are loaded only when needed, reducing token usage.[^19][^17]
- **GEPA self-evolution** (ICLR 2026 Oral): Genetic-Pareto Prompt Evolution optimizes skill files using execution traces rather than weight training. Uses DSPy + GEPA in a companion repo (`hermes-agent-self-evolution`).[^18][^20]
- **Curator background garbage collection**: Automatically prunes stale/overlapping skills every 90 days.[^17]
- **Key limitation**: Agent tends toward self-congratulation in skill evaluation; GEPA exists to compensate. External test gates (your CI) are still necessary.[^20]

### OpenClaw — Skill-Based Agent Shell

OpenClaw uses a `SOUL.md` file architecture with installable skills from a marketplace of 205+ templates. Relevant capabilities:[^21][^22]

- **Coding Agent skill**: Reads code, modifies files, runs tests, commits git changes locally.[^21]
- **GitHub integration**: PR reviews, CI monitoring, webhook-triggered sessions.[^23][^24]
- **Hook automation**: Combines with Hooks to auto-trigger CI/CD after agent modifies code.[^21]
- **Tool safety**: Must run in isolated environment (Docker/VM); treat outputs as "junior engineer PR".[^21]

***

## Phase R2: Mapping to ASH / GoldenClaw

### SPEC Template Designs

Three templates are proposed, each with different validation profiles:

#### Template 1: Feature SPEC (most common)

For user-facing features such as a Slack integration or OAuth flow.

```markdown
# SPEC: <Feature Name>
**Type:** feature
**Status:** draft | approved | implemented
**Linked Facts:** (IDs from .facts or .facts.staging)
**Spec Agent:** <session ID or name>

## Intent
One paragraph: what this feature does and why it exists.
User stories in EARS format:
- WHEN [trigger] the system SHALL [behavior]
- WHILE [context] the system SHALL [constraint]

## Scope
- IN SCOPE:
- OUT OF SCOPE:
- DEFERRED:

## Facts to Stage (.facts.staging additions)
```yaml
- label: <fact label>
  id: <unique-id>
  command: bun test <test path>
  tags: [spec, luster>, <feature-tag>]
- label: <another fact>
  ...
```

## Tests to Write (TDD contract — Implementer MUST write these before coding)
| Test File | Test Name | Scenario | Expected Result | Edge Cases |
|---|---|---|---|---|
| tests/goldenclaw/<feature>/<file>.test.ts | <name> | <scenario> | <result> | <edges> |

## Code Impact
- Files to create: ...
- Files to modify: ...
- APIs to call: ...
- Schema changes: ...

## Risks
- [ ] Risk 1: ...
- [ ] Risk 2: ...

## Review Checklist (CI verifies this is complete before allowing implementation)
- [ ] All facts in staging reference this SPEC by ID
- [ ] Every staged fact has a corresponding test row above
- [ ] No staged fact uses @implemented (must start as @spec)
- [ ] Risks reviewed with owner
```

**Automatic validation**: A `spec-lint` script verifies the fenced `facts-staging` block exists and is parseable, all staged fact IDs are unique, every staged fact has a test row, and no `@implemented` tags appear.[^25][^16]

#### Template 2: Gate SPEC

For CI/automation/workflow features (the type of spec you've been writing for the facts-driven pipeline itself).

Same structure as Feature SPEC, plus:

```markdown
## CI Integration
- Workflow file: .github/workflows/<name>.yml
- Trigger conditions: ...
- Jobs: ...
- Annotations emitted: ...

## Acceptance Criteria (automatable)
- [ ] Workflow exits non-zero on violation X
- [ ] Annotation appears on line Y of .facts for violation Z
- [ ] bun run facts:tests passes end-to-end
```

#### Template 3: Integration SPEC

For third-party integrations (Slack, GitHub App, OAuth, etc.).

Adds:

```markdown
## External System
- Provider: ...
- Authentication: ...
- API docs ingested: [URL list]
- Rate limits: ...
- Competitor implementation analyzed: [what OpenClaw/Hermes does]

## Compatibility Constraints
- Must not introduce new runtime deps outside approved list
- API keys stored in: ...
```

### `.facts.staging` Design: Recommended Option

**Option B (Recommended): Direct `.facts.staging` file with SPEC back-reference.**

Structure of `.facts.staging`:

```yaml
# .facts.staging — staged facts awaiting test passage and CI approval
# Each entry MUST reference a SPEC file in docs/superpowers/specs/
# DO NOT edit this file directly. Use bun run facts:stage <spec-file>

# SPEC: docs/superpowers/specs/2026-06-01-slack-integration.md
- label: the system sends Slack notifications on approval events
  id: slack-notify-approval
  command: bun test tests/goldenclaw/slack/notify.test.ts
  tags: [spec, slack, approval-gate]

- label: the system handles Slack OAuth token refresh
  id: slack-oauth-refresh
  command: bun test tests/goldenclaw/slack/oauth.test.ts
  tags: [spec, slack, auth]
```

**CI rules for `.facts.staging`:**

1. **On any PR that touches `.facts.staging`**: A `spec-staging-lint` job must run that:
   - Verifies every entry has a `# SPEC:` comment referencing an existing spec file.
   - Verifies the referenced spec file contains a `## Facts to Stage` block with matching labels.
   - Verifies no `@implemented` tags exist in staging.
   - Fails with annotations pointing to orphaned or malformed entries.

2. **On any PR that touches both `.facts.staging` and source code**: The `facts-driven-tests.yml` workflow runs the `command` for each staging entry. If any command fails, the PR is blocked.

3. **Promotion trigger** (merge to `.facts`): Only the `staging-to-facts` CI job (running on PR merge) can move entries from `.facts.staging` to `.facts`. It:
   - Re-runs all staging commands one final time.
   - Promotes only entries whose commands return exit 0.
   - Changes `tags: [spec, ...]` to `tags: [implemented, ...]`.
   - Removes the promoted entry from `.facts.staging`.
   - Regenerates baseline docs via `bun run facts:check`.

**Why Option B over Option A (SPEC-embedded staging blocks)**:

Option A (SPEC-embedded) ties staging extraction to SPEC format and requires a parser per SPEC type. Option B keeps `.facts.staging` as a first-class ledger, keeps the SPEC as documentation, and enables the promotion script to operate without SPEC-format awareness. `.facts.staging` becomes the single source of truth for "what facts are pending".[^25]

***

## Phase R2: Agent Skills Design

### Skill 1: `facts-spec-authoring.md`

**Activation**: When user says "write a spec for", "design a feature", "plan [X]", or when `brainstorming` skill concludes.

**Mandatory steps (in order, enforced by hook on `TaskCompleted`)**:

1. **Ingest** mandated MD bundle (`CLAUDE.md`, `AGENT_START_BUNDLE`, `FACTS_AUTHORING_GUIDE`, `FACTS_CI_WORKFLOW_GUIDE`, current `FACTS_STATE_BASELINE`).
2. **Clarifying questions** (required, minimum 3): feature scope, affected clusters, user stories, known test scenarios, competitor behavior.
3. **Codebase exploration**: read relevant source files, existing facts for this cluster, existing tests.
4. **Competitor analysis** (if applicable): ingest specified competitor source/docs.
5. **Draft SPEC** using the appropriate SPEC template.
6. **Draft `.facts.staging` entries**: one per testable behavior, all tagged `@spec`.
7. **Draft test table**: one row per staged fact.
8. **Self-lint**: run `bun run spec:lint <spec-file>` before declaring done.
9. **Present to user for approval**: do NOT commit until user says "approved" or "commit".
10. **On approval**: `git add docs/superpowers/specs/<spec-file> .facts.staging`, commit with `spec:` prefix and trailer.

**DO NOT rules**:
- Never write `@implemented` in `.facts.staging`.
- Never write test code (only test descriptions in the test table).
- Never commit to `.facts` directly.
- Never skip the self-lint step.
- Never stage facts that don't have a corresponding test row.

### Skill 2: `facts-tdd-implementer.md`

**Activation**: When user says "implement [SPEC]", "build [feature]", or on a fresh-context session with a SPEC file identified.

**Mandatory steps (in order, enforced by TDD Guard + hooks)**:

1. **Ingest** mandated MD bundle + the specific SPEC file.
2. **Confirm contract**: read all staged facts in `.facts.staging` that reference this SPEC. These are your implementation contract. Do not deviate.
3. **Ingest code context**: all files listed in SPEC's `## Code Impact` section plus their imports.
4. **TDD loop for each staged fact**:
   a. Write the failing test as described in SPEC's test table (one test file per fact cluster).
   b. Run `bun test <test-file>` — **must fail** (red). If it passes, STOP and report.
   c. Write minimal code to pass the test.
   d. Run `bun test <test-file>` — must pass (green).
   e. Refactor if needed; re-run.
5. **Integration**: run `bun test` (full suite) — all existing tests must still pass.
6. **Fact promotion**: for each staged fact whose command now passes, run `bun run facts:promote <fact-id>`. This moves the entry from `.facts.staging` to `.facts` with `@implemented`.
7. **Retroactive facts pass**: review all new code. Add `@implemented` facts for behaviors that weren't pre-specified but are now code-backed.
8. **Final checks**: `bun run facts:check` + `bun run facts:tests`. Both must exit 0.
9. **Commit**: `git add <specific-files>` (never `-A`). Commit with `feat:` prefix and trailer.

**DO NOT rules**:
- Never promote a fact before its test passes.
- Never modify `.facts` directly; always use `facts:promote`.
- Never skip the retroactive facts pass.
- Never merge to main (open a PR only).
- Never write more code than is needed to pass the current test.

***

## Phase R2: Framework Integration Recommendation

### Recommendation: Start with Pure Markdown + Hooks, then bolt on Spec Kit

The research confirms that a **pure Markdown + Claude Code Hooks + CI harness** is the right starting point. The rationale:[^26][^7]

- External frameworks (OpenClaw, Hermes) add infrastructure complexity before your skills are mature.
- Superpowers + TDD Guard + GitHub Spec Kit CI Guard collectively cover your enforcement needs as composable, independently installable components.
- Hermes's GEPA self-evolution becomes valuable once you have a stable skill library to optimize; it's not a Day 1 tool.[^18]

**Phased framework adoption:**

| Phase | Tooling | What it enforces |
|---|---|---|
| Now (Phase T1) | CLAUDE.md + skills MDs + TDD Guard hook | Local TDD, facts-staging discipline |
| T2 (after skills stable) | Spec Kit CI Guard + spec-staging-lint job | CI merge gate on spec structure |
| T3 (after T2 validated) | Spec Kit Superpowers Bridge | Unified spec→implementation workflow |
| T4 (GoldenClaw shipped) | Hermes + GEPA | Self-improving skills, session memory |
| T5 (multi-agent scale) | MCP-agent or OpenClaw | Parallel agents, PR-opening, CI monitoring |

**OpenClaw vs. Hermes specific comparison:**

| Dimension | OpenClaw | Hermes |
|---|---|---|
| Memory model | Session-only (SOUL.md) | Three-tier persistent (MEMORY.md + SQLite + external) [^17] |
| Skill system | Marketplace, copy-paste SOUL.md | Self-written + GEPA-optimized SKILL.md files [^19] |
| GitHub integration | Native PR/CI/webhook [^23] | Requires configuration |
| Self-improvement | None | GEPA offline optimization [^18] |
| Complexity | Lower, faster setup | Higher, richer over time |
| Best for | External CI/PR automation now | Long-running project agent that learns your workflow |

For the ASH project specifically, Hermes's persistent memory of your `.facts` conventions and commit policies is the higher-leverage long-term choice. OpenClaw is the faster path to autonomous PR opening.

***

## Phase R3: Risk Analysis and Hardening

### Failure Mode 1: Agent Writes Directly to `.facts`

**Root cause**: Agent is not using the staging workflow, either because it's unclear or the hook is not enforced.

**Technical mitigation**: `PreToolUse` hook on `Write`/`Edit` operations. If `tool_input.file_path` matches `.facts` (not `.facts.staging`), exit 2 with message: "Direct writes to .facts are prohibited. Use .facts.staging and bun run facts:promote. See FACT_AUTHORING_GUIDE.md §3".[^7][^10]

**Process mitigation**: `facts-tdd-implementer.md` skill includes "DO NOT write to `.facts` directly" as a highlighted rule with the specific error behavior described.[^11]

### Failure Mode 2: Hallucinated Facts in `.facts.staging`

**Root cause**: Agent stages facts describing behaviors that don't exist and can't be tested.

**Technical mitigation**: `spec-staging-lint` CI job requires every staged fact's `command` to be a valid `bun test` or `uv run pytest` invocation pointing to an existing test file (or a file that will exist in the same PR). The lint job should fail if `command` references a nonexistent file AND the PR does not create that file.[^27]

**Process mitigation**: Skill rule: "Every staged fact MUST have a test row in the SPEC's test table. If you cannot describe what the test does, you cannot write the fact." Self-lint step runs before commit.[^28]

### Failure Mode 3: Spec That Passes Lint But Is Untestable

**Root cause**: SPEC describes vague outcomes ("improves performance", "handles errors gracefully") that cannot be expressed as a `bun test` command.

**Technical mitigation**: Require EARS-format user stories in SPECs: `WHEN [event] the system SHALL [measurable outcome]`. The spec-lint script can pattern-match for EARS syntax and warn on vague SHALL-less requirements.[^29][^25]

**Process mitigation**: Spec Agent skill includes: "Every user story must be translatable into a failing test. If you cannot describe the assertion, the story is not ready. Ask the user to clarify before staging facts.".[^30]

### Failure Mode 4: Agent "Test Hacks" to Pass CI

**Root cause**: Agent modifies test files or hardcodes values to pass CI gates without solving the underlying problem. TDFlow found this in 7 of 800 runs.[^2]

**Technical mitigation**:
- `PreToolUse` hook checks: if agent attempts to write to a test file and there is no corresponding failing test in the current run, block and explain.[^11]
- CI job: `facts-driven-tests.yml` runs tests in isolation against the original test files (checked out from HEAD), preventing the agent from relying on modified test logic in CI.
- Spec Kit `Verify Tasks` extension detects phantom completions.[^14]

**Process mitigation**: SPEC template includes a "Test Hacking Rubric" section (adapted from TDFlow's rubric ): test code directly modified, assertions weakened, hardcoded outputs, test-only logic. Implementer skill includes: "If you are tempted to modify test files to make them pass, STOP. Report the issue to the user."[^2]

### Failure Mode 5: Agents Consuming Excessive Tokens on Context

**Root cause**: Mandated MD bundle + SPEC + code context grows toward context limit, degrading performance.

**Technical mitigation**: 
- MCP lazy-loading: only activate MCP servers when needed. 12 active servers = 66k tokens, ~33% of Claude's 200K window.[^31]
- `SessionStart` hook injects a compact summary of FACTS_STATE_BASELINE (counts only) and links, not full text.
- Spec Agent produces a `context-manifest.md` alongside each SPEC listing only the files the Implementer should load.[^31][^25]

**Process mitigation**: Keep CLAUDE.md under 100 lines. Baseline docs are read by reference, not fully injected.[^31]

### Failure Mode 6: CI Bypassed by Agent-Opened PR

**Root cause**: Agent opens a PR that bypasses required CI checks (e.g., if branch protection is misconfigured).

**Technical mitigation**: Enable required status checks on the target branch in GitHub branch protection: `facts-consistency`, `facts-driven-tests`, `spec-staging-lint`, `ci` must all pass. Mark them as required before merging. The agent's `gh pr create` can only open PRs against branches where these are enforced.[^32][^33]

**Process mitigation**: `finishing-a-development-branch` skill (from Superpowers ) + your own variant includes a checklist: "Verify required CI checks are configured. Do NOT request merge unless all checks pass."[^4]

***

## Tier 5: Agent Integration Layer — PRD Outline

### Background / Goals

The ASH project uses a facts-ledger (`.facts`), a facts-CI pipeline (`facts-consistency.yml`, `facts-driven-tests.yml`), and human-directed agent sessions to implement GoldenClaw. The current workflow requires high human supervision: the human must manually steer agents into the right context, guard against fact drift, and verify test discipline. The Agent Integration Layer (Tier 5) automates the handoff between ideation, specification, and implementation while preserving the facts-first, TDD-enforced principles already in the repo.

**Goal**: Make it possible for any agent (including weak/cheap models) to contribute meaningfully to GoldenClaw, constrained by facts and CI, with minimal human intervention between approved spec and merged PR.

### Non-Goals

- Does not replace human review of PRs or SPEC approval.
- Does not introduce agentic self-modification of `.facts.staging` without a staged commit and CI passage.
- Does not replace the existing `ci.yml`, `facts-consistency.yml`, or `facts-driven-tests.yml`.
- Does not introduce new dependencies that require cloud services in the dev loop.

### Requirements

**Agent Skills** (Markdown, installable via Superpowers plugin or manual drop-in):

- `R1`: `facts-spec-authoring.md` skill that enforces the Spec Agent workflow.
- `R2`: `facts-tdd-implementer.md` skill that enforces the Implementer workflow.
- `R3`: A `resume-session.md` skill that injects the correct context at session start from the mandated MD bundle.

**`.facts.staging` Ledger**:

- `R4`: `.facts.staging` file at repo root with defined YAML schema.
- `R5`: `bun run facts:stage` command to append a validated entry to `.facts.staging`.
- `R6`: `bun run facts:promote <fact-id>` command to move a passing entry from `.facts.staging` to `.facts`.

**SPEC Templates** (Markdown, in `docs/superpowers/specs/templates/`):

- `R7`: `FEATURE_SPEC_TEMPLATE.md`, `GATE_SPEC_TEMPLATE.md`, `INTEGRATION_SPEC_TEMPLATE.md`.

**CI Jobs** (additive to existing workflows):

- `R8`: `spec-staging-lint` job: validates `.facts.staging` structure and SPEC back-references.
- `R9`: `spec-conformance` job: verifies that every SPEC referenced by `.facts.staging` entries has a corresponding test row (future phase).

**Hooks** (Claude Code `.claude/settings.json`):

- `R10`: `PreToolUse` hook blocking direct `.facts` writes.
- `R11`: `PreToolUse` TDD Guard hook (via `tdd-guard` plugin).
- `R12`: `PostToolUse` hook re-running `facts:check` after staging edits.
- `R13`: `Stop` hook verifying facts consistency before session ends.

### Integration with Existing CI

| Existing Workflow | Tier 5 Interaction |
|---|---|
| `ci.yml` | Unchanged; agent PRs must pass it |
| `facts-consistency.yml` | Unchanged; still validates `.facts` |
| `facts-driven-tests.yml` | Extended: also runs commands from `.facts.staging` in same PR |
| New: `spec-staging-lint.yml` | Validates staging entries and SPEC back-references |

### HITL Review Points

1. **After Spec Agent produces SPEC + staging entries**: Human reviews and explicitly says "approved" before commit.
2. **After Implementer Agent opens PR**: Human reviews diff, CI results, and fact promotions before merging.
3. **After any retroactive fact additions**: Human verifies new `@implemented` facts are accurate descriptions of shipped code.
4. **Before branch protection is changed**: Human-only action; agents cannot modify required CI checks.

***

## Key Tools Inventory

| Tool | Repo / Source | Priority | Purpose |
|---|---|---|---|
| TDD Guard | `nizos/tdd-guard` [^13] | P0 | Claude Code hook: blocks non-TDD code writes |
| Superpowers | `obra/superpowers` [^6] | P0 | Skills framework for structured agent workflows |
| GitHub Spec Kit | `github/spec-kit` [^14] | P1 | Spec-driven workflow scaffolding + extension catalog |
| Spec Kit CI Guard | `spec-kit-ci-guard` [^16] | P1 | CI gate for spec compliance, drift detection |
| Spec Kit V-Model | `spec-kit-v-model` [^14] | P1 | Paired spec + test spec generation with traceability |
| Superpowers Bridge | `superpowers-bridge` [^14] | P2 | Connects Spec Kit phases to Superpowers TDD skills |
| Spec Kit Reconcile | `spec-kit-reconcile` [^14] | P2 | Detects spec-to-implementation drift |
| Hermes Agent | `NousResearch/hermes-agent` [^17] | P3 | Self-improving session memory and skill optimization |
| GEPA / hermes-self-evolution | `NousResearch/hermes-agent-self-evolution` [^18] | P4 | Offline skill optimization via GEPA |
| mcp-bun | `carlosedp/mcp-bun` [^34] | P2 | MCP server exposing Bun runtime to agents |
| Claude Code GitHub Actions | `code.claude.com` [^32][^35] | P2 | Agent-opened PRs, CI monitoring |
| TDFlow patterns | arXiv 2510.23761 [^2] | Reference | Sub-agent decomposition patterns for implementer |

***

## Implementation Roadmap

### Sprint 1 (Now, alongside facts-driven-tests completion)
- Install TDD Guard via plugin.
- Draft `facts-spec-authoring.md` and `facts-tdd-implementer.md` as Superpowers-style skill files.
- Define `.facts.staging` schema and write `facts:stage` / `facts:promote` scripts.
- Write `PreToolUse` hook blocking direct `.facts` writes.

### Sprint 2 (After facts-driven-tests CI is green)
- Install Spec Kit and run `specify init --here --ai claude` to generate constitution + templates.
- Customize SPEC templates (Feature, Gate, Integration) tuned to GoldenClaw.
- Wire `spec-staging-lint` CI job.
- Run first full Phase 1 → Phase 2 cycle on a small GoldenClaw feature using the new framework.

### Sprint 3 (After first full cycle validated)
- Add `Superpowers Bridge` extension to connect Spec Kit phases to TDD skills.
- Add `MAQA CI/CD Gate` for automated CI monitoring on agent PRs.
- Evaluate Hermes for session memory; adopt if useful for cross-session SPEC context.

### Sprint 4 (GoldenClaw feature-complete sprint)
- Enable Claude Code GitHub Actions for PR opening.
- Add `spec-conformance` CI job (Phase 2 spec gating).
- Begin GEPA-based skill optimization once skills have accumulated session history.

---

## References

1. [TDFlow: Agentic Workflows for Test Driven Development](https://aclanthology.org/2026.eacl-long.70/) - We introduce TDFlow, a novel test-driven agentic workflow that frames repository-scale software engi...

2. [[2510.23761] TDFlow: Agentic Workflows for Test Driven Development](https://arxiv.org/abs/2510.23761) - We introduce TDFlow, a novel test-driven agentic workflow that frames repository-scale software engi...

3. [TDFlow: Agentic Workflows for Test Driven Software Engineering](https://arxiv.org/html/2510.23761v1) - We introduce TDFlow, a novel test-driven agentic workflow that frames repository-scale software engi...

4. [Superpowers Skills Framework | Ry Walker Research](https://rywalker.com/research/superpowers-skills-framework) - Superpowers is a 57k-star agentic skills framework by Jesse Vincent that enforces structured develop...

5. [Superpowers - AI Agent Store](https://aiagentstore.ai/ai-agent/superpowers) - Superpowers is an open-source agentic skills framework and software development workflow designed fo...

6. [obra/superpowers: An agentic skills framework & software ... - GitHub](https://github.com/obra/superpowers) - Superpowers is a complete software development methodology for your coding agents, built on top of a...

7. [Claude Code Hooks Explained: From Prompts to Production](https://joseparreogarcia.substack.com/p/claude-code-hooks-explained-the-missing) - Learn how Claude Code hooks work, why prompts and memory are not enough, and how to enforce reliable...

8. [Automate workflows with hooks - Claude Code Docs](https://code.claude.com/docs/en/hooks-guide) - Use hooks to enforce project rules, automate repetitive tasks, and integrate Claude Code with your e...

9. [Hooks reference - Claude Code Docs](https://code.claude.com/docs/en/hooks) - Hooks are user-defined shell commands, HTTP endpoints, or LLM prompts that execute automatically at ...

10. [How Claude Code Hooks Save Me HOURS Daily - YouTube](https://www.youtube.com/watch?v=Q4gsvJvRjCU) - ... custom scripts automatically for specific events. This video covers the five types of hooks (pre...

11. [TDD Guard for Claude Code - Nizar's Blog](https://nizar.se/tdd-guard-for-claude-code/) - Hooks automatically execute commands based on predefined conditions, such as before or after an agen...

12. [tdd-guard - AI Agents | SkillsLLM](https://skillsllm.com/skill/tdd-guard) - TDD Guard ensures Claude Code follows Test-Driven Development principles. When your agent tries to s...

13. [nizos/tdd-guard: Automated TDD enforcement for Claude Code](https://github.com/nizos/tdd-guard) - TDD Guard ensures Claude Code follows Test-Driven Development principles. When your agent tries to s...

14. [github/spec-kit at nocodeopensource.io](https://github.com/github/spec-kit) - spec-kit-catalog-ci. CI Guard, Spec compliance gates for CI/CD — verify specs exist, check drift, an...

15. [Implement Spec-Driven Development using the GitHub Spec Kit](https://learn.microsoft.com/en-us/training/modules/spec-driven-development-github-spec-kit-enterprise-developers/) - Describe how to integrate GitHub Spec Kit into team workflows, how to use it alongside Azure DevOps/...

16. [Quratulain-bilal/spec-kit-ci-guard: Spec compliance gates ... - GitHub](https://github.com/Quratulain-bilal/spec-kit-ci-guard) - A Spec Kit extension that adds spec compliance gates to CI/CD pipelines — verify specs exist, check ...

17. [Hermes Agent Masterclass - by Avi Chawla](https://blog.dailydoseofds.com/p/hermes-agent-masterclass) - Memory handles facts. Skills handle procedures. Skills are Markdown files with YAML frontmatter, and...

18. [Hermes Agent by Nous Research: The Self-Improving Open-Source ...](https://www.linkedin.com/pulse/hermes-agent-nous-research-self-improving-open-source-developers-gly1c) - Nous Research integrates GEPA through a separate hermes-agent-self-evolution repository that connect...

19. [Hermes Agent 2026: Self-Improving Open-Source AI Agent](https://www.ai.cc/blogs/hermes-agent-2026-self-improving-open-source-ai-agent-vs-openclaw-guide/) - Self-evolution ecosystem: Separate repo (hermes-agent-self-evolution) uses DSPy + GEPA to automatica...

20. [Akshay 🚀 on X: "Hermes Agent Masterclass" / X](https://x.com/akshay_pachaar/status/2054564519280804028)

21. [OpenClaw Coding Agent Guide | MI - 超智諮詢 Meta Intelligence](https://www.meta-intelligence.tech/en/insight-openclaw-coding-agent) - Coding Agent is one of OpenClaw's most popular Skills, enabling the AI agent to directly read code, ...

22. [mergisi/awesome-openclaw-agents - GitHub](https://github.com/mergisi/awesome-openclaw-agents) - A curated collection of 205 production-ready AI agent templates for the OpenClaw ecosystem. Every te...

23. [OpenClaw and GitHub automation for PR reviews and CI monitoring](https://lumadock.com/tutorials/openclaw-github-automation-pr-reviews-ci-monitoring) - Use OpenClaw with GitHub CLI webhooks and Actions to review PRs triage issues monitor CI and post al...

24. [OpenClaw × GitHub Integration - Wiki - clawbot](https://clawbot.ai/wiki/industry/openclaw-github-integration.html) - An OpenClaw agent can monitor your GitHub repositories, review PRs, alert on build failures, and aut...

25. [Claude-code-spec-workflow - PromptLayer Blog](https://blog.promptlayer.com/claude-code-spec-workflow/) - AI coding agents are revolutionizing software development, enabling more efficient workflows and fas...

26. [Superpowers: How I'm using coding agents in October 2025](https://news.ycombinator.com/item?id=45547344) - Some of these skills are probably better as programmed workflows that the LLM is forced to go throug...

27. [Hallucination-Proof AI Agents: Build Reliable Systems That Don&#039](https://metadesignsolutions.com/blog/hallucination-proof-ai-agents-build-reliable-systems-that-dont-generate-false-information) - Learn how to prevent AI hallucinations in agents with practical techniques, architectures, and toolk...

28. [Grounding & Validation: Handling Hallucinations in AI Agents | Uplatz](https://www.youtube.com/watch?v=h_0vEMg0ST4) - Welcome to Uplatz — your destination for AI, Cloud, and enterprise-grade technology learning! In thi...

29. [FSS Ships Merlin Forge Coding Agent into Production | Rishi Verma ...](https://www.linkedin.com/posts/rishi-verma-4b236540_ai-codingagents-agenticai-activity-7422165273753014272-azrL) - ... (requirements.md, design.md, tasks.md) functions as this API contract. I cover what makes a spec...

30. [Spec + TDD: The Combination That Actually Produces Shippable AI ...](https://www.augmentcode.com/guides/spec-tdd-shippable-ai-generated-code) - An arXiv paper describes that SDD adds three things: executable specifications that can fail the bui...

31. [MLA 024 Agentic Software Engineering](https://www.youtube.com/watch?v=wgg-I-ucyMo) - Agentic engineering shifts the developer role from manual coding to orchestrating AI agents that aut...

32. [integrating-with-github-actions.md](https://github.com/stevekinney/stevekinney.net/blob/main/courses/ai-development/integrating-with-github-actions.md) - Leverage Headless Mode: Use Claude Code in headless mode with the -p flag ( claude -p ) for automati...

33. [What is Pull request checks? Meaning, Architecture, Examples, Use ...](https://noopsschool.com/blog/pull-request-checks/) - ---

34. [carlosedp/mcp-bun: Bun Javascript Runtime MCP Server for AI Agents](https://github.com/carlosedp/mcp-bun) - This server provides AI assistants with powerful tools to execute, optimize, and manage JavaScript/T...

35. [Claude Code GitHub Actions](https://code.claude.com/docs/en/github-actions) - Claude Code GitHub Actions brings AI-powered automation to your GitHub workflow. With a simple @clau...

