# Idea-B Validation — Live Ledger (atom verdicts + progress)

**Date opened:** 2026-06-27 · **Plan:** `2026-06-27-IDEA-B-VALIDATION-PLAN.md` · **Mode:** research/docs
only. Fill **additively** — each atom cluster checkpoints here before moving on (drift guard DG-6).

**Verdict legend:** ✅ VALIDATED · ❌ REFUTED · 🔧 REFINED · 🔬 OPEN-SPIKE · ⬜ not started.

---

## Progress log (newest last)
- **2026-06-27** — Phase 0: plan + ledger + dogfood skeletons written; adaptive cron loop created
  (id recorded below); Phase 1 subagent review dispatched. Research clusters A–D not yet started.
- **2026-06-27** — Phase 1 GATE PASSED: verdict MINOR-FIX (no re-review). Applied all 8 fixes: +atoms
  A4/B6/B7/B8; broadened seqthinking mandate (DG-7); +DG-8 (optimality over quirk); Phase-2 branch-state
  preamble; dogfood content contract; Phase-5-before-loop-deletion guard. Loop prompt updated to match.
  Plan FROZEN. Next: Phase 2 cluster A (loop-driven).

## Adaptive loop registry
- Active cron id: **771bc531** (durable, recurring `17 */3 * * *`, created 2026-06-27, auto-expires 7d).
  (Superseded 5da3c0f1 when the plan was frozen post-review.)
- Replacement count: 1 · Last "CURRENT FOCUS": Phase 2 cluster A (runtime/language A1–A4).
- Protocol: each fire self-replaces (CronDelete self + CronCreate adapted successor) and prunes duplicates;
  deletes outright on completion. See PLAN §6.

---

## Atom verdict table

| Atom | Claim (abbrev) | Verdict | Primary source | Pain-point patched (cite) | Clean-room DNA | Notes |
|---|---|---|---|---|---|---|
| A1 | Sidecar = TS/Bun for stack-purity | ⬜ | | | | |
| A2 | OpenCode host vs Crush/Go (ADR-0003) | ⬜ | | | | |
| A3 | Bun OpenAI-compat gateway + streaming feasible | ⬜ | | | | |
| A4 | Front-proxy latency/hop overhead acceptable | ⬜ | | | | added by Phase-1 review |
| B1 | Hexagonal: rotation = infra adapter behind port | ⬜ | | | | |
| B2 | Front-of-LiteLLM seam: per-req key + class cooldown | ⬜ | | | | decision-gating spike |
| B3 | Server-side key custody, masked, off agent context | ⬜ | | | | |
| B4 | KAME 7-class state machine maps to 2026 errors | ⬜ | | | | |
| B5 | Immutable audit log + dual-mode control API | ⬜ | | | | |
| B6 | Sidecar security attack surface hardenable (no HSM) | ⬜ | | | | added by Phase-1 review; feeds categorical-sup |
| B7 | Cooldown state store: file-atomic vs Redis (local-first) | ⬜ | | | | added by Phase-1 review |
| B8 | Sidecar observability (Prometheus + per-decision logs) | ⬜ | | | | added by Phase-1 review |
| C1 | Coexists with factsheet/CI control | ⬜ | | | | |
| C2 | Defeats OpenClaw failure classes (categorical-sup) | ⬜ | | | | |
| C3 | Composable agent-first config beats YAML pain | ⬜ | | | | |
| D1 | KAME portable (license + technical) | ⬜ | | | | |
| D2 | openrouter-mcp consensus reusable for council | ⬜ | | | | |
| D3 | Buffered streaming sidesteps mid-stream limit | ⬜ | | | | |

## Decisive-question rollup
- **Q1 seam (B2/D3):** _pending_
- **Q2 language (A1/A2/A3):** _pending_
- **Q3 moat (C2/C3+council):** _pending_

## Two-recommendation draft (sharpened each phase)
- **REC-1:** _pending atoms_
- **REC-2:** _pending atoms (candidate: Idea A / Go-Crush / no-LiteLLM)_

## Per-atom evidence blocks
_(citations, quotes, file:line — appended as atoms are worked)_
