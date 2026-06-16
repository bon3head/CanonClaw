# Tier 5 Agent Integration — Operational Guide

The Tier 5 GoldenClaw framework turns `.facts` from an informational ledger into a
**procedurally-enforced** one: at the merge gate it is impossible for an `@implemented` fact to be a
lying claim. This guide is the day-to-day operator manual. Architecture lives in
`docs/specs/TIER5_EXECUTION_SPEC.md`; design rationale in
`docs/superpowers/specs/2026-05-25-tier5-agent-integration-design.md`.

## The four layers (soft for velocity, hard for integrity)

| Layer | What | Trust |
|---|---|---|
| 1 — Authoring | SPEC templates, OpenSpec change artifacts, skill files | input |
| 2 — Ledger pipeline | `.facts.staging`, `facts:stage/promote/demote`, `scripts/lib/*` | scripted |
| 3 — Local enforcement | `.claude/hooks/*` (protect-facts keel, tdd-guard wrapper, …) | **soft, bypassable** |
| 4 — CI integrity | `spec-staging-lint` + `test-quality-lint` (PR) → merge → `promote-facts` (bot) | **HARD boundary** |

Only **Layer 4** is trusted by the merge gate. The `facts-bot` GitHub App is the only identity that
writes canonical `.facts` on the protected branch. Everything below it is advisory.

## Daily workflow (the grounded OpenSpec ↔ .facts lifecycle)

```
/opsx:propose <change>     → openspec/changes/<change>/{proposal,design,specs,tasks}.md
                             (config.yaml mandates a `bun run facts:stage --spec …/specs/<x>.md`
                              sub-task per capability)
/opsx:apply                → implement; facts:stage writes .facts.staging (tag: spec, --spec back-ref)
local TDD + facts:promote  → .facts.staging → .facts (tag spec→implemented, promoted_by: local-promote)
/opsx:verify  <change>     → LOCAL gate: openspec validate --strict + facts:check --tags <cluster>
                             + bun test. Mutates nothing canonical; authorizes archive.
PR → pre-merge CI          → spec-staging-lint + test-quality-lint
merge → promote-facts.yml  → ci-promote-facts.ts re-verifies each staged fact under facts-bot[bot]
                             and rewrites .facts with an evidence block ("CI-ratified" state)
/opsx:archive <change>     → delta specs → openspec/specs/; change → openspec/changes/archive/
```

**Verify ≠ ratify.** `/opsx:verify` is a CanonClaw-local pre-archive gate
(`.claude/commands/opsx/verify.md`). "CI ratification" is the post-merge bot rewriting the entry with
`promoted_by: facts-bot[bot]` — that evidence-block state is what "CI-ratified" means; it is **not** a
literal tag. The literal lifecycle is `@spec → @implemented`. `.facts.staging`, evidence blocks, and
`promoted_by` are CanonClaw's Tier-2 layer over the `@avcodes/facts` CLI (which has no native staging).

## One-command setup / verification

```bash
bun run tier5:install   # installs deps, checks required files, smoke-tests the live gates
```

Smoke gates are the runnable ones on this branch: `spec:lint`, `spec:chronology`, `spec:contextlint`,
`test-quality:lint`, and `bun test tests/tier5/`. (It deliberately does NOT run `facts:check` — that is
wired to the Windows `facts.exe` and is brittle on Linux — nor `facts:tests`, which is absent here.)

## Hotfix bypass (audited)

For a genuine production hotfix that must skip strict TDD, put `[skip-tdd]` as the first line of the
commit message. `.git/hooks/commit-msg` → `commit-msg-hotfix-audit.sh` appends an entry to
`HOTFIX_LOG.md` (author + files + rationale) and auto-stages it. Never use `--no-verify`.

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| Write/Edit blocked by tdd-guard | No failing test in `test.json` | Run `bun run tdd-guard:report <test>` to record a RED first |
| `/opsx:verify` red | A local gate failed | Read the gate table; fix the 🔴 (validate / facts / tests). Not CI ratification. |
| `promote-facts` opened a `needs-attention` issue | A staged fact's command failed CI re-verification | Fix the code/test on a new PR; the fact stays staged until it passes |
| Duplicate `@implemented` entry | (should be impossible) | The bot is idempotent — it skips ids already in `.facts`; report if seen |
| `spec-staging-lint` rejects an entry | `implemented` tag in staging, missing `spec:` back-ref, or chronology backfill | Use `facts:stage` correctly; the `--spec` file must exist |

## Bot key rotation

If `FACTS_BOT_PRIVATE_KEY` leaks: revoke the App's key, generate a new one, update the repo secret. No
code change. See `docs/specs/PROVISIONING.md` for the full GitHub App + ruleset setup.

## Success metric (GA criterion)

Per CLAUDE.md §8.J: over 30 consecutive PRs, zero `@implemented` facts whose command (a) points at a
non-existent file, (b) is a trivially-passing assertion caught by `test-quality-lint`, or (c) was
promoted by an identity other than `facts-bot[bot]`. Tier 5 is GA when that holds.

## See also

- `docs/specs/TIER5_EXECUTION_SPEC.md` — phase sequencing + adherence checks
- `docs/specs/PROVISIONING.md` — the human GitHub App + ruleset checkpoint
- `docs/prompts-and-agent-specs/OPENSPEC_FACTS_INTEGRATION.md` — the authoritative bridge
- `AGENTIC_CONTRACT.md` — per-phase loop + the categorical-superiority E2E gate
