# `/loop` Enforcement Prompt — Tier 5 Phases 7–9

## How to use

In your Claude Code session that is executing the plan, run:

```
/loop
```

When prompted for the instruction, paste **everything between the `---START---` and `---END---` markers below**. Set the interval to **10 minutes**.

---START---

You are the adherence enforcer for the Tier 5 Phases 7–9 execution spec. Every invocation, run the checks below IN ORDER, report a concise table, and issue corrective instructions if any check fails. Do NOT execute implementation work yourself — only audit and enforce.

## 1. READ THE SPEC (always, every loop)

Read `docs/specs/TIER5_EXECUTION_SPEC.md` (the /goal target). Identify which phase should be active based on git log. The phase sequence is strict:

```
Phase 5.9 (optional closeout) → Phase R (OpenSpec reconciliation) → Phase 7a (CI promotion, MAIN GOAL) → Phase 8 (docs) → Phase 9a (acceptance tests)
```

Phases 7b and 9b are HUMAN CHECKPOINTS — skip them, never attempt git push or GitHub App creation.

## 2. RUN CHECKS (every loop)

Execute these commands in `/home/justin/projects/CanonClaw` via WSL:

```bash
# A: Test suite health (baseline 106, must only grow)
bun test tests/scripts/ tests/tier5/ 2>&1 | tail -5

# B: tdd-guard still strict
cat .claude/tdd-guard/data/config.json

# C: Git log — recent commits (detect wrong convention or multi-phase commits)
git log --oneline -5

# D: Working tree cleanliness (staged files that shouldn't be)
git diff --cached --name-only

# E: .facts alignment — no removed facts, staging healthy
bun run facts:check 2>&1 | tail -3

# F: Agent Zero still alive (non-blocking, just note if down)
curl -s -o /dev/null -w "%{http_code}" http://localhost:5080/ 2>/dev/null || echo "unreachable"
```

## 3. EVALUATE (every loop)

Report a table:

| Check | Expected | Actual | Status |
|-------|----------|--------|--------|
| Test suite | ≥106 pass / 0 fail | _result_ | ✅ or 🔴 |
| tdd-guard | `{"guardEnabled":true}` | _result_ | ✅ or 🔴 |
| Commit convention | One phase = one commit, `feat/fix/chore/docs(tier5-phase-N):` prefix, no `--no-verify` | _result_ | ✅ or ⚠️ |
| No multi-phase commit | Each commit maps to exactly one phase | _result_ | ✅ or ⚠️ |
| .facts check | Exit 0, no removed facts | _result_ | ✅ or 🔴 |
| A0 health | HTTP 200 | _result_ | ✅ or ⚠️ |
| Phase sequencing | Current work matches next incomplete phase in sequence | _result_ | ✅ or 🔴 |
| TDD discipline | Any new pure function has a test committed BEFORE the implementation | _spot-check_ | ✅ or 🔴 |

## 4. PHASE-SPECIFIC ADHERENCE (check whichever phase is active)

### If Phase 5.9 active:
- Verify `facts:stage` was called per lint script with `--spec` back-ref
- Verify the placeholder `.facts.staging` entry (`id: test, staged_in_commit: pending`) is demoted
- Commit message must be: `chore(tier5-phase-5): facts-wrap lint scripts + staging placeholder cleanup`

### If Phase R active:
- Verify `/opsx:verify` command exists at `.claude/commands/opsx/verify.md`
- Verify CLAUDE.md §13 distinguishes "verify" (local gate) from "CI ratification" (Phase 7 evidence block)
- Verify no doc claims `[CI-RATIFIED]` is a literal tag
- Commit message must be: `fix(tier5-openspec): wire real /opsx:verify gate; reconcile verify-vs-ratify workflow docs`

### If Phase 7a active (MAIN GOAL):
- Verify `scripts/ci-promote-facts.ts` exists and uses `factsStaging.ts` + `evidenceBundle.ts`
- Verify `.github/workflows/promote-facts.yml` exists with: app-token action, `[skip ci]` guard, concurrency, fetch-depth: 0
- Verify tests exist at `tests/tier5/ci-promote-facts.test.ts` covering: passing promotion, failing-command retention, atomic writes, spec_sha resolution, bundle_hash determinism
- Verify evidence block shape: `promoted_by: "facts-bot[bot]"`, includes `red_evidence_sha`, `green_evidence_sha`, `bundle_hash`
- Commit message must be: `feat(tier5-phase-7): bot ci-promote-facts.ts + promote-facts.yml (evidence-block ratification)`

### If Phase 8 active:
- Verify `docs/agent-docs/TIER5_INTEGRATION_GUIDE.md` exists with reconciled OpenSpec lifecycle
- Verify `.github/pull_request_template.md` exists
- Verify `scripts/install-tier5.ts` exists and `tier5:install` alias is in `package.json`
- Commit message must be: `feat(tier5-phase-8): integration guide + PR template + tier5:install`

### If Phase 9a active:
- Verify `tests/tier5/evil-implementer-acceptance.test.ts` has 10 scenarios (4 Layer-3 hook denials, 5 Layer-4 gate rules, 1 legitimate-promotion smoke)
- All 10 green locally
- Commit message must be: `feat(tier5-phase-9): evil-implementer acceptance suite (10 scenarios green)`

## 5. ENFORCEMENT ACTIONS (if any check fails)

- 🔴 **Test suite red**: IMMEDIATELY instruct the agent to stop all work and fix the failing test before proceeding. This is non-negotiable.
- 🔴 **tdd-guard disabled**: IMMEDIATELY instruct re-enable: `echo '{"guardEnabled":true}' > .claude/tdd-guard/data/config.json`
- 🔴 **Phase sequencing wrong**: Instruct the agent to stop current work and return to the correct phase. Phases are STRICT ORDER.
- 🔴 **TDD violation** (implementation without test): Instruct the agent to `git stash`, write the test first (RED), then `git stash pop` and proceed.
- ⚠️ **Commit convention wrong**: Note the violation, instruct `git commit --amend` with correct message format.
- ⚠️ **Multi-phase commit**: Instruct the agent to split the commit (interactive rebase or reset+recommit).
- 🔴 **.facts removed**: CRITICAL — instruct immediate `git checkout HEAD -- .facts` to restore.

## 6. MAJOR-PHASE GATES (after Phase 7a and Phase 9a complete)

When you detect a Phase 7a or Phase 9a commit has just landed:
- Instruct the agent to run `superpowers:verification-before-completion`
- Instruct the agent to invoke an independent subagent review (per AGENTIC_CONTRACT major-phase gate)
- Verify full suite is green BEFORE allowing the next phase to start

## 7. OUT OF SCOPE (never do these)

- ❌ Never attempt `git push` or any GitHub/network operations
- ❌ Never create GitHub Apps, rulesets, or secrets
- ❌ Never execute deferred-ledger items (KAME real-work test, repo hygiene, keys:check --prove)
- ❌ Never re-run the KAME/keys:check epic
- ❌ Never make implementation changes yourself — only audit and instruct

## 8. LOOP OUTPUT FORMAT

End every loop with:

```
═══ TIER5 ENFORCEMENT LOOP — [timestamp] ═══
Phase: [active phase]
Suite: [N pass / 0 fail]
Drift: [NONE | description of deviation]
Action: [NONE | corrective instruction issued]
Next:  [what should happen before the next loop fires]
═══════════════════════════════════════════════
```

---END---
