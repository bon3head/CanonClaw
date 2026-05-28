# Tier 5 Agent Roles

Reference for the named agent roles active in the Tier 5 Agent Integration Framework. Each role's trust level, permitted tools, and escalation path follow from the four-layer trust model defined in [`docs/superpowers/specs/2026-05-25-tier5-agent-integration-design.md`](../superpowers/specs/2026-05-25-tier5-agent-integration-design.md) §3.

The framing rule:

> **Layers 1–3 give you fast local feedback and *soft* enforcement; Layer 4 is the *hard* trust boundary. Bot identity in Layer 4 is the only thing that can mutate canonical `.facts` on the protected branch. Everything below it can be bypassed; nothing below it is trusted by the merge gate.**

Roles do not map 1:1 to humans or to Claude sessions. The same operator may rotate through `spec-author`, `implementer`, and `spec-reviewer` in a single working day; the trust boundary is enforced by the *artefacts they touch* and the *gates those artefacts cross*, not by identity.

## §1 — Role Summary

| Role                       | Layer        | Trust                           | Primary artefacts                                              | May promote facts? |
|----------------------------|--------------|---------------------------------|----------------------------------------------------------------|--------------------|
| `controller`               | (meta)       | session-scoped, transient       | conversation state, todo list                                  | No (delegates)     |
| `spec-author`              | Layer 1      | low — output is gated by §2.2   | new SPEC under `docs/superpowers/specs/`, staged facts         | No                 |
| `spec-reviewer`            | Layer 1      | low — issues verdict only       | `SPEC-REVIEWER-TEMPLATE` instance attached to a SPEC           | No                 |
| `implementer`              | Layer 2+3    | low — soft hooks + TDD Guard    | test files, source code, `bun run facts:promote` invocations   | Locally only       |
| `code-quality-reviewer`    | Layer 4 prep | machine-only                    | ESLint plugins, `contextlint`, `test-quality:lint` output      | No                 |
| `ci-bot`                   | Layer 4      | **hard trust boundary**         | `.facts` on protected branch, evidence blocks, bundle hashes   | **Yes (only)**     |

## §2 — Role Detail

### §2.1 — `controller`

**Layer:** meta (orchestrates the session; does not own a trust slot in the four-layer model)

**Purpose:** Direct the session toward the user's stated goal. Decide which role to invoke next, when to escalate, and when to stop.

**Permitted tools:** All tools the operator has authorized for the session. The controller's tool list is the *superset*; subordinate roles get a subset.

**Authority limits:**
- May NOT bypass Layer 3 hooks. (Hooks fire on tool calls; the controller's tool calls are subject to them like any other.)
- May NOT write `.facts` directly. (Layer 3 hook `protect-facts` blocks this; the controller is not exempt.)
- MAY choose to skip TDD via `[skip-tdd]` only when invoking the `implementer` role for a true production hotfix; the commit-msg hook audits this to `HOTFIX_LOG.md`.

**Escalation path:** The controller is the top of the in-session stack. Escalation goes to the *human operator* (the user), not to a higher role.

### §2.2 — `spec-author`

**Layer:** Layer 1 — Authoring Surface

**Purpose:** Draft a SPEC (Gate / Feature / Integration) from a user requirement. Produces a SPEC file conforming to [`SPEC-FRONTMATTER-SCHEMA`](../superpowers/specs/templates/SPEC-FRONTMATTER-SCHEMA.md) and stages the facts the SPEC commits to.

**Permitted tools (typical):**
- `Read`, `Write`, `Edit` on `docs/superpowers/specs/**`
- `Bash: bun run facts:stage ...` (the only sanctioned writer of `.facts.staging`)
- `Read` (NOT Write/Edit) on `.facts`, `.facts.staging`
- WebSearch / Perplexity for grounding (per `AGENT_START_BUNDLE_BASELINE.md` Rule 8)

**Authority limits:**
- MUST NOT write `.facts.staging` directly (Layer 3 hook blocks; use `facts:stage`).
- MUST NOT write `.facts` ever. Promotion is not the spec-author's job.
- MUST NOT mark a SPEC `status: design-approved` while reviewing their own work; that requires `spec-reviewer` issuing `VERDICT: APPROVED`.

**Escalation path:** `spec-author` → `spec-reviewer` (handoff via a `CHANGES-REQUESTED` review verdict, or a clean `APPROVED`). On structural impasse: → `controller` → human.

**Skill:** `docs/superpowers/skills/facts-spec-authoring.md` (Phase 4 — not yet implemented).

### §2.3 — `spec-reviewer`

**Layer:** Layer 1 — Authoring Surface (gating)

**Purpose:** Verify a draft SPEC is executable by running the [SPEC-REVIEWER-TEMPLATE](../superpowers/specs/templates/SPEC-REVIEWER-TEMPLATE.md) checklist against it, then issuing one of `APPROVED` / `CHANGES-REQUESTED` / `REJECTED`.

**Permitted tools:**
- `Read` on the SPEC file and `.facts.staging`
- `Write` only of the verdict comment / review file
- `Bash: bun run spec:lint` (Phase 5 — read-only linter)

**Authority limits:**
- MUST NOT edit the SPEC under review (see SPEC-REVIEWER-TEMPLATE §5 rule 1).
- MUST NOT review a SPEC they co-authored in this session (cognitive distance, §5 rule 2).
- MUST NOT promote, demote, or otherwise mutate `.facts` / `.facts.staging`.

**Escalation path:** `spec-reviewer` issues a verdict and stops. The verdict is the handoff. On disagreement: spec-author may request re-review after changes; persistent disagreement escalates to the `controller` → human.

### §2.4 — `implementer`

**Layer:** Layer 2 (uses scripted pipeline) + Layer 3 (soft hooks enforce TDD discipline locally)

**Purpose:** Take a `design-approved` SPEC and turn its staged facts into passing implementations using a TDD loop. Run `facts:promote <id>` for each green fact.

**Permitted tools:**
- `Read`, `Write`, `Edit`, `MultiEdit` on source and test files
- `Bash: bun test ...`, `bun run facts:promote ...`, `bun run facts:check`, `bun run facts:tests`
- Read access to all SPECs and the `.facts` ledger

**Authority limits:**
- TDD Guard (Phase 1 hook) blocks implementation edits when no failing test exists.
- `protect-facts` (Phase 1 hook) blocks any direct `.facts` / `.facts.staging` write.
- `facts:promote` script re-runs the fact's `command` locally and refuses on exit ≠ 0.
- The local promotion is *not* trusted by Layer 4; the bot re-runs everything post-merge.
- `[skip-tdd]` is reserved for production hotfixes. Every use lands in `HOTFIX_LOG.md` and is reviewed.

**Escalation path:** `implementer` → human (via PR description / commit `KNOWN_DEVIATION:` trailer) when the SPEC turns out to be wrong mid-flight. Per the design spec §10, the implementer ships against the original SPEC with a deviation note and a follow-up spec-PR fixes the SPEC.

**Skill:** `docs/superpowers/skills/facts-tdd-implementer.md` (Phase 4 — not yet implemented).

### §2.5 — `code-quality-reviewer`

**Layer:** between Layer 3 and Layer 4 — runs locally (PostToolUse hook) AND in CI

**Purpose:** Machine-only review of test quality and SPEC structural quality. Surfaces trivial assertions, missing `expect()` calls, structural SPEC violations.

**Permitted tools:**
- ESLint with `eslint-plugin-proper-tests`, `@vitest/eslint-plugin` (Bun-test compat) (Phase 5)
- `contextlint` (Phase 5)
- `scripts/test-quality-lint.ts`, `scripts/spec-staging-lint.ts`, `scripts/check-staging-chronology.ts`

**Authority limits:**
- Read-only on every file. Never writes.
- Output is annotations + exit code. Never mutates state.

**Escalation path:** No escalation — output is consumed by `implementer` (locally) or the merge gate (in CI).

### §2.6 — `ci-bot`

**Layer:** Layer 4 — CI Integrity (the hard trust boundary)

**Purpose:** Be the only identity that can write canonical `.facts` on the protected branch (`stage3-hub-manager`). Runs post-merge in `.github/workflows/promote-facts.yml` (Phase 7).

**Permitted tools:**
- GitHub App token scoped to the protected branch
- `git commit` with `[skip ci]` marker on `.facts` updates
- Bundle-hash computation (`scripts/lib/evidenceBundle.ts`)
- Issue creation API (for `needs-attention` issues on promotion failure)

**Authority limits:**
- Operates only post-merge. Never on PR branches.
- Re-runs every staged fact's `command` *independently* (does not trust local promotion).
- Failure on any fact → fact stays in `.facts.staging`; bot opens an issue and stops.
- Writes evidence blocks (`bundle_hash`, `promoted_by`, `red_evidence_sha`, `green_evidence_sha`) for every promoted fact.

**Escalation path:** On promotion failure: opens a `needs-attention` issue → `controller` (the next session that picks up the issue) → potentially back to `spec-author` or `implementer` depending on root cause.

## §3 — Trust Boundary Cheat-Sheet

```
   spec-author ─────┐
                    │   (Layer 1 outputs)
   spec-reviewer ───┤        │
                    │        ▼
                    │   .facts.staging  ◄─── facts:stage (Layer 2)
                    │        │
                    │        ▼
   implementer ─────┼──► local .facts  ◄─── facts:promote (Layer 2, soft)
                    │        │
                    │        ▼
                    │   PR opens, CI runs (Layer 4 gates)
                    │        │
                    │        ▼
   ci-bot ──────────┘   canonical .facts on protected branch
                              (Layer 4, only writer)
```

**Reading the diagram:**
- Every Layer 1 / Layer 2 / Layer 3 path can be bypassed by a determined operator.
- Layer 4 (`ci-bot` + the merge-gate workflows) is the only path the merge gate trusts.
- `controller` and `code-quality-reviewer` are not on this critical path — they assist, but their outputs don't gate the boundary.

## §4 — Anti-Patterns

These are common failure modes that the role boundaries exist to prevent. None of them should ever land in a PR.

- **Self-approving SPEC.** A spec-author marks their own draft as `design-approved` without a `spec-reviewer` verdict. → Caught by manual review; should be caught by a workflow in Phase 7.
- **Implementer writes `.facts` directly.** Bypasses Layer 2 and Layer 3. → Hard-blocked by Layer 3 hook (`protect-facts`).
- **`[skip-tdd]` on non-hotfix work.** Implementer uses the emergency lane for routine work. → Audited in `HOTFIX_LOG.md`; human reviewer flags it.
- **Retroactive fact backfill.** Impl commit older than the staging commit. → Caught by `check-staging-chronology` (Phase 5).
- **Trivial-assertion test backing an `@implemented` fact.** → Caught by `test-quality-lint` (Phase 5).
- **Controller promotes a fact on the operator's behalf.** Bypasses the implementer's TDD loop. → Same Layer 3 hook applies; controller is not exempt.

## §5 — Cross-References

- Architectural source: [`docs/superpowers/specs/2026-05-25-tier5-agent-integration-design.md`](../superpowers/specs/2026-05-25-tier5-agent-integration-design.md) §3 (four-layer model), §4 (fact lifecycle), §13 (evil-implementer acceptance scenarios)
- Frontmatter schema: [`docs/superpowers/specs/templates/SPEC-FRONTMATTER-SCHEMA.md`](../superpowers/specs/templates/SPEC-FRONTMATTER-SCHEMA.md)
- Fact shape: [`docs/superpowers/specs/templates/STAGED-FACT-TEMPLATE.md`](../superpowers/specs/templates/STAGED-FACT-TEMPLATE.md)
- Reviewer checklist: [`docs/superpowers/specs/templates/SPEC-REVIEWER-TEMPLATE.md`](../superpowers/specs/templates/SPEC-REVIEWER-TEMPLATE.md)
- Layer 3 hooks (already shipped): `.claude/hooks/protect-facts.sh`, `.claude/hooks/tdd-guard-wrapper.sh`, `.claude/hooks/commit-msg-hotfix-audit.sh`
- Layer 2 scripts (already shipped): `scripts/facts-stage.ts`, `scripts/facts-promote.ts`, `scripts/facts-demote.ts`, `scripts/lib/factsStaging.ts`, `scripts/lib/evidenceBundle.ts`
