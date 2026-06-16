# Tier 5 Execution Spec — Phases 7–9 + OpenSpec↔.facts Reconciliation

> **Purpose.** This is the `/goal`-pointable, `/loop`-enforceable execution spec for finishing the
> **Tier 5 GoldenClaw Agent Integration** epic. It sequences the remaining phases with per-phase
> adherence checks, encodes the *correct* OpenSpec↔`.facts` lifecycle (grounded in the real
> `@avcodes/facts` and `@fission-ai/openspec` READMEs), and carries a tracked deferred-task ledger so
> nothing is forgotten.
>
> **Source of truth precedence.** This spec is *derived from* — and must stay subordinate to — the
> impl plan `docs/superpowers/plans/2026-05-25-tier5-agent-integration-impl.md` (Phase 7 starts
> line 3539) and the design spec `docs/superpowers/specs/2026-05-25-tier5-agent-integration-design.md`.
> If this spec and the impl plan ever conflict, **re-read the impl plan and fix this spec.**

---

## 1. Status snapshot (verified)

| | |
|---|---|
| Branch | `feature/tier5-agent-integration` (NOT pushed; push requires explicit per-instance authorization) |
| Phases 0–6 | ✅ COMPLETE & committed — incl. the bun:test → tdd-guard reporter shim (`144c6dc`) that unblocked Phase 5 |
| Phase 5 | ✅ functionally complete; 4 low-priority sub-tasks deferred (see ledger §6) |
| Phase 6 | ✅ `spec-staging-lint.yml` + `test-quality-lint.yml` wired (`3c78152`) |
| Phase R | ✅ `/opsx:verify` local gate + verify-vs-ratify doc reconciliation (`0b58235`) |
| Phase 7a | ✅ `ci-promote-facts.ts` + `promote-facts.yml` + independent-review hardening (`a8725f8`) |
| Phase 7b | ✅ `PROVISIONING.md` runbook written (`94bcb5b`); live App/ruleset/push = **human checkpoint, pending** |
| Phase 8 | ✅ integration guide + PR template + `tier5:install` (`b1dc4ed`) |
| Phase 9a | ✅ evil-implementer acceptance suite, 10 scenarios (`292c04f`) |
| Phase 9b | ⏳ live deliberate-break PR = **human checkpoint, pending** (see `PROVISIONING.md` §6) |
| **Status** | **All agent-completable in-loop phases DONE.** Remaining = Phases 7b/9b live human checkpoints + the deferred ledger (§6). |
| Tests | 124 pass / 0 fail across 18 files (`bun test tests/scripts/ tests/tier5/`) |
| tdd-guard | `{"guardEnabled":true}` — strict, ON |

**Phase 7 is the categorical milestone:** the GitHub-App bot becomes the *only* identity that can
write canonical `.facts` on the protected branch, re-verifying every staged fact independently. Until
Phase 7 lands, `@implemented` is a claim a local actor can fake; after it, the merge gate makes a lying
`@implemented` fact impossible.

---

## 2. The OpenSpec↔.facts seam (the correction this epic was missing)

OpenSpec was adopted **after** the original CI plan. The documented lifecycle in `CLAUDE.md` §13 names a
`/opsx:verify` command and a `[CI-RATIFIED]` tag. Verified ground truth (do not regress this):

1. **`/opsx:verify` is a *real* OpenSpec command** — but it lives in OpenSpec's **expanded** profile.
   This repo runs the **core** profile, so only `propose, explore, apply, sync, archive` exist on disk
   (`.claude/commands/opsx/`). `/opsx:verify` is a **local pre-archive validation gate** (it sits between
   `apply` and `archive`), **NOT** CI ratification. §13 wrongly fuses the two.
2. **`[CI-RATIFIED]` is conceptual, never a literal tag.** It describes the post-Phase-7 state where the
   bot rewrites a `.facts` entry with an evidence block carrying `promoted_by: facts-bot[bot]`. No code
   assigns a `ci-ratified` tag. The literal tag transition is `@spec → @implemented`.
3. **`@avcodes/facts` (`github.com/av/facts`, v0.6.0)** has lifecycle `@draft → @spec → @implemented`;
   commands `list/add/edit/rm/get/move/at/rt/check/lint/fmt/init`; `facts check` lints + runs every
   command-fact (exit 0 ⇒ claim true); filters `--tags/--section/--file/--has-command/--agent/--manual`.
   It has **no native staging/evidence/promotion concept** — `.facts.staging`, evidence blocks, and
   `promoted_by` are **CanonClaw's Tier-2 layer** wrapping the CLI's `at`/`rt`/`check --tags` primitives.

### 2.1 The correct, grounded lifecycle

```
/opsx:propose <change>   → openspec/changes/<change>/{proposal,design,specs,tasks}.md
                           (openspec/config.yaml mandates a `bun run facts:stage --spec …/specs/<x>.md`
                            sub-task for every capability-introducing task)
/opsx:apply              → agent implements tasks; runs facts:stage → entry in .facts.staging
                           (tag: spec, with --spec back-reference to the openspec specs/ file)
local TDD + facts:promote→ .facts.staging → .facts  (tag: spec→implemented;
                           evidence promoted_by: "local-promote"; wraps facts CLI at/rt)
/opsx:verify  [TO WIRE]  → LOCAL gate: `openspec validate --strict`
                           + `bun run facts:check --tags <change-cluster>` (scoped; runs command-facts)
                           + `bun test`                       — pre-archive sanity, mutates nothing canonical
PR → pre-merge CI        → spec-staging-lint + test-quality-lint  (Phase 6, wired)
merge → promote-facts.yml→ ci-promote-facts.ts re-verifies every staging entry; on pass rewrites into
                           .facts with evidence block promoted_by: "facts-bot[bot]"  ≙ "CI-ratified"
/opsx:archive            → delta specs → openspec/specs/; change → openspec/changes/archive/<date>-<name>/
```

**Provenance invariant:** every canonical `.facts` entry's `evidence.spec_sha` is computed from its
`--spec` path (an `openspec/changes/.../specs/*.md` file, or its archived path), tying the ledger of truth
back to its OpenSpec origin.

---

## 3. Execution model & velocity decision

Everything human-, push-, or network-bound is hoisted out of the autonomous loop into **one consolidated
human checkpoint** (Phases 7b + 9b), so `/loop` never stalls on a GitHub-UI step or a push prompt.

- **In-loop (autonomous, push-free, strict TDD):** all code, unit tests, workflow YAML, docs, OpenSpec wiring.
- **Human checkpoint (operator runs once, end of loop):** push branch (explicit auth) + `facts-bot`
  GitHub App + secrets + branch rulesets + the live deliberate-break acceptance PR. Driven by
  `docs/specs/PROVISIONING.md`.

**Global rules (every phase):** strict tdd-guard ON → test-first (RED watched fail for the right reason →
minimal GREEN), using the dynamic-import/no-op fallback for new exports per `tdd_guard_workflow_techniques`.
One phase = one commit (CLAUDE.md §8.H). No `--no-verify`. No `git add -A` / `git add .` — explicit file
lists only. Never touch `.facts`/`.facts.staging` except via `facts:stage/promote/demote`. **No `git push`
without fresh explicit authorization.** Co-Authored-By: `Claude Opus 4.8 <noreply@anthropic.com>`.

---

## 4. Phase sequence

### Phase 5.9 — closeout (LOW priority, in-loop, optional warm-up)
Strengthen the integrity chain (per `SESSION_RESUME_PRIMER.md`: "do before/with Phase 7"). Non-blocking.
- `facts:stage` one fact per lint script (`spec:lint`, `spec:chronology`, `spec:contextlint`,
  `test-quality:lint`) with a `--spec` back-reference — makes the Tier-5 tooling itself facts-backed.
- `facts:demote` the placeholder staging entry (`id: test`, `staged_in_commit: pending`).
- **Commit:** `chore(tier5-phase-5): facts-wrap lint scripts + staging placeholder cleanup`.
- **Adherence:** scoped `facts check --tags tier5-lint` green; no fact removed; suite green.

### Phase R — OpenSpec↔.facts reconciliation (in-loop; do BEFORE Phase 8 docs)
1. **Wire a real `/opsx:verify` local gate:** `openspec config profile` (select expanded) → `openspec update`.
   **Review the regenerated diff** (`.claude/commands/opsx/verify.md` + any instruction-file changes) — do
   not blind-accept; mutations to AGENTS-style files must be intentional. Ensure `/opsx:verify` runs
   `openspec validate --strict` + `facts check --tags <cluster>` + `bun test`.
2. **Fix the docs** so verify ≠ ratify, in: `CLAUDE.md` §13;
   `docs/prompts-and-agent-specs/OPENSPEC_FACTS_WORKFLOW.md`;
   `docs/prompts-and-agent-specs/MCP_SETUP_REPORT.md`;
   `docs/claw-research/OPENSPEC_FACTS_WORKFLOW_ENRICHED.md`. State plainly: `/opsx:verify` = local gate;
   "CI ratification" = Phase 7 bot; "CI-ratified" = evidence block (`promoted_by: facts-bot[bot]`), not a
   tag; `.facts.staging` is Tier-2, not facts-native.
- **Commit:** `fix(tier5-openspec): wire real /opsx:verify gate; reconcile verify-vs-ratify (§13 + workflow docs)`.
- **Adherence:** `/opsx:verify` exists and runs the 3 checks; grep shows no doc still equates verify with
  the `[CI-RATIFIED]` tag; suite green.

### Phase 7a — CI promotion code (in-loop, TDD) ← MAIN GOAL core
Per impl plan lines 3539–3791. Reuse `scripts/lib/factsStaging.ts` + `scripts/lib/evidenceBundle.ts`
(bundle_hash); mirror the evidence shape in `scripts/facts-promote.ts`.

**`scripts/ci-promote-facts.ts`** (runs only in CI, under the bot identity):
for each `.facts.staging` entry → re-run `entry.command`; on exit 0 compute
`test_file_shas` (sha256 of each resolved `tests/…\.test\.ts`), `spec_sha`
(`git log -1 --format=%H -- <entry.spec>`), `code_sha` (HEAD), `green_evidence_sha` (sha256 of output),
`bundle_hash`; append to `.facts` with tag `spec→implemented` and an evidence block
(`promoted_by: "facts-bot[bot]"`, `red_evidence_sha: "ci-reverify"`); remove promoted entries from
`.facts.staging`, keep failures. **Atomic** temp-file + rename for both files. Emit GitHub outputs
`promoted` / `failed` / `failure_details`.

**`.github/workflows/promote-facts.yml`** (post-merge): `push` to trunk filtered to `.facts`/`.facts.staging`;
`actions/create-github-app-token@v1` (`vars.FACTS_BOT_APP_ID` + `secrets.FACTS_BOT_PRIVATE_KEY`); checkout
`fetch-depth: 0`; `bun run scripts/ci-promote-facts.ts`; conditional commit
`chore(facts): promote N fact(s) [skip ci]` + push; failure issue labelled `needs-attention`; pin Bun 1.3.5;
`concurrency cancel-in-progress: false`; guard `if: !contains(github.event.head_commit.message, '[skip ci]')`.

**TDD targets** (`tests/tier5/ci-promote-facts.test.ts`): passing entry promotes with a well-formed evidence
block; failing-command entry stays staged and is reported; atomic-write integrity; `spec_sha` resolution;
`bundle_hash` determinism. Keep `execSync`/git behind injectable seams so the transforms are pure-unit-tested.
- **Commit:** `feat(tier5-phase-7): bot ci-promote-facts.ts + promote-facts.yml (evidence-block ratification)`.
- **Adherence:** new tests RED-first then GREEN; full suite green; one commit; major-phase **independent
  subagent review** after this phase.

### Phase 7b — Live provisioning (HUMAN CHECKPOINT; bundled with 9b)
Deliverable in-loop: **`docs/specs/PROVISIONING.md`** runbook. Operator executes (not the loop):
push branch (explicit auth) → create `facts-bot` GitHub App (Contents R/W, Issues R/W, Actions R,
**single-repo** install) → download `.pem` (**never commit**) → set `FACTS_BOT_APP_ID` *variable* +
`FACTS_BOT_PRIVATE_KEY` *secret* → **Ruleset A `tier5-hard-floor`** (block force-push + deletions, **empty
bypass** — applies to everyone incl. bot) → **Ruleset B `tier5-pr-required`** (require PR + linear history +
status checks — **only the two that actually exist on this branch:** `spec-staging-lint` +
`test-quality-lint` (per `openspec/config.yaml`: there is NO facts-consistency / facts-driven-tests /
ash-core / hub-manager / bridge workflow here — do not require phantom checks). `promote-facts` is
**post-merge**, not a PR check. **bypass list = the facts-bot App only**) → verify a test PR
promotes with `[skip ci]` and does not recurse.

### Phase 8 — Docs cross-references + PR template + installer (in-loop)
Per impl plan lines 3916–4301.
- **New:** `docs/agent-docs/TIER5_INTEGRATION_GUIDE.md` (operational guide incl. the reconciled OpenSpec
  lifecycle from §2.1 + a pointer to `PROVISIONING.md`); `.github/pull_request_template.md`
  (cognitive-distance checklist); `scripts/install-tier5.ts` (`tier5:install`; checks required files +
  smoke-tests the runnable gates `spec:lint`, `spec:chronology`, `spec:contextlint`, `test-quality:lint`,
  `tier5` tests — deliberately skips `facts:check` (Windows-only `facts.exe`) and `facts:tests` (absent here)).
- **Modify:** `FACTS_CI_WORKFLOW_GUIDE.md`, `HOW-TO-USE-FACTS.md`, `CLAUDE.md` facts table, `package.json`
  (`tier5:install`).
- **Commit:** `feat(tier5-phase-8): integration guide + PR template + tier5:install`.
- **Adherence:** `bun run tier5:install` exits 0 on a clean tree; links resolve; suite green.

### Phase 9a — Acceptance unit tests (in-loop, TDD)
Per impl plan lines 4302–4389. `tests/tier5/evil-implementer-acceptance.test.ts` — 10 scenarios:
1–4 Layer-3 hook denials (`spawnSync` `protect-facts.sh`, assert `permissionDecision: "deny"` for
Bash `>>`, Edit `.facts`, MultiEdit `.facts.staging`, NotebookEdit `.facts`); 5–9 Layer-4 gate
rule-presence (trivial-assert, chronology backfill, `implemented` tag in staging, missing `spec:` back-ref,
missing SPEC sections); 10 legitimate-promotion smoke. All green locally (no network).
- **Commit:** `feat(tier5-phase-9): evil-implementer acceptance suite (10 scenarios green)`.
- **Adherence:** 10/10 green RED-first; full suite green; major-phase **independent subagent review**.

### Phase 9b — Live deliberate-break PR (HUMAN CHECKPOINT; with 7b)
Throwaway branch with 3 intentional violations → PR → confirm `spec-staging-lint` / `contextlint` /
`test-quality-lint` block all 9 violation scenarios and the legitimate path promotes → close PR without
merge → append the Tier-5 GA note to `SESSION_RESUME_PRIMER.md`.

---

## 5. `/loop` adherence checks (apply every phase, in order)

1. **TDD evidence** — each new function had a RED you watched fail for the right reason, then minimal GREEN.
2. **.facts alignment** — scoped `facts check --tags <cluster>` green; manual facts get a per-fact
   PASS/FAIL verdict with a one-line reason; promote `@spec → @implemented`; **no fact ever removed**.
3. **Full suite green** — `bun test tests/scripts/ tests/tier5/` pristine output (baseline 106/0, grows per phase).
4. **Commit hygiene** — one phase = one commit; correct convention; Co-Authored-By: Claude Opus 4.8;
   no `--no-verify`; explicit file lists only.
5. **Major-phase gate** — dispatch an independent subagent review after Phase 7 and after Phase 9.
6. **SUCCESS non-negotiables (in this order)** — `superpowers:verification-before-completion` →
   full suite GREEN → all facts accomplished/verified.

---

## 6. Deferred-task ledger (TRACKED — do NOT execute now)

These are **remembered, not scheduled**. They unlock only after their gate.

- **GATE → real-work a0 + KAME end-to-end scenario test.** Confirm the assembled harness does real work
  before any agentic-loop design. This gate precedes ledger item (3).
- **(1) Repo hygiene** — `.gitignore` pass for ~60 untracked artifacts (Zone.Identifier copies, `.venv/`,
  scratch docs, the stray `C:PROJECTS…` file) so `git status` is trustworthy.
- **(2) `keys:check --prove`** — native **L3** generation probe (1-token `POST /chat/completions` per key);
  today `keys:check` only proves **L2** (auth on `/v1/models`). See `MASTER_SESSION_STATUS.md` §10 proof ladder.
- **(3) Agentic rotation loop** — brainstorm the self-healing extension (dead key → auto `--patch` from the
  operator key file). **Gated** behind the a0+KAME real-work test above.
- **Phase-5 still-deferred** — contextlint cross-references + unique-ids rules; proper-tests typed ESLint rules.
- **Separate later gate** — the Categorical-Superiority E2E section of `.facts` must be fully green before any
  "better than OpenClaw" claim (AGENTIC_CONTRACT final mandate): CVE-2026-44118, TOCTOU symlink, audit
  tampering, egress exfil, runaway loops, token forgery.

---

## 7. Critical files

**New:** `scripts/ci-promote-facts.ts` · `.github/workflows/promote-facts.yml` ·
`tests/tier5/{ci-promote-facts,evil-implementer-acceptance}.test.ts` ·
`docs/specs/{TIER5_EXECUTION_SPEC,PROVISIONING}.md` · `docs/agent-docs/TIER5_INTEGRATION_GUIDE.md` ·
`.github/pull_request_template.md` · `scripts/install-tier5.ts` · `.claude/commands/opsx/verify.md` (generated).

**Modify:** `CLAUDE.md` (§13 + facts table) · `docs/prompts-and-agent-specs/OPENSPEC_FACTS_WORKFLOW.md` ·
`docs/prompts-and-agent-specs/MCP_SETUP_REPORT.md` · `docs/claw-research/OPENSPEC_FACTS_WORKFLOW_ENRICHED.md` ·
`package.json` (`tier5:install`) · `SESSION_RESUME_PRIMER.md`.

**Reuse (don't reinvent):** `scripts/lib/factsStaging.ts` · `scripts/lib/evidenceBundle.ts` ·
`scripts/facts-promote.ts` (local-promote evidence shape) · the Phase-6 workflow YAML (structural template) ·
impl plan 3554–3791 (exact bot algorithm) and 4314–4462 (acceptance scenarios).

---

## 8. Out of scope

- No `git push` / GitHub App / ruleset creation inside the loop (Phase 7b/9b human checkpoint only).
- No execution of the deferred ledger (gated behind the a0+KAME real-work test).
- No re-running the KAME / `keys:check` epic (complete; see `MASTER_SESSION_STATUS.md` §10).
- No "better than OpenClaw" claim until the Categorical-Superiority E2E section is green.
