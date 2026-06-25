# CanonClaw — Architecture (invariants + pointers)

**This file is a map, not a duplicate.** The authoritative architecture lives in the docs
below; this page lists the load-bearing invariants and out-of-scope zones an agent must
respect, and points to the source of truth for each subsystem.

## Authoritative sources (read top-down on any decision)
| Topic | Source of truth |
|---|---|
| Master architectural compendium | `docs/ASH_MASTER_COMPENDIUM_v3.0.md` |
| Sovereign-edition runtime mandates | `docs/MASTER_SPEC.md` + `docs/MASTER_SPEC_RESEARCH.md` |
| Inference port (LiteLLM) | `docs/LITELLM_ARCHITECTURE.md` + `infra/litellm/litellm-config.yaml` |
| Provider routing (this framework) | `docs/KAME-ROUTING.md` |
| Tier-5 facts enforcement | `docs/superpowers/plans/2026-05-25-tier5-agent-integration-impl.md` (plan) + `…-design.md` (design) |
| Doc precedence + facts/hooks law | `CLAUDE.md` §2–§14 |
| Strategic direction | `docs/CANONCLAW_MASTER_TIMELINE.md`, `CLAUDE.md` §0 |

## Stack
TypeScript on **Bun** (test framework `bun:test`, not Jest/Vitest) · Python layer for the
LiteLLM proxy + memory-stack router · `@avcodes/facts` ledger CLI · ESLint 10 (custom AST
rules) · TDD-Guard. Primary entry `src/ash-core/index.ts`.

## Architecture pattern
Clean Architecture (locked): **DOMAIN** = the Agentic Fact Sheet (provenance + un-fakeable
gate + anti-hallucination layers A–H); **APPLICATION** = Plan-and-Execute loop (paid Claude
orchestrates, free executors implement bounded TDD tasks); **INFRASTRUCTURE** = LiteLLM proxy
+ LM Studio + executor adapters, all behind ports. *Sacred Principle: LLMs interpret and
orchestrate; the Fact Sheet validates.*

## Invariants (DO NOT VIOLATE)
1. `.facts` / `.facts.staging` are mutated **only** via `bun run facts:stage|promote|demote`; the
   `protect-facts` hook blocks direct writes. `@implemented` is a verified claim, never a wish.
2. Canonical `.facts` on the protected branch is written by the **CI bot identity only**
   (`promote-facts.yml`, Layer 4) — the single hard trust boundary.
3. TDD-Guard stays strict (one test at a time, RED before GREEN); never relaxed to advisory.
4. The ESLint detector `scripts/eslint-rules/no-trivial-literal-expect.cjs` is the sole linter
   over `tests/**` — it catches trivially-passing assertions. No second linter on those files.
5. Inference is **free-only by construction** at `infra/litellm/litellm-config.yaml`
   (`freeOnlyGuard` is the second line of defence). No paid model id, no key literal.
6. No `git push` without explicit per-action authorization; no `git add -A`; no `--no-verify`.
7. One phase = one conventional commit; co-author line = current session model.

## Module map (orientation)
- `src/ash-core/` — domain core (incl. `dwm/` Hamming-ball index, `ko/` KO compiler, `safety/bash-parser/`).
- `scripts/` — facts pipeline, hooks installer, lints, key checks, dashboard.
- `.claude/hooks/` — Claude Code session hooks (protect-facts, tdd-guard-wrapper, post-tool, stop, commit-msg audit).
- `.git/hooks/` — native git hooks (facts-baseline pre-commit; commit-msg → hotfix audit), installed by `scripts/install_hooks.ts`.
- `infra/litellm/` — the inference port (LiteLLM config + README).
- `memory-stack/src/router/` — Python SLM classifier / SLO optimizer.
- `tests/{ash,ui,scripts,tier5}/` — bun:test suites.
- `.github/workflows/` — `promote-facts.yml`, `spec-staging-lint.yml`, `test-quality-lint.yml` (+ this framework's PR gates).

## Out-of-scope zones (NEVER modify without explicit instruction)
- `.facts`, `.facts.staging` — protected ledger; scripted writers only.
- `.claude/hooks/**`, `.github/workflows/promote-facts.yml` — Layer-3/4 enforcement; touching them is a CI BLOCK without `[approved-invariant-change]`.
- `scripts/eslint-rules/no-trivial-literal-expect.cjs` — load-bearing detector.
- `tools/tdd-guard/**` — vendored TDD-Guard study tree.
- `src/ash-core/**` source logic — this framework is docs/infra only; no source edits.

## ADR index
- `docs/decisions/ADR-0001-solo-dev-os-adoption.md` — adopt Solo Dev OS (CanonClaw pilot) + deviations.
- `docs/decisions/ADR-0002-branch-strategy.md` — light solo branch strategy (Phase 5).
