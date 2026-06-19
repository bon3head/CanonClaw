# A0 Bridge — Phase 1 Proof Evidence

**Date:** 2026-06-17  **Branch:** `a0/impl`  **Result:** ✅ Single-task Claude→A0 bridge proven end-to-end.

## What was proven
Claude authored a FAILING test; an Agent Zero free-inference agent implemented the code to pass it; host
gates + Claude review verified it; committed — and A0 never touched `.facts`.

## The task (dogfood — a real Phase 2 driver helper)
- Target: `scripts/lib/a0Dispatch.ts` → `buildDispatchBody(task)`. Encodes the real A0 `/api/api_message`
  invariant that `project_name`/`agent_profile` are first-message-only; on continuation send `context_id`.
- Test (Claude, red-first): `tests/scripts/a0Dispatch.test.ts`, 3 cases. Commit `eccb813`.
  Verified RED for the right reason ("Cannot find module '../../scripts/lib/a0Dispatch'").

## The bridge run
- Dispatch: `POST /api/api_message`, `project_name=canonclaw`, model `openrouter/free`.
- A0 `context_id`: `QrnI5DI5`. KAME rotated key `k65d13` (`Chat|free ✅`).
- A0 used its `text_editor` tool to write `scripts/lib/a0Dispatch.ts` (50 lines) — and **only** that file
  (`git status`: single untracked file). Impl commit `6b82b50`.
- Repair loops needed: **0** (first attempt passed).

## Gate + review
- Cited test: **3/3 GREEN** (fresh re-run confirmed).
- Full suite: 2 failures — `check-api-keys CLI (live)(human)` (flaky ~5s timeout; **also fails/times out
  in the main checkout**) and an `install_hooks` harness test (no such file under `tests/scripts/`;
  cwd/git artifact). Both **pre-existing**, not caused by the pure data helper.
- Claude review: exact contract, minimal diff, no invented APIs, test + `.facts` untouched. **Approved.**
- `.facts`/`.facts.staging`: untouched across all a0-bridge commits.

## Notes carried to Phase 2
- The container has **no `bun`** → A0 edits only; the **host is the sole test gate**.
- A0 writes files as **root** (container uid 0). Host can read/stage/commit them, but the driver should
  `chown` A0-created files to uid 1000 so the host can also edit them when needed.
- `openrouter/free` rambled in its visible reasoning but produced **correct** code; the gate caught
  nothing wrong. Pin `qwen3-coder:free` per-project for harder tasks if quality dips.
- The bridge invariants are now themselves test-backed (`buildDispatchBody`) — reuse in `a0-dispatch.ts`.
