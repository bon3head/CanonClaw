# Stale Copy Register — CanonClaw

Purpose: name the single canonical checkout so no agent session ever develops from a stale
copy. Scope note: this register is **CanonClaw-only**; entries below marked *(unverified)* are
asserted by the 2026-06-25 research docs but were NOT confirmed on disk in this session (the
laptop/Windows checkouts were not surveyed — that is a documented future phase).

## Canonical copy
- **Path:** `~/projects/CanonClaw` (WSL2 Ubuntu-24.04)
- **Machine:** Windows 11 workstation, WSL2 — primary dev (claude-auto-retry/tmux survival)
- **HEAD:** `bd34725` (2026-06-25)
- **Remote:** `https://github.com/bon3head/CanonClaw.git` · default branch `feature/tier5-agent-integration`
- **Status:** **CANONICAL** — the only checkout to develop from.

## Known / asserted stale copies (DO NOT DEVELOP FROM THESE)
| Path | Machine | Delta from canonical | Verified? | Action |
|---|---|---|---|---|
| `C:\PROJECTS\Loom-Dev\CanonClaw` | Windows 11 native | Historical baseline (per user CLAUDE.md) | Not surveyed this session | Treat as read-only baseline; do not edit concurrently |
| `PROJECTS/Misc/LinkedInAntonio(GoldenClaw-ASH)` | Bluefin laptop | OLD CanonClaw origin copy | *(unverified)* | Mark `STALE.md` when laptop is surveyed |

## Cross-environment notes
- Memory stores are **per-project, not auto-synced** between WSL and Windows.
- A malformed untracked file `C:PROJECTSLoom-Dev…security-extract.ts` (a flattened Windows
  path that became a filename) currently sits in the working tree — a cross-env artifact, not a
  real source file. Logged in `docs/CONTEXT.md` Known Issues; do not stage.
