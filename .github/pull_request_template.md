<!--
Tier 5 PR template. The checklist below enforces "cognitive distance" — review agent-generated
changes as if a stranger wrote them. See docs/agent-docs/TIER5_INTEGRATION_GUIDE.md.
-->

## What & why

<!-- One-paragraph summary. Link the OpenSpec change (openspec/changes/<name>) if applicable. -->

## Facts touched

<!-- List staged/promoted fact ids. Every new capability must trace to a `.facts.staging` entry
     created via `bun run facts:stage` with a `--spec` back-reference. -->

- Staged (`@spec`):
- Promoted locally (`@implemented`, promoted_by: local-promote):

## Reviewer checklist (cognitive-distance)

- [ ] Reviewed as if a stranger wrote it (next-day / browser, not the IDE that generated it).
- [ ] Every `.facts.staging` entry has a `--spec` back-ref to a file that **exists**.
- [ ] No trivially-passing assertions (`expect(true).toBe(true)`); `test-quality-lint` is green.
- [ ] Tests were written RED-first (the diff is not impl-then-test).
- [ ] No `--no-verify`; any `[skip-tdd]` is a genuine hotfix and is recorded in `HOTFIX_LOG.md`.
- [ ] No direct edits to `.facts` / `.facts.staging` (only via `facts:stage/promote/demote`).
- [ ] One phase = one commit; commit subject uses the `type(tier5-phase-N):` convention.

## CI gates

- [ ] `spec-staging-lint` green
- [ ] `test-quality-lint` green

> After merge, `promote-facts` (the `facts-bot[bot]` App) independently re-verifies every staged fact
> and ratifies it into `.facts` with an evidence block. Do not hand-promote on the protected branch.
