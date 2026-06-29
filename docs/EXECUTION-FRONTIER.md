# CanonClaw — Execution Frontier (living)

**Mode:** execution convergence (not research expansion). **Updated:** 2026-06-29 · **Session model:** Claude Opus 4.8.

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
- ✅ **OC-2 RECORDED 2026-06-28** ("validate and continue"): ADR-0005 & ADR-0006 = **Rejected (as written)**; ADR-0007 =
  **Superseded by ADR-0008**. The "HIGH-confidence, ready-for-Accept" framing was **falsified** — the architecture assumed
  CanonClaw owns its tool router/inner loop/editor, but `executorPort.ts` is a black-box `run()→{ok,diff,output}`, the
  executor loop is external (OpenCode/A0), and there is no event-emit substrate in `src`. Record:
  [`RATIFICATION-2026-06-28-…`](decisions/RATIFICATION-2026-06-28-ADR-0005-0006-0007.md).
- **Ratify ADR-0008 (Evidence→.facts call-site)** — the re-scoped, decoupled successor to ADR-0007; the **cheapest
  ratifiable unit**. Next OC-1 → run the ADR Ratification Protocol on it. (Build preconditions `facts:unstage` + `facts:sync`
  are build-gated source work, see WAITING.)
- **Owned-runtime (SP4) ADR — to be written** when SP4 opens: it would host the inner execution hooks (H2 salvage-execute,
  H3/H4 guards, in-flight H5 corrections) + the hashline editor (ex-ADR-0006) that are **not buildable over the current
  black-box executor**. Until then only an H1+coarse-H5 pre/post wrap of `executor.run()` is possible (no ADR needed).
- **Provenance-audit arc resume** (paused by operator): pilot subagents, 3 diffs, recover 6 dangling security commits. (BOM §8.)
- **Rotation-gateway build S0+** (ADR-0004 Accepted; first code operator-gated; C-MF2 footprint measure is the S0 gate).
- **[KG pass] ALL FOUR GATES — KG-Organization pass complete (`760ab5b`); residual = operator gates only.**
  Full detail + DONE_WHEN: [`docs/agent-docs/RESUME-2026-06-28-POST-KG-ORGANIZATION.md`](agent-docs/RESUME-2026-06-28-POST-KG-ORGANIZATION.md) §2.
  - **O-1 — dg adoption** — currently **propose-only**; `dg init` collides with `docs/decisions/` (DEC-NNN ≠ ADR-NNNN).
    Adopt only with a relocated decisions dir or an ADR→dg migration. *Operator (06-29): names may be altered to resolve.*
    See WHY-LEDGER §Governance. Always run `dg` with `DECISION_GRAPH_NO_TELEMETRY_NO_UPDATES=1`.
  - **O-2 — wire Ollama why-backend** — `graphify update` is zero-token for **code only**; the docs/why-layer needs an
    LLM backend. *Operator (06-29): backend = **local Ollama** (confirmed).* Blocked on `stack/` landing in WSL (O-4),
    which hosts Ollama. Then: `graphify extract ./docs --backend ollama` → `graphify update .`. Detail: knowledge-graph.md L2.
  - **O-3 — authorize P-1 + P-2 build** (the build-gated extensions):
    - **P-1 — `.facts` provenance emitter** (~120-line, READ-ONLY): emit the spec→code→test→evidence DAG for the L2 graph;
      `scripts/` source work, waits behind docs-only phase + build auth. Rationale + DONE_WHEN: knowledge-graph.md §P-1.
    - **P-2 — graph-refresh git hooks** (`post-commit`/`post-checkout`, AST-only, PID-guarded, **NO Husky**): keep the
      gitignored CRG/Graphify graphs fresh. Slots free (ledger §3.2). Detail: knowledge-graph.md §P-2.
  - **O-4 — ✅ RESOLVED 2026-06-29** — `stack/` (91 files / 604K) extracted from laptop `stage3-hub-manager @ 513cd18`
    via `tar | tar` over `tailscale ssh` (files-only; PAT-bearing git history never touched). skip-worktree cleared;
    committed `1451218`+`df875b4` (backend/infra were already byte-identical to HEAD). Integrity triple-verified.
    **✅ Phase-4 smoke PASS (2026-06-29):** `uv sync` ok · backend `pytest tests/backend` **54 passed/0 fail** · `npm install`
    + `vite build` ok (e2e skipped — needs live Qdrant/Redis). Spec + record: `docs/agent-docs/LAUNCH-PROMPT-stack-extraction.md` + KG ledger §9.
    **This unblocks O-2** (Ollama why-backend — `stack/litellm/` now on disk).

## ░ RESEARCH_DEPENDENCY
- **R-A — hashline spike** (gates ADR-0006 Accept): clear 5 failure modes (collision / line-drift / multi-file / token-
  overhead@32k / guard-precedence) on CanonClaw's corpus. Needs a scratch impl + local model.
- **R-1 — Aider-Polyglot baseline** for CanonClaw's harness on a local Qwen: validates *which* ported mechanisms actually
  help OUR models (whitepaper had no ablation) → confirms the §13.3 P0 ordering before code.
- **R-2 — Memory backend decision (RedisVL+Redis vs current Qdrant)** for `stack/`'s memory subsystem. Orientation +
  priority-doc map ready: [`docs/agent-docs/2026-06-29-REDISVL-MEMORY-INGESTION-ORIENTATION.md`](agent-docs/2026-06-29-REDISVL-MEMORY-INGESTION-ORIENTATION.md).
  Next: ingest §3 priority docs (`/mnt/c/_DEVELOPMENT/redis-vl-python/`) → decide §4 criteria → ADR. Backend change is
  operator-gated (touches `stack/qdrant_gateway.py` + adds a service). Ties to O-2 (memory/inference infra now on disk).

## ░ EXTERNAL
- ✅ **GitHub PAT revoked** (operator-confirmed 2026-06-29; `ghp_…CYcK4Lm1U7`, user `bon3head`). Defense-in-depth token
  patterns added to `.gitignore`; the `stack/` extraction copied files-only and never touched the laptop git remote.
- R-A / R-1 both need a **running local Qwen** (inference infra) + the oh-my-pi benchmark (3rd-party repo).

## ░ WAITING
- **OpenSpec proposal + spec + failing-test list for ADR-0008 (Evidence→.facts call-site)** — waiting on ADR-0008
  ratification (don't spec a build on un-ratified architecture; discovery≠commitment).
- **Build preconditions for ADR-0008:** `facts:unstage` (new reverse op) + `facts:sync` (define/fix the undefined-but-called
  script) — these are `scripts/` source work, **build-gated** (no source edits in the current docs-only phase); waiting on
  operator build authorization *and* ADR-0008 Accept.

## ░ OPTIONAL
- O-4 — fetch arXiv 2604.03515 "Inside the Scaffold" taxonomy (would refine Q4 universality; unblocks nothing).
- Provenance-method skill extraction (gated on that arc's full success).

## ░ COMPLETE (this program, 2026-06-27 → 06-28)
little-coder: structure map · Q1–Q4 grounding · extraction ledger + port matrix + integration map · SA-1/2/3 deep-read +
drift fold-in (§13) · **ADR-0005/0006/0007 drafted (Proposed)**. Cross-arc: consolidation + CONTEXT refresh · dogfooded
skill §10.1. Rotation-gateway: research arc + ADR-0004 (Accepted). Provenance audit: Phase 0 + BOM.
**2026-06-28:** canonical **[ADR Ratification Protocol](ADR-RATIFICATION-PROTOCOL.md)** engineered (Phase 1) ·
**inaugural ratification RAN** — 5 isolated reviewers, merge-not-vote, orchestrator T0-verified → drafted **DENY-as-written
for all three ADRs** ([record](decisions/RATIFICATION-2026-06-28-ADR-0005-0006-0007.md)); awaiting OC-2.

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
| Inline guard hooks (H2/H3/H4) + provenance events over the **current** executor | `executorPort.ts` is black-box `run()→{ok,diff,output}`; turn/tool/edit loop is external (OpenCode/A0); zero `emit` in `src` | RATIFICATION-2026-06-28 (O1, T0) | Only after a CanonClaw-**owned** runtime exists (SP4). Until then only a pre/post `run()` wrap (H1+coarse-H5) is buildable. |
| Promote a model-authored `command` into staging | that field is `execSync`'d in CI under the privileged `facts-bot` identity → injection/privesc | RATIFICATION-2026-06-28 (O8, T0) | Never as-is — separate cited-evidence from any CI-executed command first. |

## Complexity budget (deletion as a success metric)
- ✅ Middleware **7 stages → 5 hook points** (ADR-0005); edit-transport is the Edit tool's concern, not a stage.
- ✅ loop bound + loop-detector + finalize-warn → **one** loop governor (not three counters).
- ✅ No new ledger writer for Evidence→.facts — **reuse** `facts:stage` (ADR-0007).
- ✅ Folded "negative knowledge" + "complexity budget" into THIS file — no separate `REJECTED_DESIGNS.md`/`PROGRAM_STATE.md`.
- **Open watch:** keep the middleware hook set fixed-small (additions need an ADR); fold hashline into the Edit tool, not a new subsystem.

## Next-task heuristic (every review answers this)
> *What is the next highest-confidence agentically-executable task?* — Still **none ungated**; the program is on
> `OPERATOR_GATED` at **OC-2** (the ratification ran and drafted DENY-as-written for all three ADRs). The single operator
> action that moves the most: record the OC-2 verdicts. The drafted forward path is **re-scope, not Accept** — (a) a
> decoupled ADR-0007 call-site (cheapest ratifiable unit, after its security/revert controls), and (b) fold ADR-0005 inner
> hooks + ADR-0006 into a future **owned-runtime (SP4)** decision rather than committing now. The previously-assumed
> "middleware build → EXECUTE_NOW" is **retracted**: it is not buildable over the current black-box executor.
