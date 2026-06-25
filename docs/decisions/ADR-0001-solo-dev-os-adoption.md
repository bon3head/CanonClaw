# ADR-0001 — Adopt the Solo Dev OS framework (CanonClaw pilot)

- **Status:** Accepted
- **Date:** 2026-06-25
- **Deciders:** Justin Poli + Claude Opus 4.8
- **Plan:** `~/.claude/plans/quiet-inventing-garden.md`
- **Source research:** `docs/canonclaw-direction/6-25-2026-Research_*` (×2) + `CLAUDE CODE MASTER INGESTION PROMPT.md`

## Context
Three 2026-06-25 research docs propose a "Solo Dev OS" framework (spec-first discipline,
per-project anti-drift docs, Biome + pre-commit, KAME tier routing, an adversarial CI gate,
GitHub-Issues-as-task-brain, ADHD-tuned rhythm). The Master Ingestion Prompt states "reality
always overrules this document." A direct survey found the framework's premises substantially
stale against the repo.

## Decision
Adopt the framework's **durable pillars** on CanonClaw as the pilot — external-memory docs,
sub-second local gate (Biome), a formalized routing doc, composed CI gates, and the
Sprint-Atom workflow — while **preserving every Tier-5 invariant**. Scope is CanonClaw-only;
Nexus / inference-server / laptop rollout is a documented future phase.

## Deviations from the framework (the load-bearing calls)
1. **Groq cloud adversarial review — ACCEPTED deviation from "no cloud telemetry."**
   `MASTER_SPEC` mandates 100% local-first. The framework's Stage-4 review sends PR *diffs* to
   Groq's cloud API. Justin accepted this for velocity; the 2026-06-18 pivot already demoted
   free inference to a swappable port. Only PR diffs egress (never the whole repo); the review
   is hardened per the Microsoft prompt-injection advisory (SHA-pinned actions, least-privilege
   token, no PR-code execution). Revisit if a local reviewer becomes viable.
2. **Husky — REJECTED.** `husky init` sets `core.hooksPath=.husky`, which silently disables the
   existing `.git/hooks/{pre-commit,commit-msg}` chain (facts-baseline check + `[skip-tdd]`
   hotfix auditor). We instead extend the existing `scripts/install_hooks.ts`, which already
   provides Husky's only real benefit (versioned, idempotent, installable hooks).
3. **Biome replacing ESLint — REJECTED; Biome is ADDITIVE.** ESLint
   (`scripts/eslint-rules/no-trivial-literal-expect.cjs`) is the un-fakeable trivial-assertion
   detector and remains the sole linter over `tests/**`. Biome's linter is scoped to `src/**`;
   its formatter runs repo-wide.

Additional reality corrections baked into the plan: KAME lives at
`infra/litellm/litellm-config.yaml` (native LiteLLM rotate/cooldown/fallback) — the framework's
hand-rolled `kame-router.ts` 429 backoff is **redundant and rejected**; CLAUDE.md already exists
(augmented, not created); the "444/500" / "42/1" test baselines are fabricated/stale (real
baseline recorded in `docs/CONTEXT.md`).

## Consequences
- **Positive:** anti-drift external memory; <2s local format/lint gate; PR-gated CI;
  documented provider routing; preserved facts/TDD/audit invariants.
- **Negative / accepted risk:** PR diffs leave the harness to Groq (deviation #1); a second
  formatter (Biome) now coexists with ESLint — kept non-overlapping by linter scoping.
- **Out of scope:** the pre-existing `bash-parser/mirror.test.ts` failure and the
  `dashboard-server.test.ts` flake are logged in `CONTEXT.md` and deferred, not fixed here.
