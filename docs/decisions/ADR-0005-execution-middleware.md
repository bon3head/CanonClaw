# ADR-0005 — Execution Middleware: a substrate-agnostic guard chain

- **Status:** Proposed (operator-gated — commitment/ratification + first code require Justin's authorization)
- **Date:** 2026-06-27
- **Deciders:** Claude Opus 4.8 (proposing) · Justin Poli (ratification pending)
- **Evidence:** `docs/canonclaw-direction/2026-06-27-LITTLE-CODER-EXTRACTION-LEDGER.md` (§0 thesis, §4 integration map,
  §13 subagent fold-in). Method: README + 12 little-coder extension files read first-party + by SA-1/2/3 (code-grounded,
  file:line cited); whitepaper + The Harness Problem + Self-Edit (ACL2023) / QiMeng-PRepair grounding; sequential-thinking
  council; adversarial drift correction (§13).

## Context
little-coder demonstrates that *scaffold-model-fit* runtime guards (output salvage, read-before-edit, write-guard,
quality/loop monitoring, thinking budgets, evidence) materially raise small-model coding reliability (Qwen3.5-9B 19.11%→
45.56% on Aider Polyglot). But it expresses each policy as a **plugin on the foreign `pi` runtime's flat event bus, with
hidden per-extension session state**, and it is **local-only**. CanonClaw needs the *same* reliability across local-small /
free-cloud / premium executors uniformly (Pillars 1–3), and — being a provenance harness — needs every guard decision to be
**auditable**, not a silent prompt injection.

## Decision
Introduce a thin, **substrate-agnostic Execution Middleware**: a small fixed set of **hook points** over *any* executor
adapter, with policies registered as **pure functions** that return a decision and **emit a provenance event**. The
middleware is the seam that unifies Pillars 1–3 (one chain serves local AND cloud) and where the small-model guards live.

**Five hook points (complexity-budgeted — collapsed from the ledger §4 seven-stage sketch):**
1. **H1 `beforeRequest`** — request shaping: thinking-budget (ADR-0006-adjacent), knowledge/skill scoring, evidence inject.
2. **H2 `onProviderOutput`** — output-salvage: parse malformed tool calls **and execute them** (CanonClaw owns its router;
   see ADR-linked risk R-H — salvaged calls clear the **same** `.facts`/action-class gate as native ones).
3. **H3 `beforeToolExec`** — pre-exec guards: write-guard (new-only), read-before-edit; the ASH security gate still owns
   `rm`/`sudo`/etc. (not re-implemented here — see SUPERSEDED in the ledger).
4. **H4 `afterToolExec`** — post-exec hygiene: read-trim, quality capture, evidence capture.
5. **H5 `onTurnEnd`** — quality-monitor assess (empty/hallucinated-tool), **one** loop governor (turn bound + loop signal +
   finalize-warn all feed it — not three counters), bounded retry decision.

**Invariants:** policies are pure + substrate-agnostic (no provider/pi types); every decision is a provenance event;
the hook set is **fixed and small** (additions require an ADR) so the middleware stays a chain, never a framework.

## Consequences
- **Positive:** unifies small-model + free-cloud + premium reliability behind one tested seam; makes guard behaviour
  auditable (the CanonClaw differentiator); guards are independently unit-testable; reversible (policies are removable).
- **Negative / accepted:** one new layer between APPLICATION (Plan-and-Execute) and INFRASTRUCTURE (LiteLLM port +
  adapters). Mitigated by the fixed-small-hook-set invariant + a complexity budget (see EXECUTION-FRONTIER.md).
- **Rejected alternatives:** (a) **adopt `pi` as substrate** — framework lock-in, requires monkey-patching upstream
  (`scripts/patch-pi.mjs`), local-only; (b) **per-adapter ad-hoc guards** — duplication, no uniform audit, drift.
- **Out of scope here:** writing the middleware code. First code is operator-gated; this ADR is the commitment artifact.

## Depends on / enables
Depends on: nothing. **Enables ADR-0006** (edit transport lives behind H3) and **ADR-0007** (EvidenceStore at H1/H4).
