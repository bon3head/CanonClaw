---
type: schema
status: draft
spec-id: 2026-05-28-spec-reviewer-template
linked-facts: []
spec-author: bon3head (with Opus 4.7)
---

# SPEC Reviewer Template

Reusable checklist for the **spec-reviewer** agent role (see [AGENT-ROLES.md](../../../agent-docs/AGENT-ROLES.md)). Copy-paste this template into a PR comment or a `docs/superpowers/reviews/<date>-<spec-id>.md` file when reviewing a SPEC before it is approved or before its first fact is promoted.

The reviewer's job is to verify the SPEC is **executable** — every required section is filled, every staged fact has a corresponding test, the chronology is honest, the trust boundaries are respected. The reviewer is not a co-author and does not rewrite the SPEC; the verdict surfaces what the spec-author must fix.

## §1 — Preconditions

Verify all preconditions BEFORE running the checklist. If any fails, abort and report; do not partially review.

- [ ] SPEC file exists at the path under review.
- [ ] Frontmatter conforms to [SPEC-FRONTMATTER-SCHEMA.md](SPEC-FRONTMATTER-SCHEMA.md) (required fields present; valid YAML).
- [ ] SPEC is at `status: draft` or `status: design-approved` (not `superseded` or `archived` — those are not reviewable).
- [ ] PR introducing the SPEC is open (or the SPEC is committed on a branch that is review-ready).
- [ ] `.facts.staging` shows entries with `spec:` back-reference pointing at this SPEC (zero is acceptable for a fresh `draft`; non-zero is required for `design-approved`).

If any precondition fails:

```
VERDICT: ABORTED — preconditions not met.
Failed precondition: <which one>
Action: <what the spec-author must do before re-requesting review>
```

## §2 — Checklist

Use the checklist applicable to the SPEC's `type` field. Items are MUST unless explicitly marked SHOULD.

### §2.1 — Universal (all SPEC types)

- [ ] **Intent** is one non-empty paragraph; describes *why* this SPEC exists, not just *what*.
- [ ] **Scope** has at least one explicit OUT OF SCOPE bullet (not "none" without justification).
- [ ] **Risks** lists at least one *specific* risk with a *specific* mitigation. "Risk 1 / TBD / unknown" is a fail.
- [ ] **Review Checklist** section in the SPEC is intact and aligned with this template.
- [ ] No staged fact carries the `implemented` tag.
- [ ] Every entry in `.facts.staging` with `spec: <this-file>` is reciprocated by the SPEC's `linked-facts:` array.
- [ ] The SPEC text does not assert that work is "done" / "shipped" / "implemented" — that's the merge-gate's job.

### §2.2 — Gate SPEC (additional)

- [ ] **User Stories** are in EARS format (`WHEN ... SHALL ...`, `WHILE ... SHALL ...`, `WHERE ... SHALL ...`).
- [ ] At least 3 EARS statements present.
- [ ] Each EARS statement has a *measurable* outcome (not "should be reasonable", not "as needed").
- [ ] **CI Integration** section names a concrete `.github/workflows/<name>.yml` file (planned or existing).
- [ ] **Acceptance Criteria** items are individually CI-automatable (exit-code or annotation-driven, not human-judgement).
- [ ] Every staged fact has a row in the **Tests to Write** table; every row in that table corresponds to a staged fact.

### §2.3 — Feature SPEC (additional)

- [ ] **User Stories** has at least 3 statements (EARS encouraged but not required).
- [ ] **Code Impact** lists concrete files to create / modify, not "various components".
- [ ] If schema or API changes are listed, the matching staged fact's `command` exercises the change.

### §2.4 — Integration SPEC (additional)

- [ ] **External System** identifies provider, auth model, and rate limits (or marks "N/A — <reason>" with a real reason).
- [ ] Competitor implementation is either linked or marked "N/A — <justification>".
- [ ] **Compatibility Constraints** lists where API keys are stored — and that location is not the repo itself.
- [ ] Rate-limit behavior has a corresponding test row in the Tests-to-Write table.

## §3 — Verdict

Issue exactly one of the three verdicts:

### `APPROVED`

All checklist items pass. SPEC is ready to move to `status: design-approved` (if currently `draft`) or to have its first fact promoted (if already `design-approved`).

```
VERDICT: APPROVED
Reviewed-by: <reviewer-id>
Reviewed-at: <ISO 8601 timestamp>
Checklist version: <SHA of this template at review time>
```

### `CHANGES-REQUESTED`

One or more checklist items fail, but the failures are addressable without a fundamental redesign. The spec-author may patch the SPEC and re-request review.

```
VERDICT: CHANGES-REQUESTED
Reviewed-by: <reviewer-id>
Reviewed-at: <ISO 8601 timestamp>

Failed items:
- §<n.m> "<item text>" — <one-line reason>
- §<n.m> "<item text>" — <one-line reason>

Re-review: re-run this template after each failed item is resolved.
```

### `REJECTED`

The SPEC has a structural failure that cannot be patched without rewriting (e.g., wrong template type, contradicts canonical PRD, mixes multiple SPECs into one file).

```
VERDICT: REJECTED
Reviewed-by: <reviewer-id>
Reviewed-at: <ISO 8601 timestamp>
Root cause: <one paragraph; what would have to change about the SPEC to make it salvageable>
Recommended action: <discard / split / re-author from template>
```

## §4 — Deviation Log

If the reviewer deliberately skips a checklist item (because it does not apply, or because the SPEC has an approved variance), record it here:

| Item | Skipped? | Justification |
|---|---|---|
| §<n.m> | yes | <one sentence; reference an approved variance if one exists> |

Empty table (no skips) is the default and is preferred.

## §5 — Reviewer Conduct

These are non-negotiable:

1. **Do not edit the SPEC.** Reviewers surface problems; spec-authors fix them. If a typo annoys you, leave a `CHANGES-REQUESTED` line rather than fixing it.
2. **Do not approve a SPEC you co-authored in this session.** Cognitive distance is the point.
3. **Do not promote facts.** Reviewer trust does not extend to `facts:promote` or to writing `.facts` directly — those are scripted gates.
4. **Cite the checklist item.** Every failure must reference `§N.M "<item text>"`. "Looks wrong to me" is not a valid review comment.
5. **Verdict is binary on each item.** "Mostly passes" is a fail.

## §6 — Cross-References

- Roles, trust levels, and escalation: [AGENT-ROLES.md](../../../agent-docs/AGENT-ROLES.md)
- Frontmatter schema (universal precondition): [SPEC-FRONTMATTER-SCHEMA.md](SPEC-FRONTMATTER-SCHEMA.md)
- Fact shape (Universal §2.5): [STAGED-FACT-TEMPLATE.md](STAGED-FACT-TEMPLATE.md)
- SPEC templates that this reviewer template gates: [GATE-SPEC-TEMPLATE.md](GATE-SPEC-TEMPLATE.md), [FEATURE-SPEC-TEMPLATE.md](FEATURE-SPEC-TEMPLATE.md), [INTEGRATION-SPEC-TEMPLATE.md](INTEGRATION-SPEC-TEMPLATE.md)
- CI linters that automate part of this checklist (Phase 5): `spec-staging-lint`, `contextlint`.
