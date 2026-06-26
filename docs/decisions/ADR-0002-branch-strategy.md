# ADR-0002 — Light solo branch strategy

- **Status:** Accepted
- **Date:** 2026-06-25
- **Deciders:** Justin Poli + Claude Opus 4.8
- **Supersedes (for CanonClaw):** the framework's heavy branch matrix

## Context
The research proposes `main` + `develop` + `feat/` + `fix/` + `arch/` + `hotfix/` with branch
protection on both long-lived branches. For a **single committer** mid-Tier-5 (default branch
`feature/tier5-agent-integration`, remote `bon3head/CanonClaw`), a two-trunk model plus six
branch classes is ceremony that costs velocity (the framework's stated goal is the opposite)
without adding accuracy — there are no concurrent integrators for `develop` to coordinate.

## Decision
Adopt a **light** model:
1. **Stay on `feature/tier5-agent-integration`** as the working line until Tier-5 lands. Do not
   introduce a `develop` branch.
2. When Tier-5 lands, promote to **`main` (protected)** + short-lived **`sprint/<issue>-<slug>`**
   branches (one per Sprint Atom), squash-merged via PR.
3. **No `develop`.** No `arch/` or `hotfix/` proliferation — a production hotfix is a normal
   `fix(...)` PR (or, for a genuine emergency, the audited `[skip-tdd]` marker).
4. **Conventional commits** are already enforced locally by commitlint (ADR-0001 / Phase 2).
5. Branch protection / required checks are applied later via `docs/framework/GITHUB-APPLY.md`
   (PR ruleset only — see that doc's CRITICAL warning about the promote-facts bot).

## Consequences
- **Positive:** minimal overhead; one mental model; PR gates still enforce quality once applied;
  history stays readable via squash + conventional commits.
- **Negative / accepted:** no staging trunk — but a solo dev gains nothing from one. Revisit if
  a second contributor joins.
- **Out of scope here:** actually creating `main`/protection (deferred to the gh runbook +
  Justin's authorization; never pushed by the agent without per-action approval).
