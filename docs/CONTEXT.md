# CanonClaw — Context (live project state)

**Last Updated:** 2026-06-25 · **Session model:** Claude Opus 4.8 · **Branch:** `feature/tier5-agent-integration`

> This is external working memory. Read it at session start. Update it at session end
> (see `docs/SOLO-DEV-OS.md`). It exists so no session starts context-blind.

---

## Phase-0 baseline (verbatim ground truth — captured 2026-06-25)

This block is the **sole ground truth** for "no regression" claims. Captured BEFORE any
Solo Dev OS framework change, against HEAD `bd34725`, with the repo otherwise untouched.

```
$ bun test tests/ash tests/ui
 554 pass
 1 fail
 18529 expect() calls
 Ran 555 tests across 114 files. [4.85s]
 (fail) frontend lab worker is a byte-identical mirror of the backend bashParser (backend is canonical)
        tests/ash/safety/bash-parser/mirror.test.ts

$ bun test tests/scripts/ tests/tier5/hooks/
 197 pass
 0 fail          # clean run
 Ran 197 tests across 34 files. [~18s]
 # NOTE: an earlier run showed 196 pass / 1 fail — a FLAKE in the untracked
 #       tests/scripts/dashboard-server.test.ts (WebSocket/timing). Not stable.

$ git log --oneline -5
 bd34725 docs: RESUME primer — F1 contained, Wave-1 fixes F4..F7 queued (paused 99% limit)
 7c0cd32 security(F1): quarantine secret-bearing ANTIGRAV research dump from git
 bf4a039 docs: RESUME primer — Codex-findings triage + Wave-1 fix build (paused at 92% limit)
 1957a7d docs: Codex adversarial/architectural audit reviewer prompt (cross-agent review)
 ba96b56 fix(keys): make the two (live) key-probe tests robust + mask raw keys leaking via labels

$ git status --short
 (5 modified docs; large set of untracked docs/artifacts — pre-existing working-tree noise)
```

The CLAUDE.md §10 documented baseline ("42 pass / 1 intentional eslint RED") is **STALE**:
the suite grew (42→197), the intentional eslint RED is now green, and a new stable failure
exists that §10 never recorded (see Known Issues).

---

## What CanonClaw is
Antonio Sovereign Harness (ASH) — a sovereign, local-first agentic harness whose product/IP
is the **Agentic Fact Sheet**: a cryptographically-linked spec→code→test provenance ledger
(`.facts`) with an un-fakeable merge gate and 8 anti-hallucination layers. Free inference is
a swappable port behind LiteLLM.

## Current state (SP map per CLAUDE.md §0)
- **SP1 — Agentic Fact Sheet:** ✅ complete (deterministic gate layers A–D, opus-reviewed APPROVE).
- **SP2 — Inference Gateway:** hardened (`infra/litellm/litellm-config.yaml`, free-only, native rotate/cooldown/fallback).
- **SP3 — Free-Offload Orchestration:** in progress.
- **SP4 — Custom Go/Bubbletea TUI:** future.
- **Tier 5 (`.facts` procedural enforcement):** Phase 5 paused mid-stream (bun:test → tdd-guard reporter shim is the unblocking action).

## Active Blocker
**TDD-Guard bun-shim WSL2 path resolution — OUT OF SCOPE for framework work; do NOT attempt
the upstream fix during the Solo Dev OS integration.** It is the Tier-5 Phase-5 unblocker,
tracked in `PHASE5_RESUME_PROMPT.md`, and unrelated to this docs/infra work. See the Blocked
Atom Protocol in `docs/SOLO-DEV-OS.md`.

## Known Issues (logged, deferred — NOT fixing now, per 2026-06-25 decision)
| Issue | Where | Nature | Action |
|---|---|---|---|
| Stable test failure | `tests/ash/safety/bash-parser/mirror.test.ts` — "byte-identical mirror of backend bashParser" | Reproducible; predates framework work; possibly tied to recent F1/security-extract changes | **Deferred.** Accepted as Phase-0 baseline. Triage in a separate TDD bugfix task. |
| Flaky test | `tests/scripts/dashboard-server.test.ts` (untracked) | Intermittent WS/timing fail | **Deferred.** Treat as flake; do not gate on it. |
| Working-tree noise | repo root + `docs/` | Many untracked artifacts incl. a malformed Windows-path filename `C:PROJECTSLoom-Dev...security-extract.ts` | **Deferred.** Out of scope; do not stage. |

## Next Sprint Atom
Execute the Solo Dev OS integration plan (`~/.claude/plans/quiet-inventing-garden.md`),
CanonClaw-only pilot, Phases 1–5. One phase = one conventional commit.

## Known Gotchas (things prior sessions got wrong)
- The documented "444/500" and "42/1" test numbers are fabricated/stale — always re-measure.
- Do NOT replace ESLint with Biome: `scripts/eslint-rules/no-trivial-literal-expect.cjs` is the
  load-bearing un-fakeable assertion detector over `tests/**`.
- Do NOT introduce Husky: it sets `core.hooksPath=.husky` and silently disables the existing
  `.git/hooks/{pre-commit,commit-msg}` audit chain.
- `.facts` / `.facts.staging` are write-protected; use `bun run facts:stage/promote/demote` only.
