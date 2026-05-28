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

```yaml
- label: "<claim>"
  id: <unique-kebab-id>
  command: bun test <test-path>
  tags: [spec, <cluster>, <gate-tag>]
  spec: docs/superpowers/specs/<this-file>.md
```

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
