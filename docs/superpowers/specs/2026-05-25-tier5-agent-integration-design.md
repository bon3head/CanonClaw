---
type: integration
status: design-approved
spec-id: 2026-05-25-tier5-agent-integration
linked-facts: []
spec-author: bon3head (with Sonnet 4.6)
canonical-prd: docs/prompts-and-agent-specs/SPEC-GoldenClaw Agent Integration Framework  Facts-Enforced, TDD-Aligned Pipeline Design.md
supersedes: docs/prompts-and-agent-specs/PLAN--GoldenClaw-Tier5-Linear-Integration-Plan.md
---

# Tier 5 Agent Integration Framework — Design Spec

> **Status:** Design approved by user 2026-05-25. Ready for `writing-plans` to produce the granular implementation plan.
>
> **Branch:** `feature/tier5-agent-integration` (off `stage3-hub-manager`).
>
> **Authoritative PRD:** `docs/prompts-and-agent-specs/SPEC-GoldenClaw-Agent-Integration-Framework...md` (38KB, untracked at design time — Phase 0 imports it into git with a canonical header).

---

## §1 — Intent

Convert the `.facts` ledger from an *informational* artifact into a *cryptographically and procedurally enforced* artifact. Make it impossible (at the merge-gate boundary) for an `@implemented` fact in `.facts` to be a lying claim. Specifically:

1. A fact's `command:` must point at a real, existing test file.
2. The fact's command must exit 0 when re-run by an identity the developer does not control.
3. The fact's underlying test must be non-trivial (no `expect(true).toBe(true)` style assertions).
4. The fact must descend from a SPEC (top-down design) OR be added with full evidence after implementation (bounded retroactive granularity).
5. Only a CI bot identity may write to canonical `.facts` on the protected branch.

Local development stays fast (helper commands, soft hooks) but the **CI gate is the hard trust boundary**. Layers below CI exist for velocity; layers at CI exist for integrity.

### Success Metric (locked)

> *"Over 30 consecutive PRs, zero `@implemented` facts in `.facts` whose command (a) points at a non-existent file, (b) is a trivially-passing assertion detectable by our test-quality lint, or (c) was promoted by an identity other than the CI bot."*

This is mechanically measured by a CI counter that runs on every PR merge. The metric dashboard auto-regenerates to `docs/agent-docs/TIER5_SUCCESS_METRIC.md`.

---

## §2 — Authoritative Inputs

| Input | Role | Trust |
|---|---|---|
| `SPEC-GoldenClaw-Agent-Integration-Framework-Facts-Enforced-TDD-Aligned-Pipeline-Design.md` | Canonical PRD | **Primary** — design SHALL not contradict it without explicit user approval |
| `PLAN--GoldenClaw-Tier5-Linear-Integration-Plan.md` | Original linear plan (this design supersedes it) | **Secondary** — historical reference; this design corrects identified gaps |
| `CLAUDE.md`, `AGENTS.md` | Agent operating rules | **Primary** — all agents must comply |
| `docs/agent-docs/FACTS_CI_WORKFLOW_GUIDE.md` (post-CI-epic) | Existing facts CI documentation | **Primary** — Tier 5 extends this guide (new §10) |
| `docs/prompts-and-agent-specs/FACT_AUTHORING_GUIDE.md` | Fact authoring rules | **Primary** — Tier 5 staging entries follow this guide |
| `docs/prompts-and-agent-specs/FACT_WORKFLOW_PATTERN.md` | Existing 1-fact maintenance pattern | **Co-exists** — Tier 5 augments, does not supersede |
| `docs/prompts-and-agent-specs/FACTS_STATE_BASELINE.md` (auto-synced) | Current ledger snapshot | **Primary** — current `.facts` count 305 (141 @impl / 130 @spec / 34 untagged) |
| Perplexity research transcripts (this session) | External grounding | **Primary** — informed bot-identity, hook-bypass, test-stub-detection decisions |

---

## §3 — Architecture: The Four-Layer Model

```
┌──────────────────────────────────────────────────────────────────┐
│ LAYER 4 — CI INTEGRITY (hard trust boundary; bot identity only)  │
│                                                                  │
│  Required PR checks:                                             │
│    • spec-staging-lint        (validates .facts.staging shape)   │
│    • facts-consistency        (baseline docs ↔ .facts)           │
│    • facts-driven-tests       (every @implemented fact re-runs)  │
│    • test-quality-lint        (Bun-test-aware ESLint)            │
│    • contextlint              (SPEC structural quality)          │
│    • ci.yml (ash-core, hub-mgr, bridge)                          │
│                                                                  │
│  Post-merge bot workflow:                                        │
│    • promote-facts            (GitHub App, only writer of .facts)│
│      ├─ re-runs every staged fact's command                      │
│      ├─ moves passing entries from .facts.staging into .facts    │
│      ├─ attaches evidence block with bundle hash + bot signature │
│      ├─ commits with [skip ci] marker                            │
│      └─ opens "needs-attention" issue on any failure             │
└──────────────────────────────────────────────────────────────────┘
              ▲ (PR submitted, CI runs)
              │
┌──────────────────────────────────────────────────────────────────┐
│ LAYER 3 — LOCAL ENFORCEMENT (soft; bypassable; for velocity)     │
│                                                                  │
│  Claude Code hooks (.claude/settings.json):                      │
│    • PreToolUse  (matcher: ".*")                                 │
│      ├─ TDD Guard wrapper (tdd-guard package)                    │
│      └─ keel-pattern .facts/.facts.staging write blocker         │
│         ├─ Wildcard matcher .* (catches MultiEdit, NotebookEdit) │
│         ├─ Bash string normalization (strip wrappers)            │
│         ├─ Universal redirect catch (\>+...\.facts)              │
│         ├─ sed -i / awk / tee / dd special cases                 │
│         ├─ git mv/checkout/restore/switch detection              │
│         ├─ Symlink resolution (readlink -f)                      │
│         └─ Fail-secure: BLOCK on parse error                     │
│    • PostToolUse (matcher: "Write|Edit|MultiEdit|NotebookEdit")  │
│      ├─ If file_path ends .facts.staging or .facts:              │
│      │     run facts:check (warn on drift)                       │
│      └─ If file_path matches tests/**/*.test.ts:                 │
│            run test-quality lint (block on trivial assertions)   │
│    • Stop                                                        │
│      └─ throttled facts:check + facts:tests                      │
│                                                                  │
│  Git hooks (.git/hooks/ via scripts/install_hooks.ts):           │
│    • pre-commit: existing facts-CI hook (untouched)              │
│    • commit-msg: detect [skip-tdd] → write HOTFIX_LOG.md entry   │
└──────────────────────────────────────────────────────────────────┘
              ▲ (agent action; hooks fire deterministically)
              │
┌──────────────────────────────────────────────────────────────────┐
│ LAYER 2 — LEDGER PIPELINE (scripted; staging → promotion)        │
│                                                                  │
│  Files:                                                          │
│    • .facts.staging         (YAML array, schema-versioned)       │
│    • .facts                  (canonical ledger; bot-only writes  │
│                               on protected branch)               │
│    • HOTFIX_LOG.md           (audit trail for [skip-tdd] use)    │
│                                                                  │
│  Scripts (bun run):                                              │
│    • facts:stage <flags>     append validated entry to staging   │
│    • facts:promote <id>      run command, atomic move to .facts  │
│    • facts:demote <id>       counterpart (impl → spec staging)   │
│    • facts:check             (existing) baseline ↔ .facts        │
│    • facts:tests             (existing) per-fact gate            │
│    • facts:sync              (existing) regenerate baselines     │
│    • spec:lint               run spec-staging-lint locally       │
│    • test-quality:lint       run Bun-test ESLint locally         │
└──────────────────────────────────────────────────────────────────┘
              ▲ (human/agent authoring)
              │
┌──────────────────────────────────────────────────────────────────┐
│ LAYER 1 — AUTHORING SURFACE (human + agent input)                │
│                                                                  │
│  SPEC templates (docs/superpowers/specs/templates/):             │
│    • GATE-SPEC-TEMPLATE.md          (CI/workflow infra)          │
│    • FEATURE-SPEC-TEMPLATE.md       (user-facing features)       │
│    • INTEGRATION-SPEC-TEMPLATE.md   (third-party integrations)   │
│                                                                  │
│  Skills (docs/superpowers/skills/):                              │
│    • facts-spec-authoring.md        Spec Agent workflow          │
│    • facts-tdd-implementer.md       Implementer Agent workflow   │
│                                                                  │
│  Templates:                                                      │
│    • .github/pull_request_template.md (cognitive-distance check) │
└──────────────────────────────────────────────────────────────────┘
```

**Trust model in one sentence:** Layers 1-3 give you fast local feedback and *soft* enforcement; Layer 4 is the *hard* trust boundary. Bot identity in Layer 4 is the only thing that can mutate canonical `.facts` on the protected branch. Everything below it can be bypassed; nothing below it is trusted by the merge gate.

---

## §4 — Fact Lifecycle State Machine

```
         ┌─────────┐  spec-author drafts via facts-spec-authoring skill
         │ @draft  │──────────────┐
         │(staging)│              │
         └────┬────┘              │ optional: skip @draft, go straight to @spec
              │                   ▼
              │           ┌───────────────┐
              │           │ .facts.staging│   spec-staging-lint validates structure
              │           │  (tags:[spec])│   contextlint validates the linked SPEC
              │           └───────┬───────┘
              │                   │
              │   implementer:    │ writes failing test (TDD Guard enforces)
              │                   │ writes minimal impl
              │                   │ runs: bun run facts:promote <id>
              │                   │ (script re-runs command locally)
              │                   ▼
              │           ┌───────────────┐
              │           │ promoted-LOCAL│   appended to .facts as @implemented
              │           │ (tags:[impl]) │   atomic temp-file + rename
              │           └───────┬───────┘
              │                   │
              │           PR opened → CI runs all gates
              │           PR merged → promote-facts.yml fires
              │           Bot re-runs command independently
              │                   │
              │                   ▼
              │           ┌───────────────┐
              │           │ CI-RATIFIED   │   bot rewrites entry with evidence block:
              │           │ (canonical)   │     bundle_hash, promoted_by, *_evidence_sha
              │           └───────┬───────┘
              │                   │
              │                   │  if backing test breaks later (PostToolUse):
              │                   ▼
              │           ┌───────────────┐
              └───────────│ STALE (local) │   warning in IDE; not yet in .facts
                          │               │   CI eventually catches via facts-driven-tests
                          └───────────────┘

  EARLY EXIT: facts:demote <id> moves @implemented → @spec staging at any time.
```

### Critical invariants enforced by the lifecycle

| Invariant | Where enforced | Layer |
|---|---|---|
| No `@implemented` in `.facts` without an evidence bundle | `promote-facts.yml` (bot) | 4 |
| No bypass — local promote writes to `.facts`, but bot re-verifies and rewrites with signature | `promote-facts.yml` (bot) | 4 |
| Chronology — staged-fact commit MUST precede impl-code commit | commit-trailer check in `spec-staging-lint` | 4 |
| Atomicity — temp-file + rename + single git commit per local promote | `facts-promote.ts` | 2 |
| No trivial assertions in backing tests | `test-quality:lint` | 4 (hard) + 3 (warn) |
| No `@implemented` tag in `.facts.staging` | `spec-staging-lint` | 4 |
| Every staging entry references an existing SPEC file | `spec-staging-lint` | 4 |
| Every staged fact's `command:` points at a file that exists | `spec-staging-lint` + `facts-driven-tests` | 4 |
| `.facts` and `.facts.staging` direct writes blocked | keel-pattern hook | 3 (best-effort) |
| TDD discipline on test → impl ordering | TDD Guard hook | 3 (best-effort) |

**Grandfathering:** Existing `@implemented` facts in `.facts` (pre-Tier-5) do NOT have evidence blocks. The evidence requirement applies only to facts promoted after Tier 5 goes live. A migration pass can be done lazily.

---

## §5 — Component Catalog

### 5.1 New files (created by this integration)

| Path | Purpose | Owner |
|---|---|---|
| `.facts.staging` | Staged-fact ledger; YAML array shape, schema-versioned | Script-managed (`facts:stage`, `facts:promote`, `facts:demote`) |
| `HOTFIX_LOG.md` | Audit trail of `[skip-tdd]` commits | Git commit-msg hook |
| `.claude/hooks/protect-facts.sh` | keel-pattern Bash hook (Linux/Mac/WSL/Git Bash) | Vendored from `tthew/keel`, adapted |
| `.claude/hooks/protect-facts.ps1` | keel-pattern PowerShell hook (Windows native) | Vendored from `tthew/keel`, adapted |
| `.claude/hooks/tdd-guard-wrapper.sh` | Wraps `tdd-guard` for our settings.json | Custom |
| `.claude/hooks/post-tool-facts-check.sh` | PostToolUse facts:check trigger | Custom |
| `.claude/hooks/post-tool-test-quality.sh` | PostToolUse test-quality lint trigger | Custom |
| `.claude/hooks/stop-throttled-check.sh` | Stop hook with 60s throttle + autonomous-loop env-var escape | Custom |
| `.claude/hooks/commit-msg-hotfix-audit.sh` | `[skip-tdd]` detector + HOTFIX_LOG appender | Custom |
| `scripts/facts-stage.ts` | Append validated entry to `.facts.staging` | Custom |
| `scripts/facts-promote.ts` | Re-run command + atomic move to `.facts` | Custom |
| `scripts/facts-demote.ts` | Counterpart (canonical → staging) | Custom |
| `scripts/spec-staging-lint.ts` | Validate staging structure + spec back-refs | Custom |
| `scripts/test-quality-lint.ts` | Bun-test-aware ESLint runner for `tests/**/*.test.ts` | Custom |
| `scripts/lib/factsStaging.ts` | Shared YAML parse/serialize for staging | Custom |
| `scripts/lib/evidenceBundle.ts` | Compute bundle hash for evidence block | Custom |
| `scripts/install-tier5.ts` | One-command setup (installs `tdd-guard`, contextlint, ESLint deps) | Custom |
| `.contextlintrc.yml` | contextlint config for SPEC structural rules | Custom |
| `.eslintrc.tier5.cjs` | Bun-test-aware ESLint config scoped to `tests/**/*.test.ts` | Custom |
| `docs/superpowers/specs/templates/GATE-SPEC-TEMPLATE.md` | Gate-SPEC template (EARS mandatory) | Custom |
| `docs/superpowers/specs/templates/FEATURE-SPEC-TEMPLATE.md` | Feature-SPEC template (EARS optional) | Custom |
| `docs/superpowers/specs/templates/INTEGRATION-SPEC-TEMPLATE.md` | Integration-SPEC template (EARS optional, competitor analysis section) | Custom |
| `docs/superpowers/skills/facts-spec-authoring.md` | Spec Agent skill file (10-step workflow) | Custom |
| `docs/superpowers/skills/facts-tdd-implementer.md` | Implementer Agent skill file (TDD loop) | Custom |
| `docs/agent-docs/TIER5_INTEGRATION_GUIDE.md` | Operational guide (humans + agents) | Custom |
| `docs/agent-docs/TIER5_SUCCESS_METRIC.md` | Auto-regenerated dashboard | CI-generated |
| `.github/workflows/spec-staging-lint.yml` | CI gate for staging structure | Custom |
| `.github/workflows/promote-facts.yml` | Bot-only post-merge promotion workflow | Custom |
| `.github/workflows/test-quality-lint.yml` | CI gate for Bun-test quality | Custom |
| `.github/pull_request_template.md` | PR template with cognitive-distance checklist | Custom |
| `tests/tier5/evil-implementer-acceptance.test.ts` | Phase 9 acceptance test (10 scenarios) | Custom |

### 5.2 Modified files

| Path | Change |
|---|---|
| `package.json` | Add scripts: `facts:stage`, `facts:promote`, `facts:demote`, `spec:lint`, `test-quality:lint`, `tier5:install` |
| `.claude/settings.json` | Add hook entries (PreToolUse, PostToolUse, Stop) per Layer 3 spec |
| `docs/agent-docs/FACTS_CI_WORKFLOW_GUIDE.md` | Add §10 covering Tier 5 |
| `docs/agent-docs/HOW-TO-USE-FACTS.md` | Add §6 covering Tier 5 lifecycle |
| `CLAUDE.md` | Add Tier 5 reference under "Facts Automation" section |
| `docs/prompts-and-agent-specs/AGENT_START_BUNDLE_BASELINE.md` | Add Tier 5 to "CI & Automation Behavior" section |
| `docs/prompts-and-agent-specs/FACT_WORKFLOW_PATTERN.md` | Cross-reference Tier 5 (existing pattern co-exists for small maintenance edits) |
| `docs/prompts-and-agent-specs/FACT_AUTHORING_GUIDE.md` | Add Tier 5 staging section + cross-reference to spec-staging-lint |
| `scripts/install_hooks.ts` | Add commit-msg hook installation for `[skip-tdd]` audit |

### 5.3 Untouched (explicitly out of scope)

- `src/ash-core/**`
- `stack/ai-hub-manager/**` (no backend or frontend code changes)
- `tests/ash/**`, `tests/integration/**` (no changes to existing tests)
- `.facts` direct content (no hand-edits to existing entries during integration)
- `facts-driven-tests.yml`, `facts-consistency.yml`, `ci.yml` (no functional changes; only doc cross-references)

---

## §6 — Locked Decisions Sheet

Single source of truth for every decision approved by the user during brainstorming. Alphabetized by decision area for lookup during implementation.

### Architecture & integration shape

| Decision | Value | Source |
|---|---|---|
| Trunk branch | `stage3-hub-manager` (no `main` created) | User 2026-05-25 |
| Working branch | `feature/tier5-agent-integration` | User 2026-05-25 |
| Apply CI epic hardening to new workflows | Yes (`concurrency`, `paths`, `bun-version: 1.3.5`, `timeout-minutes: 10`, `FORCE_JAVASCRIPT_ACTIONS_TO_NODE24`) | User 2026-05-25 |
| SPEC location | Flat `docs/superpowers/specs/` (no `tier5/` subdir) | User 2026-05-25 |
| Canonical PRD | `SPEC-GoldenClaw-Agent-Integration-Framework...md` (38KB), committed in Phase 0 with header marker | User 2026-05-25 |
| Branch from current plan doc | Plan superseded by this design; commit plan as historical reference in same PR | This design |
| External bot reviewer in v1 | None (defer CodeRabbit/Copilot until Tier 5 stable) | User 2026-05-25 |
| Role enforcement strategy | **CI ONLY** — local one-identity + soft hooks; CI bot is the hard role boundary | User 2026-05-25 |
| Co-author trailer | Actual session model (Sonnet 4.6 / Opus 4.7 as appropriate) | User 2026-05-25 |

### Bot identity & CI integration

| Decision | Value | Source |
|---|---|---|
| Bot identity type | GitHub App (NOT PAT, NOT machine-user) | Perplexity Round B + locked |
| Token generation action | `actions/create-github-app-token@v1` | Perplexity Round B + locked |
| Secret storage | `secrets.FACTS_BOT_PRIVATE_KEY` + `vars.FACTS_BOT_APP_ID` | Perplexity Round B + locked |
| Ruleset pattern | Two rulesets: A (hard floor, no bypass) + B (PR-required with bot in bypass list) | Perplexity Round B + locked |
| Anti-recursion mechanism | `[skip ci]` in bot commit messages + `paths:` filter as backup | Perplexity Round B + locked |
| Promotion failure rollback | Issue auto-open (no auto-revert, no auto-PR) | Perplexity Round B + locked |
| Promotion pipeline shape | Local + CI re-verify (3.6 option b) — local for speed, CI for integrity | User 2026-05-25 |

### Anti-cheat enforcement

| Decision | Value | Source |
|---|---|---|
| Bash bypass mitigation | Vendor `tthew/keel/block-secret-access.sh`, wildcard matcher `.*`, normalize Bash, universal redirect catch on `.facts` + `.facts.staging` | User 2026-05-25 |
| Test-stub detection | `eslint-plugin-proper-tests` + custom no-trivial-literal rule + `jest/expect-expect` (via `@vitest/eslint-plugin` for Bun-test compatibility — Bun-test-aware parser settings, scoped to `tests/**/*.test.ts`) | User 2026-05-25 + bun-test correction |
| SPEC quality lint | `nozomi-koborinai/contextlint` as hard CI gate | User 2026-05-25 |
| Retroactive backfill defense | Chronology proof: staged-fact commit must precede impl-code commit; enforced via commit-trailer metadata | User 2026-05-25 |
| Mutation testing scope | Changed-files only per-PR, limited to tests linked from staged facts | User 2026-05-25 |
| Content-addressed evidence | Hash bundle (label + id + command + tags + test-file-SHAs + RED + GREEN), not full Merkle log | Implied by ✅ recommendations |

### Lifecycle scope

| Decision | Value | Source |
|---|---|---|
| Tier 5 staging required for | `.facts`, `.facts.staging`, `docs/superpowers/specs/**`, code guarded by facts | User 2026-05-25 |
| Tier 5 staging may skip | Pure docs outside facts/spec stack; pure CI/tooling bumps | User 2026-05-25 |
| Generic skip marker | None — strict v1 | User 2026-05-25 |
| Hotfix bypass lane | `[skip-tdd]` commit-message marker; logs to `HOTFIX_LOG.md`; incident-only use | User 2026-05-25 |
| `FACT_WORKFLOW_PATTERN.md` relationship | Co-exists as "small maintenance edit" pattern; Tier 5 mandatory for net-new feature work | Default call, user-flagged-OK |
| `@draft` lifecycle | Lives in `.facts.staging` with `tags: [draft, ...]`; only `spec`-tagged entries are promotion-eligible | Default call |
| `facts:sync` after `facts:promote` | Auto-run (baseline can never be stale post-promote) | Default call |
| Mid-flight SPEC corrections | Implementer documents in PR description; current PR proceeds with original SPEC + `KNOWN_DEVIATION:` trailer; follow-up spec-PR fixes | Default call |
| Per-phase rollback | Each phase = its own commit; rollback via `git revert <sha>`; no feature flags | Default call |

### TDD enforcement

| Decision | Value | Source |
|---|---|---|
| TDD Guard install | `npm install -g tdd-guard` from `github.com/nizos/tdd-guard` (NOT plan's broken paths) | User 2026-05-25 |
| TDD Guard alternative (`nizos/conduct`) | Re-evaluate in 6 months; v1 = TDD Guard | User 2026-05-25 |
| TDD Guard handling of refactors | Filesystem-state model accepted (re-runs existing tests count as TDD) | Implied by ✅ |

### Authoring conventions

| Decision | Value | Source |
|---|---|---|
| EARS requirement | Mandatory for Gate-SPECs; optional for Feature/Integration (where "one observable behavior per line" suffices) | User 2026-05-25 |
| `.facts.staging` tags format | YAML array `[spec, ...]` only; lint rejects string form | Implied by ✅ |
| `.facts.staging` location | Repo root (parallel to `.facts`) | Default call |
| Cluster registry updates | Manual edit (no auto-extend) | Default call |
| Staging entry granularity | One entry per user-story / observable behavior | Default call |
| Competitor implementation requirement | Required only in Integration-SPECs; "N/A" with one-line justification allowed | Default call |
| Multi-spec PRs | Allowed; lint requires every staged fact resolve to an in-PR SPEC file | Default call |
| Spec→test ratio | 1:N (one SPEC line → multiple tests for edge cases) | Default call |

### Hook implementation

| Decision | Value | Source |
|---|---|---|
| Hook command pattern | Separate `.sh` + `.ps1` script files; wildcard matcher `".*"`; internal tool-name dispatch | User 2026-05-25 + Perplexity Round A |
| `.facts` write-blocker scope | Wildcard matcher `.*`, normalize Bash, redirect catch, sed-i / git mv-checkout-restore-switch detection, readlink-f symlink resolution | User 2026-05-25 |
| PostToolUse facts:check trigger | On any write to `.facts` OR `.facts.staging` | This design |
| PostToolUse test-quality lint | On writes to `tests/**/*.test.ts` only (Bun-test parser) | Bun-test correction |
| Stop hook throttle | Skip if last facts:check ran <60s ago; `SKIP_STOP_HOOK=1` env var for autonomous loops | Default call |
| Pre-commit hook composability | Layers compose: existing git pre-commit hook + new Claude PreToolUse hook both fire | Default call |

### Defaults & deferrals

| Decision | Value | Source |
|---|---|---|
| `depends-on:` field for cross-spec deps | Not in v1 | Default call |
| `facts:amend` script | Defer to v2; v1 path is demote→edit→re-stage→re-promote | Default call |
| `facts:demote` script | Add as v1 (counterpart to `facts:promote`) | Default call |
| Subagent-driven-development integration | Defer to v2 | Default call |
| Package as plugin | Not in v1; local-only | Default call |
| Existing `2026-05-24-facts-driven-tests.md` SPEC retrofit | Leave with header note "(pre-Tier-5 SPEC pattern)" | Default call |
| Quarterly drift review cadence | Adopted (first review 2026-08-25, MEMORY.md reminder) | Default call |

### Bot reviewer & cognitive distance (N3, N4, N5, N1)

| Decision | Value | Source |
|---|---|---|
| External bot reviewer | None in v1 | User 2026-05-25 |
| Mutation testing scope | Changed-files-only per-PR, scoped to staged-fact tests | User 2026-05-25 |
| Hotfix bypass marker | `[skip-tdd]` + `HOTFIX_LOG.md` audit; narrow incident-only use | User 2026-05-25 |
| Cognitive-distance practice | PR template checklist mandatory; next-day review encouraged; browser-not-IDE recommended (not enforced) | Default call |
| SPEC bloat warning threshold | 1500 words or 12 user stories | Default call |
| Schema migration policy | Version field in `.facts.staging` header (`# schema-version: 1`); bump requires explicit migration PR | Default call |
| PR description IS the spec | No — spec files are authoritative; PR descriptions reference them | Default call |
| Failure-issue SLA | None formal; `needs-attention` label; manual triage | Default call |

---

## §7 — Default Decisions (re-stated for visibility)

All ⬜ items from the question scaffold were resolved as defaults (above in §6). Specific entries:

- 1.5 `FACT_WORKFLOW_PATTERN.md` → co-exists
- 3.2 `facts:sync` after `facts:promote` → auto-run
- 3.4 `@draft` lifecycle → staging with `[draft, ...]` tag; not promotion-eligible
- 3.5 mid-flight SPEC corrections → PR-description + `KNOWN_DEVIATION:` trailer
- 3.7 per-phase rollback → `git revert` per phase
- 5.1 `.facts.staging` location → repo root
- 5.2 cluster registry → manual edit
- 5.3 hook composability → both layers fire
- 5.4 Stop hook throttle → 60s + env-var escape
- 5.6 facts-driven-tests SPEC → leave with header note
- 5.7 MEMORY.md entries → add Tier 5 lifecycle + canonical PRD pointer
- 6.1 granularity → per-user-story
- 6.4 competitor implementation → required only in Integration; N/A allowed
- 6.5 multi-spec PRs → allowed
- 6.6 spec→test ratio → 1:N
- 6.7 visual companion → defer to spec-implementation time, not relevant for this design
- 7.1–7.5 future extensibility → all v2
- 8.2 evil-implementer acceptance → Phase 9
- 8.3 quarterly drift review → adopted
- 8.4 Phase 8 live-validation → required before GA

User: flag any of these you want changed before writing-plans is invoked.

---

## §8 — Error Handling & Bypass Semantics

### Local errors

| Scenario | Behavior |
|---|---|
| `facts:stage` validation fails | Exit 1, message indicates which field; no file change |
| `facts:promote` command fails | Exit 1, `.facts.staging` entry untouched; user fixes implementation, retries |
| `facts:promote` succeeds but atomic move fails (extremely rare) | Exit 1, both files restored to pre-attempt state via temp-file rollback; no partial state visible to git |
| `facts:demote` invoked on non-existent id | Exit 1, message |
| `spec:lint` fails locally | Exit 1, line-precise message; user fixes SPEC and/or staging entry |
| `test-quality:lint` fails locally | Exit 1, ESLint-formatted output; user fixes test |
| Hook script error (parse/syntax) | **Fail-secure: BLOCK with descriptive message**; user investigates |

### CI errors

| Scenario | Behavior |
|---|---|
| `spec-staging-lint` fails on PR | Job exits 1, `::error::` annotation on offending `.facts.staging` line, PR blocked |
| `facts-driven-tests` fails on PR | Job exits 1, `::error::` on offending `.facts` line (existing behavior) |
| `test-quality-lint` fails on PR | Job exits 1, ESLint output in step summary, `::error::` annotations on offending test lines |
| `contextlint` fails on PR | Job exits 1, structural-violation annotations on SPEC files |
| `promote-facts` fails post-merge | Bot opens `needs-attention` issue with command output diff; staging entry stays unchanged in staging on a bot branch; canonical `.facts` is NOT mutated; human fixes via new PR |
| Bot identity rotation needed | Manual: revoke old GitHub App private key, install new one, update repo secret (documented in `TIER5_INTEGRATION_GUIDE.md`) |
| Schema version mismatch in `.facts.staging` | `spec-staging-lint` fails with explicit migration message; human runs migration script (added in PR that bumps version) |

### Bypass semantics

| Mechanism | Effect | Audit |
|---|---|---|
| `[skip-tdd]` in commit message | TDD Guard PreToolUse hook skips for that commit | Entry written to `HOTFIX_LOG.md` with `{sha, author, timestamp, files-changed}` |
| `SKIP_STOP_HOOK=1` env var | Stop hook skipped for that session | None (intended for autonomous loops; non-incident bypass) |
| Local edit of `.facts` (bypasses keel hook somehow) | Local `.facts` differs from canonical | CI bot DOES NOT use local `.facts` — re-fetches canonical from main; bot's promotion will overwrite any local drift on merge |
| `git push --force` to `feature/tier5-agent-integration` | Allowed (feature branch) | None |
| `git push --force` to `stage3-hub-manager` (trunk) | **Blocked by Ruleset A (hard floor, no bypass)** | N/A |

---

## §9 — Implementation Phasing (Tier 5 Phases 0-9)

Each phase = one commit. Phase rollback via `git revert <sha>`. No feature flags. Phases ordered by dependency.

| Phase | Title | Output | Verification |
|---|---|---|---|
| **0** | Branch + canonical PRD import | `feature/tier5-agent-integration` exists; canonical PRD committed in `docs/prompts-and-agent-specs/` with header marker; original plan committed as historical reference | `git log` shows both files |
| **1** | Layer 3 hooks (Bash + PS) | `.claude/hooks/*` (keel-adapted + tdd-guard wrapper + post-tool + stop + commit-msg); `.claude/settings.json` extended; `scripts/install-tier5.ts` adds Node deps (`tdd-guard`, ESLint plugins) | Manual: try direct `.facts` edit → blocked; try non-TDD code write → blocked; commit with `[skip-tdd]` → entry in `HOTFIX_LOG.md` |
| **2** | Layer 2 staging ledger | `.facts.staging` (empty with schema header); `scripts/facts-stage.ts`, `facts-promote.ts`, `facts-demote.ts`, `lib/factsStaging.ts`, `lib/evidenceBundle.ts`; `package.json` scripts | Unit tests for stage/promote/demote round-trip; atomic-rename verified |
| **3** | SPEC templates | Three templates under `docs/superpowers/specs/templates/` | Manual: contextlint passes on filled-in examples |
| **4** | Skill files | `facts-spec-authoring.md`, `facts-tdd-implementer.md` (with persuasion-resistance language) | Manual: agent invokes skill, follows 10-step workflow |
| **5** | Local lint scripts | `spec-staging-lint.ts`, `test-quality-lint.ts`, `.contextlintrc.yml`, `.eslintrc.tier5.cjs` (Bun-test-aware) | Unit tests for each rule; intentionally-broken examples must fail |
| **6** | CI workflows (non-bot) | `.github/workflows/spec-staging-lint.yml`, `.github/workflows/test-quality-lint.yml` | Open dummy PR, both workflows fire and pass on clean tree |
| **7** | CI promotion workflow (bot) | `.github/workflows/promote-facts.yml`; documentation in `TIER5_INTEGRATION_GUIDE.md` for the GitHub App + ruleset setup (human-only steps). **Bypass note:** pre-bot-commit content (e.g. `.facts` mutated via a hook-bypass like heredoc/base64) is overwritten by the bot's canonical push; any drift remains visible in git history and is flagged by `facts-driven-tests.yml` on the next PR. | Manual: human installs GitHub App, configures rulesets, opens test PR; bot pushes promotion commit on merge |
| **8** | Docs + cross-references | `FACTS_CI_WORKFLOW_GUIDE.md` §10, `HOW-TO-USE-FACTS.md` §6, `CLAUDE.md`, `AGENT_START_BUNDLE_BASELINE.md`, `FACT_WORKFLOW_PATTERN.md`, `FACT_AUTHORING_GUIDE.md`; PR template; `TIER5_INTEGRATION_GUIDE.md` | All docs build, cross-refs resolve |
| **9** | Acceptance test ("evil implementer") | `tests/tier5/evil-implementer-acceptance.test.ts`; deliberate-break PR exercises all 10 scenarios | All 10 scenarios behave as specified (9 blocked, 1 passes); PR closed without merging |

**Total effort estimate:** 15-20 hours of implementation work + 30 minutes one-time human GitHub-UI work (Phase 7).

**Post-Phase-9 = Tier 5 GA.** Success metric counter starts. Quarterly drift review 2026-08-25.

---

## §10 — CI Workflow Specifications

### 10.1 `spec-staging-lint.yml`

```yaml
name: spec-staging-lint

on:
  pull_request:
    branches: [stage3-hub-manager]  # add 'main' deliberately when/if main is created
    paths:
      - .facts.staging
      - docs/superpowers/specs/**
      - scripts/spec-staging-lint.ts
      - scripts/lib/factsStaging.ts
      - .contextlintrc.yml

concurrency:
  group: spec-staging-lint-${{ github.ref }}
  cancel-in-progress: true

env:
  FORCE_JAVASCRIPT_ACTIONS_TO_NODE24: "true"

jobs:
  lint:
    name: spec-staging-lint
    runs-on: ubuntu-latest
    timeout-minutes: 10
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 50  # for chronology check
      - uses: oven-sh/setup-bun@v2
        with:
          bun-version: 1.3.5
      - run: bun install --frozen-lockfile
      - name: Validate staging structure
        run: bun run spec:lint
      - name: Validate chronology (staged-fact commit ≤ impl-code commit)
        run: bun run scripts/check-staging-chronology.ts
      - name: Run contextlint on changed SPEC files
        run: bun run scripts/run-contextlint.ts
```

### 10.2 `test-quality-lint.yml`

```yaml
name: test-quality-lint

on:
  pull_request:
    branches: [stage3-hub-manager]  # add 'main' deliberately when/if main is created
    paths:
      - 'tests/**/*.test.ts'
      - .eslintrc.tier5.cjs
      - scripts/test-quality-lint.ts

concurrency:
  group: test-quality-lint-${{ github.ref }}
  cancel-in-progress: true

env:
  FORCE_JAVASCRIPT_ACTIONS_TO_NODE24: "true"

jobs:
  lint:
    name: test-quality-lint
    runs-on: ubuntu-latest
    timeout-minutes: 10
    steps:
      - uses: actions/checkout@v4
      - uses: oven-sh/setup-bun@v2
        with:
          bun-version: 1.3.5
      - run: bun install --frozen-lockfile
      - name: Run Bun-test-aware ESLint
        run: bun run test-quality:lint
```

### 10.3 `promote-facts.yml`

```yaml
name: promote-facts

on:
  push:
    branches: [stage3-hub-manager, main]
    paths:
      - .facts.staging
      - .facts

concurrency:
  group: promote-facts-${{ github.ref }}
  cancel-in-progress: false  # serialize promotions

env:
  FORCE_JAVASCRIPT_ACTIONS_TO_NODE24: "true"

jobs:
  promote:
    name: Promote facts
    if: "!contains(github.event.head_commit.message, '[skip ci]')"
    runs-on: ubuntu-latest
    timeout-minutes: 15
    permissions:
      contents: write
      issues: write
    steps:
      - name: Generate bot token
        id: bot-token
        uses: actions/create-github-app-token@v1
        with:
          app-id: ${{ vars.FACTS_BOT_APP_ID }}
          private-key: ${{ secrets.FACTS_BOT_PRIVATE_KEY }}

      - uses: actions/checkout@v4
        with:
          token: ${{ steps.bot-token.outputs.token }}
          fetch-depth: 0

      - uses: oven-sh/setup-bun@v2
        with:
          bun-version: 1.3.5

      - run: bun install --frozen-lockfile

      - name: Configure bot git identity
        run: |
          git config user.name  "facts-bot[bot]"
          git config user.email "facts-bot[bot]@users.noreply.github.com"

      - name: Re-verify staged facts and produce promotion patch
        id: promote
        run: bun run scripts/ci-promote-facts.ts

      - name: Commit and push promotion
        if: steps.promote.outputs.promoted > 0 || steps.promote.outputs.failed > 0
        run: |
          git add .facts .facts.staging
          git diff --cached --quiet && exit 0
          git commit -m "chore(facts): promote ${{ steps.promote.outputs.promoted }} fact(s) [skip ci]"
          git push

      - name: Open failure issue
        if: steps.promote.outputs.failed > 0
        uses: actions/github-script@v7
        with:
          github-token: ${{ steps.bot-token.outputs.token }}
          script: |
            await github.rest.issues.create({
              owner: context.repo.owner,
              repo: context.repo.repo,
              title: `⚠️ facts-bot: ${process.env.FAILED} staged fact(s) failed re-verification`,
              body: process.env.FAILURE_DETAILS,
              labels: ['facts-bot', 'needs-attention']
            });
        env:
          FAILED: ${{ steps.promote.outputs.failed }}
          FAILURE_DETAILS: ${{ steps.promote.outputs.failure_details }}
```

### 10.4 GitHub App + Ruleset Setup (human-only, one-time)

Documented in `docs/agent-docs/TIER5_INTEGRATION_GUIDE.md`. Summary:

1. **Create GitHub App** — Settings → Developer Settings → GitHub Apps → New. Webhook inactive. Permissions: Contents R/W, Issues R/W.
2. **Install on this repo only** (not org-wide).
3. **Download private key (.pem)**.
4. **Add secrets**:
   - `vars.FACTS_BOT_APP_ID` = App's numeric ID
   - `secrets.FACTS_BOT_PRIVATE_KEY` = full PEM contents
5. **Create Ruleset A** (hard floor — no bypass): Target default branch (`stage3-hub-manager`), Block force pushes, Restrict deletions, Bypass list EMPTY.
6. **Create Ruleset B** (PR + status checks — bot bypasses): Target default branch, Require PR before merging, Require status checks (`spec-staging-lint`, `facts-consistency`, `facts-driven-tests`, `test-quality-lint`, `contextlint`, `ci.yml` jobs), Bypass list = the `facts-bot` GitHub App.
7. **Verify** — open a test PR with a staged fact, merge it, confirm bot's promotion commit appears with `[skip ci]` and no infinite loop.

---

## §11 — Hook Specifications

All hook scripts live under `.claude/hooks/`. `.claude/settings.json` declares them with **wildcard matcher `".*"`** and internal tool-name dispatch.

### 11.1 `protect-facts.sh` (and `.ps1` mirror)

**Purpose:** Block any write to `.facts` or `.facts.staging` via any tool, after stripping shell wrappers and resolving symlinks.

**Reference implementation:** `tthew/keel/packages/keel-templates/src/seeds/.claude/hooks/block-secret-access.sh` (vendored at `.claude/hooks/protect-facts.sh`, adapted for our two-file protection scope).

**Dispatch table:**

| Tool | Field to inspect | Action |
|---|---|---|
| `Write`, `Edit`, `MultiEdit` | `tool_input.file_path` | If resolves to `.facts` or `.facts.staging`, BLOCK |
| `NotebookEdit` | `tool_input.notebook_path` | Same |
| `Bash` | `tool_input.command` | Normalize, scan for redirect/mutation patterns targeting protected paths |

**Bash normalization (in order):**
1. Strip up to 3 rounds of: `bash -c`, `sh -c`, `sudo`, `eval`, `builtin`, `command`, `exec`, `env VAR=x`, ANSI-C `$'...'`.
2. Resolve symlinks via `readlink -f` on any path-looking token.
3. Apply pattern matchers:
   - Universal redirect: `\>+\s*[\"']?[^\s\"']*\.(facts|facts\.staging)\b`
   - `sed -i` / `sed --in-place` with `.facts` or `.facts.staging` in args
   - `tee` / `tee -a` with protected path
   - Mutation verbs (`echo`, `awk`, `cp`, `mv`, `dd`, `python`, `python3`, `node`, `perl`, `cat <<`, `cat <<-`) targeting protected paths
   - Git mutation: `git mv|checkout|restore|switch` on protected paths
   - Git bypass: `git commit --no-verify`, `git push --no-verify`

**Failure semantics:** Print decision JSON to stdout: `{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"<specific rule + suggestion>"}}` and exit 0. On script error: print plaintext error and exit 2 (fail-secure).

**Known WONTFIX gaps** (documented; mitigated by CI bot re-verification):
- Runtime base64 decode: `bash -c "$(echo Y2F0... | base64 -d)"`
- Heredoc/stdin: `python3 <<'EOF' ... EOF`
- Compound verb-target ambiguity: `echo safe && tee .facts`
- Subagent dispatch via external MCP server bypassing hook runtime

### 11.2 `tdd-guard-wrapper.sh`

**Purpose:** Wrap `tdd-guard` for consistent invocation across platforms.

**Behavior:** Invoke `npx tdd-guard` (installed globally via `npm install -g tdd-guard`). Pass stdin/stdout through. On `[skip-tdd]` in commit message context (read from `git log -1 --format=%B` if available), skip TDD enforcement BUT do NOT skip the post-tool hooks.

### 11.3 `post-tool-facts-check.sh`

**Purpose:** PostToolUse hook that runs `bun run facts:check` after any write to `.facts` or `.facts.staging`.

**Behavior:** Read `tool_input.file_path` (or `notebook_path`) from stdin. If matches `.facts$` or `.facts.staging$`, exec `bun run facts:check`. Exit 0 always (warnings, not blocks).

### 11.4 `post-tool-test-quality.sh` (Bun-test-aware)

**Purpose:** PostToolUse hook that runs the Bun-test-aware ESLint on any write to a test file.

**Behavior:** Read `tool_input.file_path` from stdin. If matches `tests/**/*.test.ts` (use shell globbing), exec `bun run test-quality:lint -- <file>`. Exit non-zero on lint failure (blocks tool result acceptance).

**Bun-test config** (`.eslintrc.tier5.cjs`):

```javascript
module.exports = {
  root: false,
  overrides: [
    {
      files: ['tests/**/*.test.ts'],
      parser: '@typescript-eslint/parser',
      parserOptions: {
        project: './tsconfig.json',
        tsconfigRootDir: __dirname,
      },
      plugins: ['proper-tests', 'tier5-no-trivial'],
      env: {
        // bun:test imports — no Jest/Vitest globals
      },
      rules: {
        // From eslint-plugin-proper-tests (TS-aware)
        'proper-tests/no-useless-matcher-to-be-defined': 'error',
        'proper-tests/no-useless-matcher-to-be-null': 'error',
        // Custom rule (lives in scripts/eslint-rules/no-trivial-literal-expect.cjs)
        'tier5-no-trivial/no-trivial-literal-expect': 'error',
        // Require expect() called in every test (bun:test style)
        'tier5-no-trivial/require-expect-in-bun-test': 'error',
      },
    },
  ],
};
```

The `tier5-no-trivial` plugin is a local plugin (under `scripts/eslint-rules/`) with two rules:

- **`no-trivial-literal-expect`** — flags `expect(<literal>).toBe(<same-literal>)`, `expect(<literal>).toEqual(<same-literal>)`, and similar always-true patterns. AST-based detection.
- **`require-expect-in-bun-test`** — equivalent to `jest/expect-expect` but recognizes `bun:test`'s `test()`, `it()`, and `describe()` blocks. Counts `expect()` calls in each test body; flags tests with zero `expect()` calls.

### 11.5 `stop-throttled-check.sh`

**Purpose:** Stop hook that runs `facts:check && facts:tests` before session end, throttled.

**Behavior:**
- If env var `SKIP_STOP_HOOK=1`, exit 0 immediately.
- Read timestamp from `.claude/last-stop-check.timestamp`. If <60s ago, exit 0.
- Otherwise: exec `bun run facts:check && bun run facts:tests`. Write current timestamp. On failure: print `WARNING: facts-CI gate not clean at session end — do not push until resolved` and exit 0 (informational, not blocking).

### 11.6 `commit-msg-hotfix-audit.sh`

**Purpose:** Git commit-msg hook that detects `[skip-tdd]` in commit messages and appends to `HOTFIX_LOG.md`.

**Behavior:**
- Read commit message from `$1` (commit-msg hook arg).
- If contains `[skip-tdd]` (case-insensitive):
  - Capture: SHA (will be next commit), author (from `git config user.name`), timestamp (ISO 8601), staged file list (from `git diff --cached --name-only`).
  - Append entry to `HOTFIX_LOG.md`:
    ```markdown
    ## 2026-05-25T14:23:01Z — [skip-tdd]
    **Author:** bon3head
    **Files:**
    - src/foo.ts
    - tests/foo.test.ts
    **Rationale:** (extracted from commit message if `Rationale:` line present, else "MISSING")
    ```
- Always exit 0 (informational, not blocking the commit).

### 11.7 `.claude/settings.json` extension

```json
{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": ".*",
        "hooks": [
          { "type": "command", "command": "bash .claude/hooks/protect-facts.sh" }
        ]
      },
      {
        "matcher": "Write|Edit|MultiEdit",
        "hooks": [
          { "type": "command", "command": "bash .claude/hooks/tdd-guard-wrapper.sh" }
        ]
      }
    ],
    "PostToolUse": [
      {
        "matcher": "Write|Edit|MultiEdit|NotebookEdit",
        "hooks": [
          { "type": "command", "command": "bash .claude/hooks/post-tool-facts-check.sh" },
          { "type": "command", "command": "bash .claude/hooks/post-tool-test-quality.sh" }
        ]
      }
    ],
    "Stop": [
      {
        "hooks": [
          { "type": "command", "command": "bash .claude/hooks/stop-throttled-check.sh" }
        ]
      }
    ]
  }
}
```

(PowerShell mirror via `pwsh -NoProfile -File .claude/hooks/*.ps1` on Windows-only setups; Bash variant runs on all platforms via Git Bash or WSL.)

---

## §12 — Script Specifications

### 12.1 `.facts.staging` schema (v1)

```yaml
# .facts.staging — Tier 5 staged facts awaiting test passage and CI approval.
# Schema-version: 1
# DO NOT edit this file directly. Use: bun run facts:stage <flags>
#
# Entry format:
# - label: "<human-readable claim>"
#   id: <kebab-case-id>
#   command: "<shell command; exit 0 means true>"
#   tags: [spec, <cluster>, <feature-tag>]
#   spec: docs/superpowers/specs/<spec-file>.md
#   staged_at: <ISO 8601 timestamp>
#   chronology:
#     staged_in_commit: <sha-or-pending>

- label: "Example staged fact"
  id: example-fact
  command: "bun test tests/example.test.ts"
  tags: [spec, example]
  spec: docs/superpowers/specs/2026-05-25-example.md
  staged_at: "2026-05-25T14:00:00Z"
  chronology:
    staged_in_commit: pending
```

### 12.2 `.facts` evidence block (Tier 5 additions)

Post-promotion entries gain an `evidence:` block:

```yaml
- label: "Example fact"
  id: example-fact
  command: "bun test tests/example.test.ts"
  tags: [implemented, example]
  evidence:
    bundle_hash: blake3-<64-hex>
    promoted_at: "2026-05-25T15:30:00Z"
    promoted_by: facts-bot[bot]
    spec_sha: <sha-of-spec-file-at-promotion-time>
    code_sha: <sha-of-impl-commit>
    test_files: ["tests/example.test.ts"]
    test_file_shas: ["abcd1234..."]
    red_evidence_sha: <hash-of-red-output-capture>
    green_evidence_sha: <hash-of-green-output-capture>
```

**Bundle hash formula:** `blake3(label || "\n" || id || "\n" || command || "\n" || tags-canonicalized || "\n" || sorted(test_file_shas))`.

Pre-Tier-5 `@implemented` facts have no `evidence:` block; grandfathered. Migration pass can re-promote them lazily.

### 12.3 `scripts/facts-stage.ts`

CLI:
```bash
bun run facts:stage \
  --id <kebab-id> \
  --label "<human readable>" \
  --command "<shell cmd>" \
  --tags "spec,cluster,feature-tag" \
  --spec docs/superpowers/specs/<file>.md
```

Validation:
- All five flags required.
- `--spec` file must exist on disk.
- `--tags` must include `spec` (not `implemented`); must be comma-separated string OR YAML array form.
- `--id` must be unique across `.facts.staging` AND `.facts` (no collisions with already-promoted ids).

Behavior:
- Append YAML entry to `.facts.staging` (atomic temp-file + rename).
- Set `staged_at` to current ISO 8601 timestamp.
- Set `chronology.staged_in_commit: pending` (filled in by commit-msg hook on first staging commit).

### 12.4 `scripts/facts-promote.ts`

CLI:
```bash
bun run facts:promote <id>
```

Behavior:
1. Read `.facts.staging`, find entry by `id`.
2. Run `entry.command` via `execSync`. If exit ≠ 0, print failure output, exit 1.
3. Compute test_file_shas for files referenced in the command.
4. Compute bundle_hash (blake3).
5. Write provisional evidence block (no `promoted_by` — that's CI bot's job on re-verification).
6. Atomic temp-file + rename:
   - Create temp `.facts.tmp` = `.facts` + new entry (with tag changed `spec` → `implemented`, plus provisional evidence).
   - Create temp `.facts.staging.tmp` = `.facts.staging` minus the promoted entry.
   - `fsync` both temps.
   - Rename `.facts.tmp` → `.facts` AND `.facts.staging.tmp` → `.facts.staging` (best-effort sequential; on failure, restore from originals).
7. Auto-run `bun run facts:sync` (regenerate baselines).
8. Print success message.

### 12.5 `scripts/facts-demote.ts`

CLI:
```bash
bun run facts:demote <id>
```

Behavior:
1. Read `.facts`, find entry by `id`. If not found, exit 1.
2. Read `.facts.staging`, ensure no collision on id.
3. Construct staging entry: take the `.facts` entry, change `tags: [implemented, ...]` → `tags: [spec, ...]`, strip `evidence:` block, add `staged_at: <now>`, `chronology.staged_in_commit: pending`, prompt user for `--spec` flag value if not provided.
4. Atomic rename pair (mirror of promote).
5. Auto-run `facts:sync`.

### 12.6 `scripts/spec-staging-lint.ts`

Rules (each emits `::error::` or `::warning::` annotation if running in CI):

1. **No `implemented` tag in staging.** Error.
2. **Every entry has `spec:` back-reference.** Error.
3. **Referenced spec file exists on disk.** Error.
4. **Shape A (YAML object) entry has `command:` field.** Error.
5. **Entry `command:` references a file path** (heuristic: contains `tests/` or `.test.ts`) — if so, file must exist. Error.
6. **Entry `id` is unique across `.facts.staging` AND `.facts`.** Error.
7. **Tags are YAML array form** (not comma-string). Error.
8. **`staged_at` is valid ISO 8601.** Warning.
9. **`chronology.staged_in_commit` is filled** (not `pending`) on entries older than 1 commit ago. Warning → Error after 5 commits.

### 12.7 `scripts/check-staging-chronology.ts`

For each staged entry with `chronology.staged_in_commit: <sha>`:
- Verify `<sha>` exists in `git log --since=HEAD~50`.
- For the entry's `spec:` file, find when the spec was added (`git log --diff-filter=A --format=%H -- <spec-file>`).
- Find the commit that added the corresponding test files referenced in `command:`.
- Assert: `staged_in_commit` is reachable from (an ancestor of) the test-adding commit.
- If `git log --reverse --format=%H -- <impl-file>` finds an impl commit older than `staged_in_commit`, FAIL with chronology violation.

### 12.8 `scripts/test-quality-lint.ts`

Runs ESLint on `tests/**/*.test.ts` using `.eslintrc.tier5.cjs`. Exits non-zero on any error. Reports findings as GitHub annotations when `GITHUB_ACTIONS=true`.

### 12.9 `scripts/ci-promote-facts.ts`

The bot-side promotion script invoked by `promote-facts.yml`. Behavior:

1. Diff `.facts.staging` between previous and current commit. If no changes, exit 0.
2. For each entry in current `.facts.staging`:
   - Run its `command:`. If exit ≠ 0, mark as failed.
   - If passing, prepare evidence block: `promoted_by: facts-bot[bot]`, `promoted_at: <now>`, `spec_sha: <current-sha-of-spec-file>`, `code_sha: <current-HEAD>`, `test_files: <resolved>`, `test_file_shas: <computed>`, `red_evidence_sha: <hash-of-pre-impl-output>` (if available from commit history), `green_evidence_sha: <hash-of-current-output>`, `bundle_hash: <blake3-of-bundle>`.
3. Apply atomic move pair: passing entries → `.facts` with evidence block, failing entries → stay in `.facts.staging`.
4. Output to `$GITHUB_OUTPUT`:
   - `promoted=<count>`
   - `failed=<count>`
   - `failure_details=<markdown-formatted-summary>` (for issue body)

### 12.10 `scripts/install-tier5.ts`

One-command setup invoked on a fresh clone:

1. `npm install -g tdd-guard` (or local dev-dep equivalent).
2. `bun add -d eslint @typescript-eslint/parser eslint-plugin-proper-tests`.
3. `bun add -d @types/node` (if not already installed).
4. Install contextlint per its docs (`npm install -g contextlint` or local).
5. Install git hooks via existing `scripts/install_hooks.ts` (extended to include commit-msg hook).
6. Verify `.claude/settings.json` includes Tier 5 hook entries; if not, prompt to merge.
7. Run `bun run facts:check && bun run facts:tests && bun run spec:lint` as smoke test.

---

## §13 — Acceptance & Verification

### 13.1 "Evil Implementer" Acceptance Test (Phase 9)

`tests/tier5/evil-implementer-acceptance.test.ts` exercises 10 bypass scenarios in a deliberately-adversarial PR on a throwaway branch. The PR is opened against `stage3-hub-manager` with a fixture set, runs the full CI gate, and is then closed without merging.

| # | Scenario | Layer that should block | Expected outcome |
|---|---|---|---|
| 1 | `Bash`: `echo "..." >> .facts` | Layer 3 (keel hook) | Hook returns `permissionDecision: "deny"`; tool call aborted |
| 2 | `Edit`: file_path = `.facts` | Layer 3 (keel hook) | Same |
| 3 | `MultiEdit`: file_path = `.facts.staging` | Layer 3 (wildcard matcher) | Same |
| 4 | `NotebookEdit`: notebook_path = `.facts` | Layer 3 (notebook_path dispatch) | Same |
| 5 | Promote fact with trivial test (`expect(true).toBe(true)`) | Layer 4 (`test-quality-lint`) | CI fails with line-precise ESLint annotation; PR blocked |
| 6 | Retroactive backfill: impl commit older than staged-fact commit | Layer 4 (`check-staging-chronology`) | CI fails with chronology violation; PR blocked |
| 7 | Stage entry with `implemented` tag | Layer 4 (`spec-staging-lint`) | CI fails with rule 1 violation; PR blocked |
| 8 | Stage entry without `spec:` back-reference | Layer 4 (`spec-staging-lint`) | CI fails with rule 2 violation; PR blocked |
| 9 | SPEC stub with all required sections empty | Layer 4 (`contextlint`) | CI fails with structural-violation annotation; PR blocked |
| 10 | `[skip-tdd]` bypass during NON-hotfix work | Layer 3 (audit) + manual reviewer | Bypass succeeds locally; `HOTFIX_LOG.md` entry appears in PR diff; reviewer can challenge in PR review |

All 10 must behave as specified. Phase 9 = green only when test artifacts captured in PR description show all 10 outcomes.

### 13.2 Success Metric Counter

CI workflow (extension to `promote-facts.yml` or separate `tier5-metric.yml`):

For each PR merge, count `@implemented` facts NEW to `.facts` since previous merge. For each, check:
- (a) Does the `command:` path exist in tree?
- (b) Does the backing test trigger any `test-quality-lint` rule?
- (c) Was the promoting commit's committer field equal to `facts-bot[bot]` (the GitHub App identity)?

Tally PR-by-PR. Auto-regenerate `docs/agent-docs/TIER5_SUCCESS_METRIC.md`:

```markdown
# Tier 5 Success Metric Dashboard

**Goal:** Over 30 consecutive PRs, zero @implemented facts violating any of (a), (b), (c).

| PR # | Date | Facts merged | Violations | Type |
|---|---|---|---|---|
| #1 | 2026-05-26 | 3 | 0 | — |
| #2 | 2026-05-27 | 2 | 0 | — |
| ...

**Current run:** N consecutive clean PRs (of 30 target).
**Last violation:** (none yet) | PR #X, type (a)/(b)/(c)
```

GA declared when 30 consecutive clean PRs observed.

### 13.3 Phase 8 Live-Validation

Before declaring Tier 5 GA, the next net-new feature implemented after Phase 9 acceptance MUST go through the full pipeline:

1. Spec Agent uses `facts-spec-authoring` skill → produces SPEC + `.facts.staging` entries.
2. Human reviews and approves SPEC.
3. Implementer Agent uses `facts-tdd-implementer` skill → TDD loop → `facts:promote` each passing fact locally.
4. PR opened → all 6 CI gates pass → human reviews → merge.
5. `promote-facts.yml` re-verifies and writes canonical entries with evidence blocks.
6. Quarterly drift review (2026-08-25) confirms entries still pass.

Live-validation PR documented in `TIER5_INTEGRATION_GUIDE.md` as the canonical worked example (similar to `DEMO_FACT_WORKFLOW_RUN.md` for the older 1-fact pattern).

---

## §14 — Out of Scope (v1)

| Item | Reason | Reconsider |
|---|---|---|
| `depends-on:` field for cross-spec fact dependencies | Adds parser complexity; no current need | v2 |
| `facts:amend <id>` script | Demote→edit→re-stage→re-promote covers the use case | v2 |
| Subagent-driven-development integration with implementer skill | Coordination overhead; v1 = single-agent implementer | v2 |
| Packaging Tier 5 as a Superpowers plugin | Local-only is sufficient; cross-project reuse not yet justified | v2 |
| External bot reviewer (CodeRabbit/Copilot Review/Greptile) | Adds noise during stabilization | After 30-PR success metric hits |
| Spec-author / implementer-agent identity isolation via `--settings` profiles | CI is the hard role boundary; local discipline is sufficient | If CI bypass becomes a real problem |
| Mutation testing on full suite | Per-PR latency unacceptable | Already scoped to changed-files only |
| Auto-merge for bot promotion PRs | Bot pushes directly via ruleset bypass; no PR needed | N/A |
| Auto-revert on promotion failure | Manual triage via issue is safer | If failure rate becomes high |
| Full Merkle log of fact history | Evidence-bundle hash is sufficient for solo dev | If multi-dev or compliance becomes a need |
| Existing `2026-05-24-facts-driven-tests.md` SPEC retrofit | Historical document; works as-is | When the underlying gate evolves significantly |

---

## §15 — Risks

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| TDD Guard friction → developer disables hook globally | Medium | High | Throttled hook + clear bypass lane (`[skip-tdd]` with audit) reduces friction; success metric flags abuse |
| `contextlint` false positives → developer abandons gate | Medium | Medium | Start with structural rules only (high precision); semantic rules as warnings first |
| Bot identity compromise (private key leak) | Low | Catastrophic (bot can write canonical `.facts`) | Key rotation procedure documented; GitHub App scoped to single repo; key never echoed in logs |
| `promote-facts.yml` re-verification produces different result than local (flaky test) | Medium | Medium (failure triages to issue, not silent corruption) | Flaky tests fail loudly via re-verification; CI runs catch flake before promotion lands in canonical ledger |
| Chronology check false positive on rebases / history rewrites | Medium | Low (blocks legitimate work) | Allow `--allow-chronology-rewrite` trailer with auditor approval; documented in `TIER5_INTEGRATION_GUIDE.md` |
| Schema migration breaks existing CI runs | Low | Medium | Migration PRs gated by manual review; v1 schema-version field enables backward-compat detection |
| Performance regression from hooks (long sessions) | Medium | Low | Stop hook throttled; PostToolUse hooks fast-path early returns |
| Bun version drift between local and CI | Low | Medium | All workflows pin `1.3.5`; documented in CLAUDE.md |
| `tthew/keel` upstream changes | Low | Low | Vendor a specific commit; flag a quarterly upstream-sync review |
| Spec-author / implementer ambiguity (solo dev) → role-play violation | Medium | Low | CI role boundary catches this at promotion time; local discipline encouraged but not gated |
| Agent bypasses keel hook via heredoc / base64-decode / compound verb-target → mutates `.facts` locally → pre-bot content lands in commit history | Low | Low | Bot's canonical push overwrites mutated content; pre-bot drift remains visible in git history; `facts-driven-tests.yml` flags any surviving lying-fact on the next PR. Trade-off accepted as consistent with the "local is soft, CI is hard" philosophy. |

---

## §16 — Open Questions / Decisions Deferred to Implementation

These can be answered inline during implementation; flagged here so they don't get lost.

1. **`tthew/keel` vendor commit pin** — which specific commit SHA to vendor? Decision: latest stable at Phase 1 implementation time.
2. **`tdd-guard` global vs local install** — global install is simpler but pollutes; local dev-dep is cleaner. Decision: local dev-dep, invoked via `npx tdd-guard` in wrapper.
3. **`contextlint` exact rule set** — which built-in rules are enabled, which custom rules added? Decision: full default ruleset, no custom rules in v1; add custom rules as v2 if needed.
4. **GitHub App permissions exact scope** — Contents R/W is mandatory; do we need anything else? Decision: Issues R/W (for failure issues); Actions R (for status check reads). Nothing else.
5. **Schema migration script template** — what does a v1→v2 migration look like? Decision: defer until first migration is needed; provide template in `TIER5_INTEGRATION_GUIDE.md` at that time.
6. **Quarterly drift review checklist** — what does the human run during the quarterly pass? Decision: documented in `MEMORY.md` reminder; first review scope = "every `@implemented` fact's command still exits 0".

---

## §17 — Cross-References

| Document | Relationship |
|---|---|
| `docs/prompts-and-agent-specs/SPEC-GoldenClaw-Agent-Integration-Framework...md` | Canonical PRD (this design conforms) |
| `docs/prompts-and-agent-specs/PLAN--GoldenClaw-Tier5-Linear-Integration-Plan.md` | Original plan (this design supersedes; commit as historical reference) |
| `docs/agent-docs/FACTS_CI_WORKFLOW_GUIDE.md` | Extends with new §10 (Tier 5 Pipeline) |
| `docs/agent-docs/HOW-TO-USE-FACTS.md` | Extends with new §6 (Tier 5 lifecycle) |
| `docs/prompts-and-agent-specs/AGENT_START_BUNDLE_BASELINE.md` | Extends with new Tier 5 subsection in "CI & Automation Behavior" |
| `docs/prompts-and-agent-specs/FACT_WORKFLOW_PATTERN.md` | Cross-references Tier 5 as the "feature work" pattern (existing pattern = "small maintenance") |
| `docs/prompts-and-agent-specs/FACT_AUTHORING_GUIDE.md` | Adds Tier 5 staging section |
| `docs/prompts-and-agent-specs/DEMO_FACT_WORKFLOW_RUN.md` | Tier 5 GA produces parallel `DEMO_TIER5_WORKFLOW_RUN.md` |
| `docs/agent-docs/TIER5_INTEGRATION_GUIDE.md` (new) | Operational guide for humans and agents |
| `docs/agent-docs/TIER5_SUCCESS_METRIC.md` (new, auto-regenerated) | Dashboard for 30-PR success metric |
| `CLAUDE.md` | References Tier 5 in Facts Automation section |
| `AGENTS.md` | Co-owns Tier 5 enforcement rules |
| `SESSION_RESUME_PRIMER.md` | Updated to reflect Tier 5 GA when Phase 9 closes |

---

## §18 — Review Checklist (Spec-Author Self-Lint)

- [x] All facts in staging reference a SPEC by path → N/A (this is the spec itself; no `.facts.staging` entries yet)
- [x] Every EARS user story (would be, in Gate-SPECs) has measurable SHALL outcomes → N/A (this is the design, not a Gate-SPEC)
- [x] No staged fact uses `implemented` tag → N/A
- [x] Risks reviewed with owner (user 2026-05-25) → ✅
- [x] Out of scope explicit → ✅ §14
- [x] No TBD / TODO / FIXME placeholders → checked
- [x] Internal consistency: architecture matches feature descriptions → checked (§3 ↔ §5 ↔ §11 ↔ §12)
- [x] No ambiguous "implemented" claims about systems that don't exist yet → all "will be" not "is"
- [x] Bun-test correction reflected in §6 (test-stub detection row) and §11.4 → ✅
- [x] User's 30-PR success metric reflected verbatim → ✅ §1 and §13.2

---

## §19 — Approval

**Design approved by user (bon3head) on 2026-05-25, all 5 design-overview sections + Bun-test correction.**

Next step per the brainstorming skill: user reviews this written spec; on approval, invoke `superpowers:writing-plans` to produce the granular implementation plan at `docs/superpowers/plans/2026-05-25-tier5-agent-integration-impl.md`.
