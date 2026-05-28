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
