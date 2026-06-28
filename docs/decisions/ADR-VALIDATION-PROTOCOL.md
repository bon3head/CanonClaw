# ADR Validation Protocol — quick-card (derived)

- **Status:** Quick-reference card · **Date:** 2026-06-27 · **Applies to:** every CanonClaw ADR before `Accepted`.
- **CANONICAL SPEC (this card defers to it; on conflict it wins):**
  [`docs/ADR-RATIFICATION-PROTOCOL.md`](../ADR-RATIFICATION-PROTOCOL.md) — the engineered governance specification
  (pipeline, roles, evidence contract, reviewer charters, verdict model, entry/exit + failure gates, operator checkpoints).
- **Research source (provenance):** [`docs/agent-docs/6-27-2026-CHATGPT_RESEARCH-ADR_RATIFICATION_PILLARS.md`](../agent-docs/6-27-2026-CHATGPT_RESEARCH-ADR_RATIFICATION_PILLARS.md).
- **This file is the at-a-glance gate table** kept next to the ADRs — the *engineering gate* ("how we know an ADR deserves
  to exist"), separate from the ADRs themselves (the *architectural decision*, "the what"). For the full contract behind
  any row below, read the canonical spec.

> **Prime objective:** do **not** confirm an ADR — try to **invalidate** it. An ADR is `Accepted` only when no fatal,
> evidence-backed objection survives synthesis. Discovery ≠ commitment; ratification is the transition into code.

## The gate — every ADR must pass all ten pillars
| # | Pillar | Pass criterion (per ADR) |
|---|---|---|
| I | Primary-source grounding | Each load-bearing claim traces to a source; README/LLM/intuition are hypotheses only. |
| II | Prior-art saturation | Competing solutions searched; adopt/adapt/reject recorded with reasons. |
| III | Negative knowledge | Rejected alternatives + complexity budget recorded (see EXECUTION-FRONTIER.md). |
| IV | Adversarial multi-agent review | 5 isolated reviewers (simplification/performance/security/operations/maintainability) try to invalidate; **none see each other** until synthesis. |
| V | Evidence hierarchy | Each claim tagged Tier 0 (repo impl) … Tier 8 (speculation); rest preferentially on 0–3; lower tiers ⇒ explicit uncertainty. |
| VI | Tool diversity | ≥2 modalities triangulate (repo read · scholar/whitepaper · benchmark · seq-thinking · static analysis · subagents). |
| VII | Executable commitment | ADR yields OpenSpec + acceptance criteria + test matrix + failing tests + impl boundary + DoD, or it is incomplete. |
| VIII | Deletion challenge | Can it be deleted / merged / absorbed by an existing primitive / replaced by config or protocol? Must be answered. |
| IX | Reversibility | Migration cost, rollback, exit strategy, lock-in recorded; irreversible ⇒ explicit justification. |
| X | Operator commitment boundary | No code while operator-gated; operator ratification is the formal transition to implementation. |

## Evidence tiers (Pillar V, canonical)
`T0` verified repo impl · `T1` controlled benchmark · `T2` peer-reviewed · `T3` official whitepaper · `T4` official docs ·
`T5` maintainer statement · `T6` community discussion · `T7` hypothesis · `T8` speculation.

## Verdict vocabulary
`APPROVE` (→ Status: Accepted) · `CONDITIONAL` (Accept blocked on a named gate, e.g. a spike) · `DENY` (revise or reject).
A single reviewer's fatal evidence-backed objection blocks APPROVE until resolved or refuted with evidence.

## Workflow (Claude Code, per the protocol §"Claude Code Integration")
atomic claims → evidence (T-tagged) → prior-art → **5 isolated review agents** → **synthesis by merge, not consensus** →
deletion + complexity-budget → update ADR with provenance → Execution Frontier → halt at operator boundary → on
ratification: OpenSpec + failing tests + tasks.

## Ratification records
Each ratification run is recorded at `docs/decisions/RATIFICATION-<date>-<scope>.md` (verdicts + reviewer findings +
evidence tiers), and the outcome is written back into each ADR's **Status** + **Amendments**.
