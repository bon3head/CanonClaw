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

```yaml
- label: "<claim>"
  id: <unique-id>
  command: bun test <test-path>
  tags: [spec, <cluster>, <feature-tag>]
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
At least one specific risk + mitigation.

## Review Checklist
- [ ] All facts in staging reference this SPEC by path
- [ ] Every staged fact has a corresponding test row
- [ ] No staged fact uses `implemented` tag
- [ ] Risks reviewed
