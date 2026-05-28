---
type: schema
status: draft
spec-id: 2026-05-28-staged-fact-template
linked-facts: []
spec-author: bon3head (with Opus 4.7)
---

# Staged Fact Template

Reference shape for entries that land in `.facts.staging`. SPEC authors copy the **Authoring shape** into the "Facts to Stage" section of a Gate/Feature/Integration SPEC. The `bun run facts:stage` CLI converts that into the **Stored shape** (Phase 2 — `scripts/lib/factsStaging.ts`). Both shapes conform to the FACTS Shape A canonical form already used in `.facts`.

## §1 — Authoring Shape (paste into a SPEC's "Facts to Stage" section)

```yaml
- label: "<human-readable, present-tense, falsifiable claim>"
  id: <unique-kebab-case-id>
  command: bun test <test-path>
  tags: [spec, <cluster>, <feature-tag>]
  spec: docs/superpowers/specs/<this-spec-file>.md
```

The author MUST provide all five fields. `bun run facts:stage` will add `staged_at` and `chronology.staged_in_commit` automatically.

## §2 — Stored Shape (what appears in `.facts.staging` after `facts:stage`)

```yaml
- label: "Tier 5 hook protect-facts blocks Bash redirects to .facts"
  id: protect-facts-bash-redirect
  command: bun test tests/tier5/hooks/protect-facts.test.ts
  tags: [spec, tier5, layer-3]
  spec: docs/superpowers/specs/2026-05-25-tier5-agent-integration-design.md
  staged_at: "2026-05-28T10:42:00Z"
  chronology:
    staged_in_commit: pending
```

After the staged-fact commit lands, the `pending` placeholder is overwritten with the commit SHA by `facts:stage` (or, for retroactive stages, by `facts:promote`).

## §3 — Field Rules

| Field | Required | Validator | Rule |
|---|---|---|---|
| `label` | yes | `validateEntry()` | Non-empty. Present-tense, falsifiable claim. No "TODO", no "Should". |
| `id` | yes | `validateEntry()` | Kebab-case, unique across both `.facts` and `.facts.staging`. Re-used IDs are rejected. |
| `command` | yes | `validateEntry()` + `facts:tests` | Shell command that exits 0 iff the claim is true. MUST point at a real file. Bun test commands are conventional. |
| `tags` | yes | `validateEntry()` + `spec-staging-lint` | YAML array form. MUST include `spec`. MUST NOT include `implemented`. Cluster + feature tags are free. |
| `spec` | yes | `validateEntry()` + `spec-staging-lint` | Path to the SPEC that authorized this fact. SPEC's `linked-facts:` array MUST reciprocate. |
| `staged_at` | yes (auto) | `validateEntry()` | ISO 8601 UTC (`YYYY-MM-DDTHH:MM:SSZ`). Set by `facts:stage` from `Date.now()`. |
| `chronology.staged_in_commit` | yes (auto) | `check-staging-chronology` (Phase 5) | `pending` until the commit lands; then the commit SHA. The chronology gate verifies impl commits are not older than their staging commits (no retroactive backfill). |

## §4 — Promotion (Layer 2 → Layer 4)

When the implementer's tests pass:

```bash
bun run facts:promote <id>
```

This script (Phase 2) atomically:

1. Re-runs the `command` locally — if exit ≠ 0, refuses.
2. Removes the entry from `.facts.staging`.
3. Appends the entry to `.facts` with `tags` rewritten from `[spec, ...]` → `[implemented, ...]`.
4. Drops `staged_at` and `chronology` (those were Layer 2 metadata; not Shape A in `.facts`).

The canonical (CI-ratified) version in `.facts` will also receive an evidence block (`bundle_hash`, `promoted_by`, `red_evidence_sha`, `green_evidence_sha`) when the bot promotes it post-merge in Phase 7.

## §5 — What NOT to add

- **No `proposed_by:` field.** Authorship is carried by git blame on the staging commit + the SPEC's `spec-author` frontmatter. Adding it to the entry duplicates and rots.
- **No `priority:`, `effort:`, `owner:` fields.** Facts are claims, not tasks. Use the SPEC's "Tests to Write" table for that.
- **No free-text `notes:` field.** Anything worth saying belongs in the SPEC or in the test file's comments. Notes on facts rot fast.

## §6 — Cross-References

- Frontmatter schema: [SPEC-FRONTMATTER-SCHEMA.md](SPEC-FRONTMATTER-SCHEMA.md) (the `spec:` back-reference must resolve to a doc that conforms).
- Templates that embed this shape: [GATE-SPEC-TEMPLATE.md](GATE-SPEC-TEMPLATE.md), [FEATURE-SPEC-TEMPLATE.md](FEATURE-SPEC-TEMPLATE.md), [INTEGRATION-SPEC-TEMPLATE.md](INTEGRATION-SPEC-TEMPLATE.md) — each has a "Facts to Stage" section that uses the Authoring shape.
- Implementation: `scripts/lib/factsStaging.ts` (`StagedFact`, `validateEntry`, `parseStaging`, `serializeStaging`) — single source of truth for validation.
- CLI surface: `bun run facts:stage` / `bun run facts:promote` / `bun run facts:demote` (Phase 2 — committed in `610affb`).
