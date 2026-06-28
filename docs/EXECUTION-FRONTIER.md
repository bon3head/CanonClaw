# CanonClaw — Execution Frontier (living)

**Mode:** execution convergence (not research expansion). **Updated:** 2026-06-27 · **Session model:** Claude Opus 4.8.

> The single backlog that biases the program toward **controlled convergence**: consume validated work until only genuinely
> blocked items remain. Updated after every council / `/loop` / subagent / ADR. Every item moves **right, never left**:
> `Research → Validated → Implementation-Candidate → Executable → Executing → Verified → Integrated`. Canonical state +
> arc index live in [`CONTEXT.md`](CONTEXT.md); evidence lives in each arc ledger — this is the *action queue*, not a
> findings dump. **Rule:** if an `EXECUTE_NOW` item exists, do it before expanding research.

## Classification legend
`EXECUTE_NOW` (autonomous, ungated, moves work right) · `OPERATOR_GATED` (needs Justin: ratify/authorize/first-code/push) ·
`RESEARCH_DEPENDENCY` (blocked on a spike/measurement) · `EXTERNAL` (needs infra/3rd-party action) · `WAITING` (blocked on
another item) · `OPTIONAL` (won't unblock anything) · `COMPLETE`.

---

## ░ EXECUTE_NOW
*(empty — the validated autonomous backlog is consumed; the next moves are operator-gated. This is the intended convergence
point: "systematically consume the validated backlog until only genuinely blocked work remains.")*

## ░ OPERATOR_GATED
- **Ratify ADR-0005 (Execution Middleware) + ADR-0007 (Evidence→.facts).** HIGH-confidence, source-grounded → candidates
  for Accept. Ratification runs the **[ADR Ratification Protocol](ADR-RATIFICATION-PROTOCOL.md)** (10 pillars, 5 isolated
  reviewers, merge-not-vote, operator commitment boundary OC-2). NOTE: the inaugural adversarial review (stage [5]) has **not
  yet completed** — no verdict exists until it does (the protocol forbids recording a verdict from an incomplete review).
  Ratification is the architecture-council/commitment authority (operator). Unblocks the build.
- **little-coder build start (S-LC0).** After ratification: OpenSpec propose the middleware → TDD red-first → first code.
- **Provenance-audit arc resume** (paused by operator): pilot subagents, 3 diffs, recover 6 dangling security commits. (BOM §8.)
- **Rotation-gateway build S0+** (ADR-0004 Accepted; first code operator-gated; C-MF2 footprint measure is the S0 gate).

## ░ RESEARCH_DEPENDENCY
- **R-A — hashline spike** (gates ADR-0006 Accept): clear 5 failure modes (collision / line-drift / multi-file / token-
  overhead@32k / guard-precedence) on CanonClaw's corpus. Needs a scratch impl + local model.
- **R-1 — Aider-Polyglot baseline** for CanonClaw's harness on a local Qwen: validates *which* ported mechanisms actually
  help OUR models (whitepaper had no ablation) → confirms the §13.3 P0 ordering before code.

## ░ EXTERNAL
- 🚨 **Revoke/rotate the leaked GitHub PAT** in the laptop `.git/config` (github.com/settings/tokens) — operator-only.
- R-A / R-1 both need a **running local Qwen** (inference infra) + the oh-my-pi benchmark (3rd-party repo).

## ░ WAITING
- **OpenSpec proposal + spec + failing-test list for the middleware** — waiting on ADR-0005/0007 ratification (don't spec a
  build on un-ratified architecture; discovery≠commitment).

## ░ OPTIONAL
- O-4 — fetch arXiv 2604.03515 "Inside the Scaffold" taxonomy (would refine Q4 universality; unblocks nothing).
- Provenance-method skill extraction (gated on that arc's full success).

## ░ COMPLETE (this program, 2026-06-27)
little-coder: structure map · Q1–Q4 grounding · extraction ledger + port matrix + integration map · SA-1/2/3 deep-read +
drift fold-in (§13) · **ADR-0005/0006/0007 drafted (Proposed)**. Cross-arc: consolidation + CONTEXT refresh · dogfooded
skill §10.1. Rotation-gateway: research arc + ADR-0004 (Accepted). Provenance audit: Phase 0 + BOM.

---

## Negative knowledge (rejected designs — do not rediscover)
| Rejected | Reason | Evidence | Can it ever become valid? |
|---|---|---|---|
| Adopt `pi` as substrate | lock-in, requires monkey-patching upstream, local-only | ledger §0; `scripts/patch-pi.mjs` | No — CanonClaw owns its executor port. |
| Hashline as wholesale `str_replace` replacement | undocumented failure modes | ADR-0006; The Harness Problem | Only after R-A spike → then default, still behind a flag. |
| Port `turn-cap` | duplicates CanonClaw loop governance | §13.1 (SA-2) | No — feed signals to the one governor instead. |
| Port `permission-gate` | weaker than the ASH `action_class` gate | ledger §2.1; [[ash_gate_action_class]] | No — superseded. |
| Port the algorithm cheat-sheet **corpus** | competition-coding, wrong domain | ledger §2.2 | No (corpus). The *scorer* is ADAPT-able. |
| Parallel knowledge/skill **store** | the Fact Sheet + skills registry already exist | §13.2(4) (SA-3) | No — reuse existing stores. |
| `executeUnsafe` side-channel for salvaged calls | bypasses the security gate (R-H) | §13.2(3) (SA-1) | Never. |
| Fork free-llm-gateway (Python) | security defects (raw keys in RAM, mutable audit, TOCTOU) | ADR-0004 | No — clean-room port only. |

## Complexity budget (deletion as a success metric)
- ✅ Middleware **7 stages → 5 hook points** (ADR-0005); edit-transport is the Edit tool's concern, not a stage.
- ✅ loop bound + loop-detector + finalize-warn → **one** loop governor (not three counters).
- ✅ No new ledger writer for Evidence→.facts — **reuse** `facts:stage` (ADR-0007).
- ✅ Folded "negative knowledge" + "complexity budget" into THIS file — no separate `REJECTED_DESIGNS.md`/`PROGRAM_STATE.md`.
- **Open watch:** keep the middleware hook set fixed-small (additions need an ADR); fold hashline into the Edit tool, not a new subsystem.

## Next-task heuristic (every review answers this)
> *What is the next highest-confidence agentically-executable task?* — Currently **none ungated**; the program is converged
> on `OPERATOR_GATED`. The single operator action that unblocks the most: **ratify ADR-0005 + ADR-0007** → then the
> middleware build (OpenSpec → TDD) becomes `EXECUTE_NOW`.
