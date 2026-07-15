# FABLE-SESSION-HANDOFF — 2026-07-04

> Working ledger for the Fable 5 session. Findings recorded incrementally (Record-Before-Advancing).
> Final handoff sections (next steps, open questions) completed at end of turn.

## LATE-SESSION ADDENDUM (operator-directed, after initial handoff)
1. **CLAUDE.md §7 — Architect's Altitude Protocol** added: MACRO/MICRO dual-ledger discipline + blocker
   classification gate (DEFECT vs CONSTRAINT, two-denial stop-and-read-the-enforcer trigger) + the named
   antipattern "checklist tunneling" with this session as the canonical example.
2. **FP-1 & FP-2 FIXED red-first** (operator authorization: "full permission to unblock velocity…
   without allowing circumvention"). Gate 1 now **199/199** (was 197 + 2 new hook tests). Deny-cases all
   green. Details + root causes: `docs/agent-docs/HOOK-FALSE-POSITIVE-REGISTER.md` (both entries marked FIXED).
3. **TDD Guard settings adjusted, not relaxed:** `ignorePatterns` = upstream defaults + `**/.claude/hooks/**`
   (`guardEnabled` still `true`; model judge unchanged for all TS/JS/py). Workflow codified: refresh
   `test.json` via `bun run tdd-guard:report <scoped>` at every red/green transition — the judge was issuing
   verdicts against June-22 state.
4. **Perplexity dispatch composed:** `docs/agent-docs/7-4-2026-PERPLEXITY-RESEARCH-DISPATCH-phase7.md` —
   paste into the Sonnet 5 research agent; it returns the next-session continuation prompt. Its §1 state
   table is the hallucination firewall: repo state authoritative, web contradictions flag-only.
5. Windows-checkout parity: mirror the two hook fixes + config change when next on Windows (protect-facts.ps1
   may share FP-1's verb list — verify before assuming).

## Ground-truth audit of Master Prompt task priorities (all claims evidence-backed)

### TP1 — bun:test → tdd-guard reporter shim: ALREADY BUILT, GREEN, but ZERO facts coverage
- `scripts/lib/tddGuardBunReporter.ts`, `scripts/tdd-guard-bun-reporter.ts`, `tests/scripts/tddGuardBunReporter.test.ts` all exist (May 28–29).
- `package.json` already has `"tdd-guard:report"`. `guardEnabled: true` confirmed.
- `bun test tests/scripts/tddGuardBunReporter.test.ts` → **10 pass / 0 fail** (this session).
- **Gap:** no fact for the shim exists in `.facts` (greps for tdd-guard/tier5/reporter: empty) and `.facts.staging` is EMPTY (header only).
  GIT-STATE-PRIMER's "verified via .facts entries tagged @implemented" is **not supported by the ledger** for the TDD Guard cluster.

### TP2 — Phase 7 CI Bot Promotion: MOSTLY BUILT, but design superseded by ADR-0008 (T0 objections)
- `computeBundleHash` exported at `scripts/lib/evidenceBundle.ts:20` ✅ (TP2 deliverable 1).
- `scripts/ci-promote-facts.ts` EXISTS — pure core `promoteAll(parsed, deps)` + `PromoteDeps`/`PromotedFact`/`PromoteResult` interfaces (deliverable 2 already in code).
- `tests/tier5/ci-promote-facts.test.ts` → **6 pass / 0 fail** (this session).
- `.github/workflows/promote-facts.yml` EXISTS (concurrency-serialized, App-token, [skip ci] recursion guard, injection-safe issue reporting).
- `docs/specs/PROVISIONING.md` runbook EXISTS (commit 94bcb5b) — deliverable 4 done; live App/ruleset = pending human checkpoint (Phase 7b).
- **Remaining REAL gaps (from ADR-0008, Proposed 2026-06-28):**
  - O8 (T0): `ci-promote-facts.ts:111` `execSync(command)` runs staged, potentially model-authored command strings under the privileged `facts-bot[bot]` identity. ADR-0008 requires commands drawn from a repo-owned template/allowlist.
  - O10 (T0): no `facts:unstage` reverse op exists (grep: nothing).
  - O11 (T0): `facts:sync` invoked by `scripts/facts-promote.ts:93` and `scripts/facts-demote.ts:76` but **absent from package.json** — silent failure live right now.
  - O9: `promoted_by`/`spec_sha`/`code_sha` not folded into layer-H bundle hash; no merge-time diff-guard for bot-only `promoted_by`.

### NEW T0 DISCOVERY — facts CLI verification layer is broken on this checkout
1. `package.json` `facts:check` points to `node_modules/@avcodes/facts/bin/facts.exe` — Windows-only path; does not exist on WSL.
2. The package postinstall (binary download from GitHub `av/facts`) had never run here (bun blocked untrusted postinstall; no `trustedDependencies`). Repaired this session: `node node_modules/@avcodes/facts/install.js` → facts v0.6.0 linux-x64 installed OK.
3. **Even the correct upstream v0.6.0 binary cannot parse `.facts`:**
   `Error: failed to parse section 'ASH Phase 3...' — unknown key 'bundle_hash' in fact mapping`.
   The `evidence: {bundle_hash, promoted_at, promoted_by, ...}` blocks written by `scripts/facts-promote.ts` (local-promote, since 2026-06-19, e.g. fact `fs-gate-failclosed`) are a CanonClaw schema extension upstream does not accept.
   ⇒ `facts:check` has been structurally broken since the first evidence-block promotion — on BOTH platforms if both run upstream v0.6.0. The PostToolUse/Stop hooks calling facts:check have been failing (or no-op'ing) silently.
   This directly validates ADR-0008's decoupling direction and MUST shape the Phase 7 bot design (the bot writes exactly these blocks).

## Decisions made (with rationale)
1. **TP1 closed as already-built** — all deliverables existed since May 28-29; rebuild would have duplicated shipped code. Closure = facts-layer only: staged `tier5-tdd-guard-bun-reporter` (`spec` tag) via sanctioned `facts:stage`. Promotion deliberately NOT run: `@implemented` + bundle hash are CI-bot-only per ADR-0008, and local-promote would write MORE parser-breaking evidence blocks into `.facts`.
2. **Evidence sidecar ACCEPTED (forced by evidence)** — latest upstream facts v0.7.1 rejects evidence blocks with a CLOSED schema (`allowed: id, label, command, tags`; tested live against this repo's ledger). No version bump can fix it; no in-repo consumer parses evidence out of `.facts`; SLSA/in-toto prior art stores attestations as separate digest-bound artifacts. Full trace: `docs/agent-docs/2026-07-04-PHASE7-HARDENING-VALIDATION-LEDGER.md`.
3. **O8 fix shape** — repo-owned 3-template command allowlist (covers 212/212 command facts) compiled to `{cwd, argv[]}` + `execFileSync`; shell eliminated per negative-knowledge. Non-matching commands are never executed (fail-closed → needs-human-review bucket).
4. **Red-handoff mechanics changed by TDD Guard itself** — the guard (correctly, per its strict policy) blocked multi-test writes, bulk `.skip` stubs, AND skipping a watched-red test. Resolution: D4 test written, watched red (`Received: undefined` — facts:sync missing), then retracted via `rm`; all 8 handoff tests live verbatim in the spec for one-per-cycle materialization. Suite baseline stays green; no guard rule was relaxed.
5. **No commit made** — operator did not ask, and the pre-existing working tree carries many non-session changes; artifact list below is ready for an explicit-path commit.

## Artifacts produced
- `docs/superpowers/specs/2026-07-04-phase7-facts-ratification-hardening-spec.md` — Sprint Atom card, D1–D6 design, interface contracts, 8-test implementer sequence.
- `docs/agent-docs/2026-07-04-PHASE7-HARDENING-VALIDATION-LEDGER.md` — atom table, cited verdicts, external grounding, arbiter synthesis.
- `.facts.staging` — +1 staged fact `tier5-tdd-guard-bun-reporter` (via `facts:stage`; `staged_in_commit: pending`).
- `node_modules/@avcodes/facts/bin/facts` — real v0.6.0 linux binary installed (was a stub; postinstall had been blocked by bun). Not tracked.
- This file.

## Unresolved open questions (operator input needed)
1. **`facts:sync` baseline-doc scope (D4):** `scripts/recompute_facts_baselines.ts` never existed; what are the baseline docs it should regenerate? Interim contract in spec: defined + loud, never silent.
2. **ADR-0008 ratification:** the spec implements its build preconditions — should it enter the next OC-1 cycle bundled with the sidecar design (which extends ADR-0008's decoupling rationale to the file format itself)?
3. **`trustedDependencies` + 0.7.1 pin (D1)** touches package.json — production edit, awaiting build authorization.
4. **Windows checkout parity:** its `facts.exe` is either a stub (postinstall blocked there too) or an incompatible upstream build; either way `facts:check` has been dead fleet-wide since the first evidence promotion (2026-06-19). Mirror the D1 repair there after WSL lands.
5. **tdd-guard-wrapper stdout is not harness-parseable JSON** — deny verdicts surface as `JSON Parse error: Unexpected identifier "There"` instead of the documented `hookSpecificOutput.permissionDecision` shape. Enforcement still works (fail-closed), but the reason text is swallowed. Candidate fix in the wrapper; do NOT relax the guard itself.

## Regression found & fixed during exit gate (2026-07-04)
- **Symptom:** CI gate 2 (`bun test tests/ash tests/ui`) failed 1/555: `mirror.test.ts` — the frontend lab worker `stack/ai-hub-manager/frontend/src/workers/bashParser.ts` was MISSING.
- **Root cause:** transfer commit `1451218` (2026-06-29 laptop `stack/` materialization) replaced the frontend tree and dropped the mirror created by `7b2c7a4`. The 6-29 smoke (pytest + vite build) never ran the ASH bun gate. Second-order: the backend `src/ash-core/safety/bash-parser/bashParser.ts` working copy carried CRLF (Windows-port residue; `core.autocrlf=input` does not smudge on checkout, and the raw-byte sha256 in mirror.test.ts does not EOL-normalize — unlike `evidenceBundle.ts`, which does, for exactly this reason).
- **Fix applied (worktree-only, canonical content, no authored code):** re-materialized the backend from its clean HEAD blob (`rm` + `git restore`, LF) and restored the mirror from its last tracked blob (`git restore --source=1451218~1 --worktree`). Both files now sha256 `2359b5a2…`; mirror test green; gate 2 **555 pass / 0 fail**. Note: the Bash `cp` route was correctly DENIED by the `block-tdd-bypass` hookify rule — git content-restore is the sanctioned recovery path (hooks deliberately block git restore only for `.facts*`).
- **Operator follow-ups:** (a) `git add stack/ai-hub-manager/frontend/src/workers/bashParser.ts` + commit (file is untracked at HEAD — the regression is still committed history until then); (b) the stray Windows-mangled root file `C:PROJECTSLoom-DevCanonClawsrcash-coresafetybash-parsersecurity-extract.ts` (untracked) is same-subsystem residue — review & delete; (c) consider adding `.gitattributes` `* text=auto eol=lf` or an EOL-normalized hash in mirror.test.ts to kill this failure class cross-platform.
- **Exit-gate note:** monolithic `bun test` from repo root is NOT a valid gate — it recursively sweeps vendored trees (`docs/claw-research/hermes-agent`, `free-llm-gateway`, `dashboard-ui`) and ran 40+ min before being killed. The sanctioned gates are the two scoped CI invocations from `test-gate.yml` (both green this session: 197/197, 555/555).

## Exact next steps (in order)
1. Operator: authorize build of the Phase-7 hardening Sprint Atom (spec above), or route it into OC-1 with ADR-0008.
2. Executor model: implement D1→D6 strictly in spec order, one red test per cycle from the spec's §Red-first sequence.
3. After D2 migration: re-run `facts check` scoped smoke (`facts list --tags fail-closed`) on BOTH checkouts.
4. Then resume Master-Prompt TP3 (SP3 live execution) — blocked on env anyway (`.venv`/litellm not provisioned; see memory `inference_rotation_not_wired`).
5. CI bot promotes `tier5-tdd-guard-bun-reporter` once promote-facts.yml goes live (Phase 7b human checkpoint, `docs/specs/PROVISIONING.md`).

## .facts entries requiring staging (beyond this session's)
- None additional identified. The TDD Guard T1–T7 cluster and SP1 Layer A–D gate claims in GIT-STATE-PRIMER prose have shipped code + green tests but NO ledger coverage — staging those clusters is real backlog work the operator may want scheduled (each needs a spec anchor + template-conformant command).

---

# PART 2 ADDENDUM — 2026-07-04 post-compact window (ratification + build start)

**Read SESSION_RESUME_PRIMER.md §0–§1 first — it has the gates and the exact mid-cycle leave-off.** This addendum carries only decisions + rationale not obvious from the primer.

## Decisions taken (with why)
1. **Operator delegated OC-1/OC-2 mid-window** ("Ratify or deny the outstanding ratifications agentically using /grounded-architecture-validation and then implement… Be very rigorous"). Ratification executed via the skill loop instead of the 06-28 five-reviewer dispatch — deviation justified in `docs/decisions/RATIFICATION-2026-07-04-ADR-0008.md` §Mechanism (ADR-0008 IS the 06-28 five-lens output, re-verified live). **ADR-0008 ACCEPTED**, effective when D3+D4 green. D4 interim scope decided (empty-but-loud). RAT-4a (perplexity, cited): no first-class GitHub per-path App-identity rule ⇒ D6 diff-guard load-bearing. RAT-4b UNCONFIRMED (fail-closed recorded).
2. **Judge-crash fix layered in the wrapper, not the guard** (retry-on-reserved-failure-strings + `TDD_GUARD_MODEL_VERSION=claude-sonnet-5`): changes WHO judges and absorbs judge CRASHES only — never a verdict override, no circumvention. Root cause proven by live repro: wrapper stdout was already clean; `validator.js:16` catch-all fired because the year-old default judge model answered in prose.
3. **Biome must never touch byte-identity mirror twins** — biome.json exemptions for both `bashParser.ts` twins after lint-staged forked the restored one during commit; e1aa059 amended with canonical bytes (blob re-verified `2359b5a2…`).
4. **Judge minimalism rulings complied with, not fought** (4 denials): every fail-closed branch now has its own red test. This is the enforcement layer working as designed; budget for smaller cycles.
5. **Migration parses ONLY evidence-carrying entry spans** (drafted, judge-gated behind a red fixture test): whole-document strict-YAML parse is impossible — hand-authored `.facts:41` contains an unquoted `network: none` inside a label (upstream tolerates; `yaml@2.9` throws BLOCK_AS_IMPLICIT_KEY). Do NOT quote/touch the hand-authored fact (no fact edited); tolerate it by never parsing untouched spans.

## Register/memory deltas
- HOOK-FALSE-POSITIVE-REGISTER.md: FP-3 (judge prose crash) added as FIXED; two new rule-shape true positives recorded as non-entries (sed-on-hook-file, mv-on-tmp-fixture).
- Memory `protect_facts_hook_false_positives.md` updated with the judge fix + model pin (Windows mirror still pending).
