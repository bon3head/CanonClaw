# Agentic Completion Contract — AI Hub Manager Build

> Governs autonomous execution of the Hub Manager plan (`stack/ai-hub-manager/`,
> Phases 8.2 → 10). Mirrored in `.facts` (`## agentic completion contract`) and
> in agent memory (`feedback-agentic-contract`). Do not delete.

## Per-Phase Loop

Every phase advances ONLY when **both** agentic continue-conditions hold:

1. **TDD GREEN PASS** — tests written red-first (watched fail for the right
   reason), then minimal implementation to green. Full suite still green; output
   pristine (no warnings/errors).
2. **.FACTS ALIGNMENT** — `facts check` run; the phase's command-facts pass;
   manual facts verified line-by-line against the code; phase facts promoted
   `@spec` → `@implemented`. **No fact is ever removed** — only retagged or, if
   reality refines a fact, edited to stay true.

After both: update `.facts` so it reflects the true state as context evolves.

## Major-Phase Gate

After each **major** phase — Phase 8 (backend, end of 8.6), Phase 9 (frontend),
Phase 10 (docker) — dispatch an **independent subagent review** before continuing.

## The Three Non-Negotiables for Declaring SUCCESS (in order)

1. `superpowers:verification-before-completion` — final evidence pass.
2. **Full test suite GREEN** — end-to-end AND unit.
3. **All facts accomplished** — every fact `@implemented`/verified, with **no
   fact removed**.

Success is not declared until all three are satisfied, in order, with evidence.

## Final Mandate — Categorical-Superiority E2E Gate

Categorical superiority over OpenClaw is **not proven by unit facts alone.**
The build is complete, and ASH may be declared "the best architecture" / better
than OpenClaw, **only** when the `## ash categorical superiority — e2e` section
of `.facts` is **fully green** — every end-to-end fact `@implemented` and
passing against the assembled harness.

This e2e gate runs **last** (after every stage is built) and must be
**extensive** — many end-to-end flows, each proving a real OpenClaw failure
class is categorically defeated (CVE-2026-44118 header spoofing, TOCTOU
symlink swap, audit tampering, egress exfiltration, runaway loops, token
forgery). No declaration of completion or superiority is valid until this
section passes in full, verified with `facts check` and a
`superpowers:verification-before-completion` pass.
