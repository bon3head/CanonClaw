# ROTATION-GUARD SDD EXECUTION FRONTIER (2026-07-06, session e02514ae, 91% freeze)

## ⚡ ADDENDUM (2nd freeze, same session, 90%) — AUDIT DONE, EDITS PARTIALLY APPLIED

Audit happened AFTER the freeze below: Fable subagent audit (3 investigators + verifier)
returned **SHIP-WITH-EDITS** — report `docs/agent-docs/2026-07-06-FABLE-AUDIT.md` (READ IT;
§4 lists all required edits), ledger cluster AUDIT appended, fact
`rotation-guard-preimpl-audit` PROMOTED, commit `51b17d9`.

**Plan edits APPLIED (in working tree, UNCOMMITTED at freeze):**
1. F1 ✅ `LITELLM_LOG: "INFO"` added to proxy-harness spawn env (Task 2).
2. F3 ✅ TEST_POLICY `daily.cap_s: 20 → 5` with comment (Task 2).
3. F2 ✅ `_retry_after_seconds` replaced with 3-tier chain + comment (Task 4).

**Plan edits REMAINING (apply before Task 1 dispatch — exact specs in audit doc §4):**
4. F2-testvalue: Task 6 T2 — mock `Retry-After: "1"` → `"3"` + restructure asserts
   (frozen at ~1.5s proves 3-tier path; recovered after ~3.3s) so the defective and
   correct paths no longer produce identical timing.
5. F4: add `waitForLog(needle, timeoutMs=4000)` poll helper in Task 5 describe (uses
   readLog(gp), 200ms poll, throw on timeout); GATE state-then-assert sequences on it:
   T1 (after strike, before frozen hit-count check), T2 (same), T5 (after both strikes,
   before fail-open call), and REPLACE bare log `expect(...toContain)` asserts in
   T1/T2/T3/T4/T6 with waitForLog. Reason: hooks run on decoupled GLOBAL_LOGGING_WORKER
   queue (utils.py:1197) — no fixed sleep fixes ordering.
6. F6: covered by F4's T2 gate (hit-count-delta + waitForLog).
7. F5: facts tightening — `bun run facts:unstage <id>` then re-stage with tightened
   commands from audit doc §4 for: rotation-guard-native-policies (#3),
   rotation-guard-policy-and-adapter (#4), rotation-guard-production-wired (#6).
   Fact #7 already promoted; its command passes correctly on the real audit line — leave.
8. Commit plan edits + re-staged facts (explicit list) BEFORE Task 1 dispatch.

**NEW DEFERRED WORK (operator goal-message, do NOT act during rotation-guard arc):**
`docs/canonclaw-direction/2026-07-06-ULTIMATE-ORCHESTRATION-VISION-BRAINSTORM-SEED.md`
— little-coder evaluation + two-leg orchestration vision. Future /brainstorming session
reads that seed FIRST. Contains a ready-to-fire little-coder mapper subagent prompt.

**Resume order now:** (1) finish edits 4-8 above → (2) commit → (3) dispatch Task 1 from
§6 below (unchanged) → SDD loop. Audit findings files live in `.superpowers/sdd/audit-*.md`.

**CRITICAL RESUME FACT:** rotation-guard arc is fully specced, planned, facts-staged.
Subagent-Driven Development execution was AT THE STARTING LINE — Task 1 implementer
dispatch composed (verbatim in §6) but NOT yet launched when the freeze fired.
ZERO implementation code exists yet. Resume = launch that dispatch.

## 1. Git state

- HEAD: `0799c0c` chore(rotation-guard): stage six acceptance facts via sanctioned staging script
- Arc commits (this session, in order):
  - `bdba0cc` serve-proof debt closed (previous arc, 100% complete — sambanova/mistral/NIM proven serving, 16/16 FCC wave zero-churn)
  - `28dc006` caveman-init rule files (operator-authorized)
  - `45b769a` council-validated spec v2 + verbatim LiteLLM 1.89.2 reference + validation ledger
  - `9ec9c62` granular TDD implementation plan (10 tasks, complete code)
  - `0799c0c` six staged acceptance facts
- Branch `feature/tier5-agent-integration`, ~226 unpushed. NO PUSH EVER without fresh authorization.

## 2. What exists (read in this order on resume)

1. `docs/superpowers/plans/2026-07-06-rotation-guard-impl.md` — THE plan. 10 tasks,
   complete code every step, Global Constraints header (env traps included).
2. `docs/superpowers/specs/2026-07-06-rotation-guard-design.md` — spec v2 (council-validated).
3. `docs/agent-docs/LITELLM-VERBATIM-ROTATION-REFERENCE.md` — verbatim 1.89.2 evidence
   (hook signatures, re-raise trap, KAME markers/ladders, rejections, abstentions).
4. `2026-07-06-ROTATION-GUARD-VALIDATION-LEDGER.md` — atoms B1-B13 + council M1-M8.
5. `.superpowers/sdd/task-1-brief.md` — Task 1 brief already extracted (235 lines).
6. `.facts.staging` — six staged facts (ids below). Staged via sanctioned script ONLY.

## 3. Operator decisions locked this session

- $10/account OpenRouter unlock: DEFERRED until "further testing succeeds" — the
  rotation-guard e2e gate (plan Task 9) IS that further testing. Remind on completion.
- caveman-init files: committed (authorized).
- Execution mode: operator chose **Subagent-Driven Development** ("1.").
- Factsheet compliance MUST be inside every dispatch context package (operator directive):
  fact id + promote-after-green + never-touch-.facts-directly + scoped-check-only.

## 4. Facts map (task → fact id, implementer promotes after green)

| Plan task | Fact id |
|---|---|
| 1 | rotation-guard-mock-upstream |
| 2 | rotation-guard-harness-baseline |
| 3 | rotation-guard-native-policies |
| 4 | rotation-guard-policy-and-adapter |
| 7 (T1-T8 all green) | rotation-guard-behavior-contract |
| 8 | rotation-guard-production-wired |

Tasks 9-10 have no new fact; Task 9 appends e2e evidence to the ledger (B4/B8 → ✅).

## 5. SDD protocol state

- Skill dir: `/home/justin/.claude/plugins/cache/claude-plugins-official/superpowers/6.1.1/skills/subagent-driven-development/`
- Progress ledger: `.superpowers/sdd/progress.md` (created at freeze, zero tasks complete).
- Per task: record BASE sha → `scripts/task-brief PLAN N` → dispatch implementer
  (template implementer-prompt.md + factsheet block §6 pattern) → on DONE run
  `scripts/review-package BASE HEAD` → dispatch task reviewer (task-reviewer-prompt.md,
  hand it brief+report+diff paths + Global Constraints verbatim from plan) → fix loop
  for Critical/Important → append ledger line → next task.
- Model map (locked): Task 1 haiku (pure transcription); Tasks 2-8 sonnet (env-trap
  debugging headroom); reviewers sonnet; final whole-branch review = most capable
  available model. Task 9 runs INLINE in main session (operator keys, inline env — never
  give keys to a subagent prompt file).
- Task 1 BASE = `0799c0c`.
- Reviewer GLOBAL_CONSTRAINTS block: copy verbatim from plan header §Global Constraints
  PLUS one line: "Fact promotion via `bun run facts:promote <id>` must appear in the
  implementer report; .facts/.facts.staging modified ONLY by the facts scripts."

## 6. FROZEN NEXT ACTION — Task 1 dispatch prompt (launch verbatim)

Agent tool, subagent_type=general-purpose, model=haiku, run_in_background=false,
description="Implement Task 1: mock upstream", prompt:

---
You are implementing Task 1: Mock upstream server (rotation-guard test infrastructure).

## Task Description

Read your task brief first: /home/justin/projects/CanonClaw/.superpowers/sdd/task-1-brief.md
It is your requirements. It contains the COMPLETE code to write (test + implementation) — use it verbatim; this task is transcription plus test verification.

## Context

Repo: /home/justin/projects/CanonClaw (work from this directory). TypeScript/Bun project, tests run with `bun test` (bun:test framework — NOT jest/vitest). This mock server is the enabling instrument for a LiteLLM rotation-guard test suite; later tasks boot a real LiteLLM proxy pointed at it. Nothing depends on it yet — you are creating the first two files in tests/tier5/rotation/.

## Factsheet Compliance (repo law — AGENTIC-CONTRACT)

This task's acceptance fact is already staged in `.facts.staging`:
- id: `rotation-guard-mock-upstream`
- verification command: `bun test tests/tier5/rotation/mock-upstream.test.ts`

Rules:
1. AFTER your tests are green and BEFORE your final report, promote the fact: `bun run facts:promote rotation-guard-mock-upstream` — paste its output in your report. If promotion fails, report DONE_WITH_CONCERNS with the exact error; do NOT retry-hack it.
2. NEVER write/edit `.facts` or `.facts.staging` directly — the facts scripts are the only lawful interface. A protect-facts hook blocks violations; do not fight it.
3. NEVER run bare `facts check` — if you need a check, scope it: `bun run facts:check -- rotation-guard-mock-upstream`.
4. The promote script may itself run the verification command — that is the gate verdict, not an error.

## Repo rules that bind you

- TDD Guard hook is active on Write/Edit: write the TEST file FIRST, run it to see it fail (module not found), THEN write the implementation. The brief's steps are already in this order — follow them exactly.
- Never `git add -A` or `git add .` — stage the explicit file list given in the brief (plus `.facts.staging`/`.facts` IF AND ONLY IF the promote script modified them — check `git status --short` after promoting and stage whatever the script changed).
- Commit message: use exactly the one in the brief. Do NOT add a Co-Authored-By line.
- Do not touch any file outside tests/tier5/rotation/ (except facts files via the sanctioned script per above).
- Before committing, also run `bun test tests/scripts/ tests/tier5/hooks/ 2>&1 | tail -3` and confirm pre-existing suites are still green (record output in your report).

## Before You Begin

If anything in the brief is unclear, ask now.

## Your Job

1. Follow the brief's steps in order (test first, watch red, implement, watch green)
2. Verify existing suites untouched
3. Promote the fact (paste output)
4. Commit exactly as specified
5. Self-review, then report

## Report Format

Write your full report to /home/justin/projects/CanonClaw/.superpowers/sdd/task-1-report.md:
- What you implemented
- TDD Evidence: RED (command + failing output + why expected), GREEN (command + passing output)
- Existing-suite verification output
- Fact promotion output
- Files changed
- Self-review findings

Then report back with ONLY (under 15 lines):
- **Status:** DONE | DONE_WITH_CONCERNS | BLOCKED | NEEDS_CONTEXT
- Commits created (short SHA + subject)
- One-line test summary
- Fact promotion result (one line)
- Concerns, if any
- The report file path
---

For Tasks 2-8: reuse this prompt shape — swap task number, brief/report paths
(`scripts/task-brief PLAN N` prints the path), fact id from §4 map, file-scope line,
and model per §5 map. Task 2+ context line: mention interfaces produced by prior tasks
(each task's brief carries its own Interfaces block already).

## 7. Persona / pillar rebuild (same as prior frontier §2 + additions)

1. Caveman wenyan active (code/commits/security normal). Cavecrew available but operator
   chose SDD general-purpose agents for this arc.
2. Hard invariants: no push; .facts via scripts only; TDD Guard on; no `git add -A`;
   keys NEVER in tracked files/prompts; KAME reference-only; FREE models only.
3. Env traps: PYTHONPATH= prefix; teardown by PID never pkill -f; printf-not-echo for JSON;
   quote `=`-labels; commitlint header ≤120 chars; filter-hook exceptions re-raised by
   router (guard must contain internally).
4. §7 blocker gate: classify DEFECT/CONSTRAINT before acting; two similar denials =
   read the enforcer.
5. Research law: existence-probe before search; retry-once-then-abstain on MCP nulls
   (perplexity abstained ×2 this arc — do not re-ask provider error strings; the
   unclassified-429 observability loop replaces that research).

## 8. Resume protocol

1. Read this file fully. 2. `cat .superpowers/sdd/progress.md` — tasks marked complete
   there are DONE, never re-dispatch. 3. Read plan Global Constraints. 4. Launch §6
   dispatch (or the first task not in the ledger). 5. After each clean review: append
   `Task N: complete (commits <base7>..<head7>, review clean)` to progress ledger.
6. Task 9 needs operator keys re-supplied inline — ask when reached, not before.

---

## ⚡ ADDENDUM 3 (2026-07-07, 90% freeze, session 62c23479→next)

### Git state
- HEAD `fc427b3` feat(rotation-guard): daily classification + deployment filtering (T1/T6 green...)
- Arc commits since freeze-2: 8110af4 (Task 3 native policies, controller-recovered after
  implementer killed by "API Error: 400 organization disabled"), 2e3eaf4 (Task 4 minimal guard),
  04a4a90 (Task 4 fix: loader shape validation), fc427b3 (Task 5 T1/T6).
- Facts: 5/7 promoted (…-preimpl-audit, -mock-upstream, -harness-baseline, -native-policies,
  -policy-and-adapter). Staged: rotation-guard-behavior-contract (after Task 7),
  rotation-guard-production-wired (after Task 8).

### Board (goal ladder M1-M4 in Stop hook; S3+ parked)
- M1: Tasks 1-4 COMPLETE (reviews clean; Task 4 adjudication: TDD Guard CONSTRAINT →
  minimal guard shipped, behavior lands red-first in 5-7). Task 5 implementer DONE
  (fc427b3) — REVIEW PENDING. Tasks 6-8 remain.
- On-disk guard shape (infra/litellm/rotation_guard.py): validated _load_policy (shape checks,
  review-hardened — NEVER regress) + failure hook (inline classify daily/minute, flat
  strikes=1, no retry-after) + filter hook (drops blocked; returns [] when all blocked —
  NO fail-open, REAL gap) + no thaw hook, no server kind, no lock, no escalation.
- Task-5 scope-downs to be forced red-first later: _retry_after_seconds 3-tier chain +
  strike escalation (Task 6 T2/T3 red tests force both); thaw hook + all-blocked fail-open +
  server kind (Task 7 T4/T5/T8 rows — verify plan rows cover; else fix loop before Task 8).

### RESUME PROTOCOL (exact order)
1. Read .superpowers/sdd/progress.md tail (Task 5 entry has full list).
2. Review gate Task 5: review-package 04a4a90 fc427b3 → sonnet reviewer; hand scope-down
   list as adjudication context (same pattern as Task 4 review dispatch). Fix loop
   Critical/Important — all-blocked-[] gap likely Important; adjudicate fold-into-Task-7
   vs immediate fix.
3. CHECK-3 disconnect (blind perplexity_ask): custom guard layer via proxy hooks atop
   router vs forking router logic — MIMICRY/SOUND/IN-BETWEEN to ledger.
4. Task 6 dispatch (brief via scripts/task-brief PLAN 6; T2/T3; sonnet; no fact this task;
   transcription source for scoped-down methods = .superpowers/sdd/task-4-brief.md Step 4;
   guard current shape summary from this addendum into dispatch).
5. Tasks 7-8 per frontier §4-5 (Task 7 promotes rotation-guard-behavior-contract; Task 8
   rotation-guard-production-wired). Task 9 = M2 OPERATOR GATE (keys inline). M3 final
   review: MANDATORY step 0 = full read of "docs/agent-docs/M3 + M4 Documentation & Context
   Research Brief.md" (note: doc says rotation-guard.py; file is rotation_guard.py) +
   tooling preflight (repomix, code-review-graph, graphify). M4 close-out.
- Standing: caveman wenyan main thread; cavecrew for locate/small-edit/diff-review;
  disconnect checks at task boundaries; ledger over context; no push; keys never on disk.
