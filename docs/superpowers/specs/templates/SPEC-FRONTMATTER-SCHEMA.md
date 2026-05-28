---
type: schema
status: draft
spec-id: 2026-05-28-spec-frontmatter-schema
linked-facts: []
spec-author: bon3head (with Opus 4.7)
---

# SPEC Frontmatter Schema

Canonical YAML frontmatter for documents under `docs/superpowers/specs/` and the canonical-PRD copies under `docs/prompts-and-agent-specs/`. Every new SPEC MUST open with a frontmatter block conforming to this schema. The three SPEC templates (`GATE-SPEC-TEMPLATE.md`, `FEATURE-SPEC-TEMPLATE.md`, `INTEGRATION-SPEC-TEMPLATE.md`) already include a valid frontmatter stub.

## §1 — Field Reference

### Required fields (all SPEC variants)

| Field          | Type                         | Notes |
|----------------|------------------------------|-------|
| `type`         | enum                         | One of: `gate`, `feature`, `integration`, `schema`, `canonical-PRD`. Drives which template lints apply. |
| `status`       | enum                         | One of: `draft`, `design-approved`, `canonical-PRD`, `superseded`, `archived`. |
| `spec-id`      | string (kebab-case)          | Stable identifier. Convention: `YYYY-MM-DD-<short-name>` for dated SPECs; `<short-name>` for non-dated canonical PRDs. |
| `linked-facts` | array of fact `id` strings   | Empty array `[]` at draft time. Populated as facts are staged against this SPEC. Used by `spec-staging-lint` to verify SPEC ↔ staging back-reference symmetry. |
| `spec-author`  | string                       | Format: `<handle> (with <model>)`. Records which session produced the SPEC. |

### Conditional fields

| Field                    | Required when                    | Notes |
|--------------------------|----------------------------------|-------|
| `canonical-prd`          | `type != canonical-PRD`          | Path to the upstream canonical PRD this design spec conforms to. Omit when this doc *is* the canonical PRD. |
| `design-spec`            | `status: canonical-PRD`          | Path to the design spec that operationalizes this PRD. |
| `implementation-plan`    | `status: canonical-PRD`          | Path to the executable implementation plan. |
| `committed-as-canonical` | `status: canonical-PRD`          | ISO date (`YYYY-MM-DD`) when the PRD entered the repo as canonical. |
| `supersedes`             | replacing an older SPEC          | Path to the SPEC this one replaces. |
| `superseded-by`          | `status: superseded`             | Path to the SPEC that replaces this one. |
| `superseded-on`          | `status: superseded`             | ISO date when supersession took effect. |
| `reason`                 | `status: superseded`             | Free-text block explaining why supersession happened. YAML multi-line literal (`|`) is preferred. |

### Optional fields (informational)

| Field        | Type   | Notes |
|--------------|--------|-------|
| `phase`      | string | The Tier 5 phase this SPEC belongs to (e.g., `phase-3`, `phase-7`). Useful for cross-phase audits but never required. |
| `layer`      | enum   | One of `layer-1`, `layer-2`, `layer-3`, `layer-4` from the design spec's four-layer model. Useful for the same. |

## §2 — Canonical Shapes

### Shape A — Draft / Working SPEC (Gate, Feature, Integration)

```yaml
---
type: gate
status: draft
spec-id: 2026-06-12-promote-facts-workflow
linked-facts: []
spec-author: bon3head (with Opus 4.7)
canonical-prd: docs/prompts-and-agent-specs/SPEC-GoldenClaw Agent Integration Framework  Facts-Enforced, TDD-Aligned Pipeline Design.md
---
```

### Shape B — Design-Approved SPEC

```yaml
---
type: integration
status: design-approved
spec-id: 2026-05-25-tier5-agent-integration
linked-facts: []
spec-author: bon3head (with Sonnet 4.6)
canonical-prd: docs/prompts-and-agent-specs/SPEC-GoldenClaw Agent Integration Framework  Facts-Enforced, TDD-Aligned Pipeline Design.md
supersedes: docs/prompts-and-agent-specs/PLAN--GoldenClaw-Tier5-Linear-Integration-Plan.md
---
```

### Shape C — Canonical PRD

```yaml
---
status: canonical-PRD
spec-id: tier5-agent-integration
design-spec: docs/superpowers/specs/2026-05-25-tier5-agent-integration-design.md
implementation-plan: docs/superpowers/plans/2026-05-25-tier5-agent-integration-impl.md
committed-as-canonical: 2026-05-25
---
```

### Shape D — Superseded SPEC (historical)

```yaml
---
status: superseded
superseded-by: docs/superpowers/plans/2026-05-25-tier5-agent-integration-impl.md
superseded-on: 2026-05-25
reason: |
  Replaced by a comprehensive design-spec + implementation-plan pair produced via
  the superpowers:brainstorming and superpowers:writing-plans workflows.
---
```

## §3 — Rules

1. The frontmatter block MUST be the first content in the file (line 1 = `---`).
2. `spec-id` MUST be unique across `docs/superpowers/specs/` and `docs/prompts-and-agent-specs/`.
3. `linked-facts` MUST be an array, never a comma-string. Even when empty, write `[]`.
4. When `status: superseded`, the `superseded-by` field MUST resolve to an existing file.
5. When a Gate/Feature/Integration SPEC moves from `draft` → `design-approved`, the `linked-facts` array MUST be non-empty (every approved SPEC has at least one staged fact).
6. `spec-author` MUST identify the human handle even when an AI session drafted the doc.

## §4 — Validation

These rules are enforced by:

- `contextlint` (Phase 5): structural quality — required sections present, no empty `Intent`.
- `spec-staging-lint` (Phase 5): SPEC ↔ staging back-reference symmetry (every `.facts.staging` entry with `spec: <path>` is reciprocated by a `linked-facts:` entry in the target SPEC).
- Manual review during code review: `spec-author`, `status` transitions, and supersession integrity.

## §5 — Validation Against Existing SPECs

The following existing SPECs were checked against this schema:

| File | Shape | Conforms? |
|---|---|---|
| `docs/superpowers/specs/2026-05-25-tier5-agent-integration-design.md` | B (Design-Approved) | Yes |
| `docs/prompts-and-agent-specs/SPEC-GoldenClaw Agent Integration Framework  Facts-Enforced, TDD-Aligned Pipeline Design.md` | C (Canonical PRD) | Yes |
| `docs/prompts-and-agent-specs/PLAN--GoldenClaw-Tier5-Linear-Integration-Plan.md` | D (Superseded) | Yes |
| `docs/superpowers/specs/2026-05-18-bash-parser-design.md` | (no frontmatter) | **No** — predates schema; grandfather-clause until next material edit |

## §6 — Cross-References

- Templates that import this schema: [GATE-SPEC-TEMPLATE.md](GATE-SPEC-TEMPLATE.md), [FEATURE-SPEC-TEMPLATE.md](FEATURE-SPEC-TEMPLATE.md), [INTEGRATION-SPEC-TEMPLATE.md](INTEGRATION-SPEC-TEMPLATE.md).
- Related templates: [STAGED-FACT-TEMPLATE.md](STAGED-FACT-TEMPLATE.md) (`spec:` back-reference points at a SPEC conforming to this schema).
- Reviewer template: [SPEC-REVIEWER-TEMPLATE.md](SPEC-REVIEWER-TEMPLATE.md) (includes a frontmatter-conformance checklist item).
