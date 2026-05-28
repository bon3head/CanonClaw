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

```yaml
- label: "<claim>"
  id: <unique-id>
  command: bun test <test-path>
  tags: [spec, <cluster>, <integration-tag>]
  spec: docs/superpowers/specs/<this-file>.md
```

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
