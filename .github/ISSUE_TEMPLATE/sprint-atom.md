---
name: Sprint Atom
about: Bounded, atomic unit of development work (spec-first)
title: "[atom] "
labels: spec-needed
---

## Sprint Atom

**WHAT**: <!-- one sentence — what gets built -->

**DONE-WHEN** (acceptance criteria):
- [ ] <!-- specific, testable criterion 1 -->
- [ ] <!-- specific, testable criterion 2 -->
- [ ] Scoped tests pass (`bun test tests/scripts/ tests/tier5/hooks/`)
- [ ] Biome clean on changed files
- [ ] No new TypeScript errors introduced

**OUT-OF-SCOPE** (do NOT touch):
- Do NOT modify <!-- named file/module -->
- Do NOT refactor <!-- existing system -->

**ARCHITECTURE CONSTRAINTS**: Ref `docs/ARCHITECTURE.md` §<!-- section -->
<!-- relevant invariants -->

**HUMAN APPROVAL GATES** (agent STOPS):
- Before: any auth/secret/schema/.facts/CI change — STOP and ask
- After: <!-- milestone --> — STOP and show before continuing

**PROTECTED-ZONE NOTE**: if this atom must touch `.facts`, `.claude/hooks/`,
`promote-facts.yml`, or `tdd-guard`, the PR body MUST include the token
`[approved-invariant-change]` or CI hard-fails.

**PROVIDER ROUTING** (advisory, see `docs/SOLO-DEV-OS.md`):
Claude Code (architecture) · `free-coder` (boilerplate) · Groq (review)

**COMPLEXITY**: S / M / L
