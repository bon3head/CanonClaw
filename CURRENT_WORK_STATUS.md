# CURRENT WORK STATUS: Tier 5 Agent Integration Framework

**Phase status:** Phases 0–6 COMPLETE. Phase 7 (bot promotion) NEXT.
**Branch:** `feature/tier5-agent-integration` — NOT pushed (~27 commits ahead of origin).
**HEAD:** `94e2827 fix(tier5-phase-5): CI ::error annotations + spec-staging rule 7`
**Tests:** 83 pass / 0 fail across 14 files. tdd-guard `{"guardEnabled":true}`.
**Canonical resume doc:** `SESSION_RESUME_PRIMER.md` (read it first). This file is
the live **deferred-task ledger**.
**Last updated:** 2026-05-29 by Claude Opus 4.8.

> WSL2 (`~/projects/CanonClaw`) is authoritative. Do NOT push without explicit
> authorization. Do NOT touch `.facts`/`.facts.staging` directly.

---

## Resume verification (run first)

```bash
git log --oneline -3
bun test tests/scripts/ tests/tier5/ 2>&1 | tail -4
cat .claude/tdd-guard/data/config.json
```
Expected: HEAD `94e2827`; 83 pass / 0 fail; `{"guardEnabled":true}`.

---

## Completed (this epic)

| Phase | What | Status |
|---|---|---|
| 0–4 | PRD import, L3 hooks, staging ledger, SPEC templates, skill files | ✅ |
| shim | bun:test → tdd-guard reporter | ✅ `55c5f27`,`192c0fa`,`138ed33` |
| 5 | Local lint scripts: 2 ESLint rules + `test-quality:lint`, `spec:lint`, `spec:chronology`, `spec:contextlint`; CI `::error` annotations; spec-staging rule 7 | ✅ `4382fb2`,`7a51fd8`,`e48b3ec`,`efd04d2`,`98be317`,`94e2827` |
| 6 | CI workflows: `spec-staging-lint.yml` + `test-quality-lint.yml` | ✅ `3c78152` |

All four gate commands exit 0 on the real repo.

---

## DEFERRED TASKS (ledger — pick up before/with Phase 7)

1. **Phase 5.9 facts-wrap** — stage `.facts` entries for each lint script
   (`spec:lint`, `spec:chronology`, `spec:contextlint`, `test-quality:lint`) via
   `bun run facts:stage`, then verify. The epic's mandate is that every shipped
   capability has a fact; these scripts don't yet. (AGENTS.md / AGENTIC_CONTRACT.)
2. **contextlint cross-references + unique-ids rules** — `run-contextlint.ts`
   implements only `required-sections` + `no-placeholders`. The other two
   `.contextlintrc.yml` rule categories are not yet enforced (noted in that file).
3. **`.facts.staging` placeholder entry `id: test`** — the real staging file holds
   one placeholder fact (`staged_in_commit: pending`) flagged by the prior forensic
   audit. `spec:lint` now WARNS on its pending chronology. Cleanup must go through
   `bun run facts:demote`/staging scripts — NOT a direct edit (protect-facts +
   invariant A).
4. **proper-tests ESLint rules** — deferred from `test-quality-lint.ts`: they need
   type information (`parserOptions.project`), contradicting "typed-rules off for
   speed" + the sovereign fast-local mandate. Re-add only with typed linting.
5. **Phase 6 path-filter note** — `test-quality-lint.yml` references
   `scripts/test-quality-lint.ts` + `scripts/eslint-rules/**` (the plan's
   `.eslintrc.tier5.cjs` was folded into the runner; do not re-add an eslintrc file).

---

## NEXT: Phase 7 — CI promotion workflow (bot identity) — impl plan line 3539

The HARD trust boundary: `scripts/ci-promote-facts.ts` re-verifies each staged
fact under the CI bot and writes canonical `.facts`; `promote-facts.yml` runs it
post-merge. **Prerequisites:**
- Verify `scripts/lib/evidenceBundle.ts` (`computeBundleHash`) exists before
  writing the bot script (the plan imports it).
- Human-only setup (cannot be automated here): GitHub App + branch rulesets so the
  bot is the only writer of canonical `.facts` on the protected branch.
- Recommended: an independent subagent review of Phases 5+6 first
  (AGENTIC_CONTRACT major-phase gate; user-initiated — do not auto-spawn).
