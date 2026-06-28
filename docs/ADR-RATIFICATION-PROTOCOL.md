# ADR Ratification Protocol

**An engineering governance specification for the research → commitment transition.**

- **Status:** Canonical governance specification (active).
- **Version:** 1.0 · **Date:** 2026-06-27 · **Owner:** CanonClaw architecture council (operator: Justin Poli; orchestrator: Claude Code).
- **Type:** Process specification. **This is _not_ an ADR** — it is the procedure every ADR must survive before it earns `Accepted`.
- **Research source (provenance):** [`docs/agent-docs/6-27-2026-CHATGPT_RESEARCH-ADR_RATIFICATION_PILLARS.md`](agent-docs/6-27-2026-CHATGPT_RESEARCH-ADR_RATIFICATION_PILLARS.md) (the ten-pillar prose this spec engineers).
- **Quick-reference card (next to the ADRs):** [`docs/decisions/ADR-VALIDATION-PROTOCOL.md`](decisions/ADR-VALIDATION-PROTOCOL.md) — one-screen gate table; defers to this document for the contract.
- **Companions:** [`docs/EXECUTION-FRONTIER.md`](EXECUTION-FRONTIER.md) (the action queue + negative-knowledge + complexity budget) · [`docs/CONTEXT.md`](CONTEXT.md) (live state) · `docs/decisions/ADR-*.md` (the decisions this protocol gates).

> **Prime directive.** The objective of ratification is **not to confirm an ADR — it is to try to invalidate it.** An ADR is `Accepted` only when no fatal, evidence-backed objection survives synthesis. Discovery may run forever; commitment may not. **Ratification is the formal transition from research into code.**

---

## 0 — How to read this document

| If you are… | Read |
|---|---|
| Running a ratification right now | §4 pipeline → §7 pillars → §8 review → §9 verdict → Appendix A checklist |
| Writing an ADR that will be ratified | §6 evidence model + §10 artifacts (ADR schema) |
| Acting as an isolated reviewer | §8 + Appendix B (context-package contract) |
| The operator deciding to commit | §13 operator checkpoints + §9 verdict model |
| Mechanizing this in Claude Code | §14 integration |
| Looking for what halts a ratification | §12 failure gates |
| Extracting the reusable skill (much later) | §16 deferred meta-task |

This spec is written as **contracts and gates**, not prose. Where a section says *"MUST"* it is a failure gate (§12). *"SHOULD"* is a strong default that requires a recorded reason to skip.

---

## 1 — Purpose & scope

### 1.1 Purpose
Govern the transition of an architectural proposal from **research artifact** to **ratified, implementable commitment**, while minimizing four failure modes the process is explicitly designed to defeat:

1. **Architectural drift** — decisions accreting without a recorded reason.
2. **Confirmation bias** — evidence gathered to support a foregone conclusion.
3. **Novelty bias** — preferring a new mechanism over an existing primitive.
4. **Unnecessary complexity** — abstractions that do not pay for their maintenance, operations, and migration cost.

### 1.2 In scope
- The lifecycle, gates, artifacts, and roles for ratifying **any** CanonClaw ADR.
- The evidence contract every architectural claim must satisfy.
- The adversarial multi-agent review procedure and its synthesis rule.
- The operator commitment boundary and the handoff into OpenSpec + failing tests.

### 1.3 Out of scope (non-goals)
- **Implementation.** This protocol stops at the operator boundary; it produces *executable commitments*, not code.
- **Reopening settled decisions** absent stronger contradictory evidence (§6.6).
- **Replacing `.facts` discipline** — `@implemented` promotion remains CI-bot-only (Tier-5 trust boundary, unchanged).
- Being a substitute for OpenSpec; OpenSpec is the *downstream* artifact a ratified ADR generates (§7, Pillar VII).

### 1.4 Relationship to existing CanonClaw governance
- Layers **above** the per-phase agentic contract (`AGENTIC_CONTRACT.md`): that governs *implementation* loops; this governs whether implementation may begin at all.
- Feeds the **OpenSpec ↔ .facts** protocol (project `CLAUDE.md` §13): a ratified ADR is the precondition for `/opsx:propose`.
- Consumes and updates the **Execution Frontier**: ratification moves an item from `OPERATOR_GATED` to `EXECUTE_NOW`.

---

## 2 — Definitions & vocabulary

| Term | Meaning |
|---|---|
| **ADR** | Architecture Decision Record (`docs/decisions/ADR-NNNN-*.md`). The unit of commitment. |
| **Ratification** | The full run of this protocol against one or more ADRs, ending in an operator verdict. |
| **Atomic claim** | A single load-bearing assertion an ADR depends on, stated so it can be independently evidenced and attacked. |
| **Evidence tier** | `T0`…`T8` confidence rank of a source (§6.1). |
| **Reviewer** | An isolated subagent assigned exactly one adversarial lens (§8). |
| **Synthesis** | The merge (not vote) of reviewer findings into per-ADR objections and verdict (§8.4). |
| **Fatal objection** | An evidence-backed defect that, unresolved, makes the ADR unsafe to implement — blocks `APPROVE` (§9.3). |
| **Verdict** | `APPROVE` / `CONDITIONAL` / `DENY` (§9). |
| **Ratification record** | The durable artifact of one ratification run (`docs/decisions/RATIFICATION-<date>-<scope>.md`, Appendix C). |
| **Operator boundary** | The point past which no code is written without explicit operator authorization (§13, Pillar X). |
| **Orchestrator** | Claude Code, which runs the pipeline, spawns reviewers, and synthesizes — but does **not** cast the commitment verdict. |

---

## 3 — Fundamental principles

**P1 — Discovery ≠ Commitment.** Research discovers possibilities; ratification commits engineering resources. No code is justified by intuition, precedent, convenience, popularity, or "seems correct." Every line of future code traces to an `Accepted` ADR.

**P2 — Evidence before opinion.** Every architectural claim ships with its evidence provenance and tier. An unsourced claim is a hypothesis (`T7`), not a basis for commitment.

**P3 — Independent verification.** No decision rests on a single source, a single reviewer, a single reasoning chain, or a single tool. Confidence emerges from **convergence** of independent methods (Pillars IV, V, VI), not from repetition of one reasoning chain.

---

## 4 — The ratification pipeline

A ratification is a state machine. Each transition has a **gate**; the gate's exit criteria MUST be met to advance. Work only ever moves **right**.

```
[0] PROPOSED ADR(s)
      │  gate: ADR exists with the §10 schema (Context/Decision/Consequences/Evidence/Reversibility)
      ▼
[1] ATOMIC DECOMPOSITION          (Pillar I)
      │  gate: every load-bearing claim extracted as an atomic, attackable statement
      ▼
[2] EVIDENCE COLLECTION           (Pillars I, V)
      │  gate: each atomic claim has ≥1 evidence row, tiered T0–T8; contradictions logged
      ▼
[3] PRIOR-ART SATURATION          (Pillar II)
      │  gate: Adopt/Adapt/Reject/Unknown matrix complete; "why not the existing solution?" answered
      ▼
[4] NEGATIVE-KNOWLEDGE + BUDGET   (Pillars III, VIII)
      │  gate: rejected alternatives recorded; deletion challenge answered; complexity budget tallied
      ▼
[5] ADVERSARIAL REVIEW            (Pillar IV)   ── parallel, isolated reviewers ──
      │  gate: all required reviewers returned findings; none saw another's conclusions
      ▼
[6] SYNTHESIS (merge, not vote)   (Pillars IV, V, VI)
      │  gate: findings merged → per-ADR objection list with tiers; fatal objections flagged
      ▼
[7] EXECUTABLE-COMMITMENT CHECK   (Pillar VII)
      │  gate: each survivable ADR is translatable to OpenSpec + acceptance criteria + failing tests
      ▼
[8] REVERSIBILITY PASS            (Pillar IX)
      │  gate: migration/rollback/exit/lock-in recorded; irreversible commitments justified
      ▼
[9] EXECUTION FRONTIER UPDATE     (Pillar X)
      │  gate: each ADR classified; verdict drafted (APPROVE/CONDITIONAL/DENY) with evidence
      ▼
[10] OPERATOR RATIFICATION        (Pillar X)   ◄── the commitment boundary; operator-only
      │  gate: operator records verdict; ratification record written; ADR Status updated
      ▼
[11] EXECUTABLE HANDOFF
         OpenSpec proposal → acceptance criteria → failing tests → implementation tasks
```

**Re-entry rule.** A `CONDITIONAL` verdict (e.g., gated on a research spike) re-enters at the stage that produces the missing evidence (commonly [2]/[5]) when that evidence arrives; it does not restart at [0].

---

## 5 — Roles & responsibilities

| Role | Owns | MUST NOT |
|---|---|---|
| **Orchestrator** (Claude Code) | Decompose claims; gather evidence with tiers; saturate prior art; spawn isolated reviewers; synthesize by merge; run deletion/complexity/reversibility passes; draft verdicts; write the ratification record; halt at the operator boundary. | Cast the commitment verdict; write implementation code; let reviewers see one another; promote `@implemented`; weaken a gate to "advisory." |
| **Reviewer** (isolated subagent) | Attack the ADRs through exactly one lens; cite evidence tiers; return per-ADR KEEP/CUT/CONDITION + any FATAL objection. | See other reviewers' output; soften findings for agreement; invent evidence; exceed the assigned lens. |
| **Operator** (Justin) | Read the ratification record; accept/condition/deny each ADR; authorize the transition into code; authorize any push. | (No prohibitions — the operator is the commitment authority.) |
| **CI bot** (`facts-bot[bot]`) | Post-merge ratification of staged facts (Tier-5). | Be conflated with this protocol — CI ratifies *facts*, this protocol ratifies *ADRs*. |

**Separation-of-duties invariant:** the agent that *proposes* an ADR also *orchestrates* its attack, but a different isolated context performs each *review*, and a human casts the *commitment*. No single context both writes and approves a decision.

---

## 6 — Evidence model (the evidence contract)

### 6.1 Evidence tiers (Pillar V, canonical)
| Tier | Source class | Use |
|---|---|---|
| **T0** | Verified repository implementation (read at `file:line`) | Strongest. Preferred basis. |
| **T1** | Controlled benchmark / empirical measurement | Strong; note conditions + whether ablated. |
| **T2** | Peer-reviewed literature | Strong. |
| **T3** | Official whitepaper / first-party design doc | Good. |
| **T4** | Official documentation | Good. |
| **T5** | Maintainer statement (issue/PR/talk by a maintainer) | Moderate. |
| **T6** | Community discussion (forum/issue thread) | Weak; corroborate. |
| **T7** | Hypothesis (reasoned but unsourced) | Generates work; never *justifies* an ADR alone. |
| **T8** | Speculation | Flag explicitly; never load-bearing. |

**Rule.** Load-bearing claims SHOULD rest on **T0–T3**. Where a claim rests on T4+ or below, the ADR MUST state the uncertainty explicitly and (if T7/T8) name the experiment that would raise the tier.

### 6.2 The atomic-claim → evidence table (required artifact)
Every ADR carries (in-line or linked) a table of this shape:

| Claim ID | Atomic claim | Evidence (location) | Tier | Freshness | Contradictory evidence | Open question |
|---|---|---|---|---|---|---|
| C-1 | … | `file:line` / URL+date / DOI | T0–T8 | date checked | … or "none found" | … or "—" |

Contracts: **location** must be re-checkable (path+line, URL+fetch-date, or citation). **Freshness** is the date the source was verified (web sources decay). **Contradictory evidence** must be searched for, not assumed absent — record "none found after searching X" rather than leaving blank.

### 6.3 Claim atomization (Pillar I gate)
A claim is *atomic* when it asserts exactly one thing that could be independently true or false. Split compound claims ("hashline is faster **and** safer") into separate rows. Each ADR's `Decision` must be reconstructable from its atomic claims.

### 6.4 Primary-source preference (Pillar I)
Repository impl > reference impl > spec/RFC > peer-reviewed > whitepaper > official docs > maintainer > community > intuition. **README/marketing/LLM-output are hypotheses (T7) until corroborated by a higher tier.**

### 6.5 Tool diversity (Pillar VI — anti-monoculture)
No single tool is the sole source of truth. A load-bearing claim SHOULD be triangulated by **≥2 distinct modalities** from: repository inspection / code archaeology · scholar/arXiv/whitepaper · benchmark data · sequential reasoning to reconcile conflicts · static analysis · isolated subagents · clean-room extraction · spec comparison (RFC/OpenAPI) · external-model cross-check. Confidence comes from **convergence**, not from re-running one chain.

### 6.6 Reopening a settled decision
An `Accepted` ADR is reopened **only** on presentation of evidence at a tier **equal or higher** than the evidence that accepted it, that contradicts a load-bearing claim. Lower-tier doubt is logged as an open question, not a re-opening.

---

## 7 — The Ten Pillars (engineered)

Each pillar below is specified as: **Objective · Entry · Activities · Required artifact(s) · Pass criteria · Failure gate · Claude Code mechanization.** A pillar's *Pass criteria* is what the corresponding pipeline gate (§4) checks.

### Pillar I — Primary-source grounding
- **Objective:** every architectural assertion originates from verifiable evidence.
- **Entry:** proposed ADR(s) exist.
- **Activities:** decompose into atomic claims; locate the strongest available source for each; tier it; search for contradicting evidence.
- **Artifact:** §6.2 evidence table per ADR.
- **Pass:** every load-bearing claim has ≥1 tiered evidence row; none rests solely on T7/T8 without an explicit uncertainty note.
- **Failure gate:** any load-bearing claim sourced only to README/LLM/intuition with no corroboration.
- **CC mechanization:** `Read`/`Grep` for repo (T0); `mcp__narsil__*` / `mcp__rust-analyzer__*` for static facts; `context7` / `docs-rs` for library contracts; `perplexity` + `WebFetch` for T2–T5 with fetch dates; `sequential-thinking` to reconcile.

### Pillar II — Prior-art saturation
- **Objective:** assume the problem is already solved; burden is to show why existing solutions are insufficient.
- **Entry:** atomic claims known.
- **Activities:** search GitHub, arXiv, Scholar, RFCs, official docs, production systems, adjacent domains; ask *who solved this first / differently / why; which design survived production; which failed; which tradeoffs recur.*
- **Artifact:** **Prior-Art Matrix** — `Adopt | Adapt | Reject | Unknown`, each row with reason + evidence + complexity avoided.
- **Pass:** matrix complete; the "why not adopt the closest existing solution?" question is answered with evidence.
- **Failure gate:** a novel mechanism proposed where a comparable, lower-cost prior solution exists and was not evaluated.
- **CC mechanization:** `perplexity_search`/`perplexity_ask`, `WebFetch` (arXiv/repos), clean-room extraction subagents, `mcp__context7__*` for canonical APIs.

### Pillar III — Negative knowledge
- **Objective:** record rejected paths so they are not rediscovered.
- **Entry:** prior-art matrix exists.
- **Activities:** enumerate rejected architectures, abstractions, dependencies, middleware, frameworks, protocols, APIs.
- **Artifact:** the **negative-knowledge table** in `EXECUTION-FRONTIER.md` (single home — no separate `REJECTED_DESIGNS.md`). Each row: reason · evidence · cost · risk · failure mode · *"can it ever become valid?"*
- **Pass:** every rejection has a reason **and** evidence **and** a reversibility note.
- **Failure gate:** a rejection recorded as opinion ("felt heavy") with no evidence or failure mode.
- **CC mechanization:** append to `EXECUTION-FRONTIER.md`; cross-link the ADR's `Rejected alternatives`.

### Pillar IV — Adversarial multi-agent review
*(Full procedure in §8.)*
- **Objective:** independent reviewers try to break the ADR; no reviewer critiques their own work.
- **Entry:** evidence table + prior-art + negative knowledge complete (reviewers receive these, nothing else).
- **Activities:** spawn the five required reviewers (+ optional domain reviewers) in **isolation**; each attacks one lens.
- **Artifact:** one findings file per reviewer (Appendix B return contract).
- **Pass:** all required reviewers returned findings; isolation preserved (no reviewer saw another's output before synthesis).
- **Failure gate:** a missing reviewer; or any reviewer primed with another's conclusions.
- **CC mechanization:** parallel `Agent` dispatches (one lens each), distinct context packages, write to distinct paths.

### Pillar V — Evidence hierarchy
- **Objective:** make confidence legible and comparable.
- **Entry:** evidence rows exist.
- **Activities:** tier every claim (§6.1); rank the ADR's overall confidence by its weakest load-bearing claim.
- **Artifact:** tier column in §6.2; an ADR-level "rests on Tn evidence" line.
- **Pass:** ADR declares its evidence tier; low-tier load-bearing claims carry explicit uncertainty + a tier-raising experiment.
- **Failure gate:** an ADR claiming high confidence whose weakest load-bearing claim is T7/T8.

### Pillar VI — Tool-diverse verification
- **Objective:** defeat single-tool error.
- **Entry:** load-bearing claims identified.
- **Activities:** triangulate each with ≥2 modalities (§6.5).
- **Artifact:** evidence rows that name *distinct* tools/methods per claim.
- **Pass:** load-bearing claims show convergence across ≥2 modalities.
- **Failure gate:** the entire ADR rests on one tool / one reasoning chain.

### Pillar VII — Executable commitment
- **Objective:** an accepted ADR must mechanically become engineering work.
- **Entry:** ADR survived review + deletion + reversibility.
- **Activities:** derive OpenSpec scope, acceptance criteria, observable behaviors, test matrix, **failing tests**, implementation boundary, Definition of Done.
- **Artifact:** an "Executable Commitment" block (Appendix A item 7) — the OpenSpec/test skeleton (authored at handoff, not now).
- **Pass:** the ADR is translatable to the above without inventing new decisions.
- **Failure gate:** an ADR that cannot be expressed as acceptance criteria + failing tests is **incomplete** — it returns to drafting.

### Pillar VIII — Deletion challenge
- **Objective:** prefer simplicity over novelty; make every abstraction justify its existence.
- **Entry:** decision drafted.
- **Activities:** for each abstraction the ADR introduces, answer: *Can it be deleted? Merged? Absorbed by middleware/an existing primitive? Replaced by composition? By configuration? By a protocol instead of a framework? Can it be smaller while preserving behavior?*
- **Artifact:** a deletion-challenge answer set + a **complexity budget** (lines, concepts, operational/maintenance/migration/testing burden) recorded in `EXECUTION-FRONTIER.md`.
- **Pass:** every introduced abstraction has an explicit "cannot be deleted/merged because …" with evidence.
- **Failure gate:** any abstraction whose deletion questions are unanswered.

### Pillar IX — Reversibility analysis
- **Objective:** keep commitments exitable.
- **Entry:** decision drafted.
- **Activities:** record migration cost, rollback procedure, exit strategy, vendor lock-in, protocol portability, data-migration implications, operational recovery.
- **Artifact:** a `Reversibility` block in the ADR.
- **Pass:** all seven recorded; any **irreversible** element carries explicit justification.
- **Failure gate:** an irreversible commitment with no justification, or missing rollback.

### Pillar X — Operator commitment boundary
- **Objective:** research and implementation are distinct phases; the operator gates the transition.
- **Entry:** pipeline stages [1]–[9] complete; verdicts drafted.
- **Activities:** classify each ADR on the Execution Frontier; present the ratification record; **halt**.
- **Artifact:** updated Execution Frontier + ratification record awaiting operator verdict.
- **Pass:** operator records `APPROVE`/`CONDITIONAL`/`DENY`; ADR Status updated.
- **Failure gate:** **any** implementation begun while an ADR is `OPERATOR_GATED`. (Hard stop.)

---

## 8 — Adversarial multi-agent review protocol (Pillar IV, expanded)

### 8.1 Isolation rules (invariants)
1. Each reviewer receives **only** the context package (§8.3) — never another reviewer's output, never the orchestrator's provisional verdict.
2. Reviewers run **in parallel**, write to **distinct** files, and do not communicate.
3. The orchestrator does not reveal its own lean until **after** all findings are collected (§8.4).
4. A reviewer that cannot complete (tool/limit failure) is **re-dispatched**; its absence is a §4 gate failure, **not** a silent skip. *(History: a prior run lost all five reviewers to a session limit at 0 tokens — that run did not pass the gate and produced no verdict. Never record a verdict from an incomplete review.)*

### 8.2 Required reviewers (charters)
| Lens | Attacks | Representative questions |
|---|---|---|
| **Simplification** | The existence of each abstraction | Can this disappear? Can middleware/an existing primitive absorb it? Can these ADRs merge? Can config replace code? |
| **Performance** | Runtime cost | Latency, memory, parallelism, scaling, concurrency, failure amplification, token overhead at the real context window. |
| **Security** | Trust + custody | Attack surface, secrets/key custody, trust boundaries, privilege escalation, supply chain, prompt injection, tampering, gate-bypass side channels. |
| **Operations** | Run-time reality | Deployment, recovery, observability, telemetry, rollback, monitoring, silent drift, maintenance, "can a bad guard be observed and disabled?" |
| **Maintainability** | Future cost | Coupling, evolution, documentation, testability, API stability, migration, the tax of dual code paths. |

**Optional domain reviewers** (spawn when the ADR touches the domain): compiler, distributed systems, database, ML, networking, language runtime.

### 8.3 Context-package contract (what each reviewer gets)
Exactly: (a) the problem statement; (b) the ADR file path(s) to read; (c) the evidence ledger path(s); (d) **one** lens with its specific questions; (e) the mandate — *try to invalidate, cite evidence tier T0–T8, give a per-ADR KEEP/CUT/CONDITION verdict, flag any FATAL objection*; (f) the output file path + a fixed-length return summary. *(Full template: Appendix B.)*

### 8.4 Synthesis — merge, not vote
- **Merge, do not average.** A single reviewer's evidence-backed objection is **not** outvoted by four approvals; it is either **resolved** (the ADR is amended) or **refuted with higher-tier evidence**.
- Cluster findings per ADR; tag each objection with its evidence tier and the lens that raised it.
- Classify each objection: **FATAL** (blocks APPROVE), **CONDITION** (APPROVE gated on a named action/spike), **NOTE** (record, non-blocking).
- Output: a per-ADR objection ledger → feeds §9 verdicts and the ratification record.

---

## 9 — Verdict model

### 9.1 Vocabulary
| Verdict | Meaning | ADR Status on operator sign-off |
|---|---|---|
| **APPROVE** | No surviving fatal objection; pillars passed. | `Accepted` |
| **CONDITIONAL** | Sound but blocked on a **named** gate (e.g., a research spike, a measurement). | `Proposed` (gate cited) until the gate clears, then re-enter at the evidencing stage. |
| **DENY** | A fatal objection stands, or a pillar fails irreparably as drafted. | `Rejected` or returned to drafting with the reason. |

### 9.2 Per-pillar pass requirement
An `APPROVE` requires **all ten pillars pass** for that ADR. A pillar failure forces `CONDITIONAL` (if fixable by a named action) or `DENY`.

### 9.3 Fatal-objection rule
Any reviewer's **FATAL** objection blocks `APPROVE` until it is (a) resolved by amending the ADR and re-reviewing the changed surface, or (b) refuted with evidence at a tier ≥ the objection's tier. Unresolved + unrefuted ⇒ `DENY` or `CONDITIONAL`.

### 9.4 Operator authority
Verdicts drafted by the orchestrator are **recommendations**. The **operator** casts the binding verdict at stage [10]. The orchestrator MUST NOT change an ADR's Status to `Accepted` without the operator's recorded sign-off.

---

## 10 — Required artifacts & file conventions

### 10.1 ADR schema (the input the protocol gates)
An ADR (`docs/decisions/ADR-NNNN-<slug>.md`) MUST contain:
`Status` · `Date` · `Deciders` · **`Evidence`** (atomic-claim table or link, §6.2) · `Context` · `Decision` · `Consequences` (Positive / Negative-accepted / **Rejected alternatives**) · **`Reversibility`** (Pillar IX block) · `Depends on / enables`. *(Matches ADR-0004…0007.)*

### 10.2 Ratification record (the output of one run)
`docs/decisions/RATIFICATION-<YYYY-MM-DD>-<scope>.md` — the durable evidence of a ratification. Template in **Appendix C**. It records: scope, pillar pass/fail per ADR, reviewer findings + tiers, synthesized objection ledger, drafted verdicts, operator decision, and the resulting Status + Frontier changes.

### 10.3 Execution Frontier
`docs/EXECUTION-FRONTIER.md` — the single action queue + negative-knowledge table + complexity budget. Updated at stage [9] for every ADR.

### 10.4 Naming & precedence
This protocol is canonical at `docs/ADR-RATIFICATION-PROTOCOL.md`. The `docs/decisions/ADR-VALIDATION-PROTOCOL.md` quick-card is a **derived** at-a-glance view; on conflict, **this document wins** and the card is updated.

---

## 11 — Entry & exit criteria (the protocol-level gates)

### 11.1 Entry criteria (to start a ratification)
- One or more ADRs exist in `Proposed` with the §10.1 schema.
- The driving research arc is at the **research → execution boundary** (its ledger marks discovery complete).
- The relevant Execution Frontier items are classified `OPERATOR_GATED` (not still `RESEARCH_DEPENDENCY`).

### 11.2 Exit criteria (a ratification is "done")
- Every in-scope ADR has a recorded operator verdict.
- The ratification record (§10.2) is written and linked from each ADR's `Amendments`/Status.
- The Execution Frontier reflects the new classifications.
- For each `APPROVE`: the Executable-Commitment block (Pillar VII) is ready for OpenSpec handoff.
- For each `CONDITIONAL`: the blocking gate is named and tracked on the Frontier.

---

## 12 — Failure gates (HALT conditions, consolidated)

The protocol **halts** (no verdict may be recorded) if any of these hold:

1. A load-bearing claim rests only on T7/T8 with no uncertainty note (Pillar I/V).
2. The prior-art matrix is incomplete or "why not the existing solution?" is unanswered (Pillar II).
3. A rejection lacks reason **or** evidence (Pillar III).
4. A required reviewer is missing, incomplete, or was primed with another's output (Pillar IV / §8.1).
5. An introduced abstraction has unanswered deletion questions (Pillar VIII).
6. An irreversible commitment lacks justification or rollback (Pillar IX).
7. An ADR cannot be expressed as acceptance criteria + failing tests (Pillar VII).
8. **Any** code is written while the ADR is `OPERATOR_GATED` (Pillar X — hard stop).
9. A verdict is about to be recorded from an **incomplete** review run (§8.1.4).
10. A repo-source-edit / middleware-implementation is attempted during ratification (this protocol is docs-only until the operator boundary).

---

## 13 — Operator approval checkpoints

| Checkpoint | When | Operator decides |
|---|---|---|
| **OC-1 — Scope** | Before stage [1] | Which ADRs are in scope for this ratification. |
| **OC-2 — Commitment** | Stage [10] | `APPROVE`/`CONDITIONAL`/`DENY` per ADR; authorizes the move to code. |
| **OC-3 — First code** | After handoff [11] | Authorizes the OpenSpec build + the first failing test to be written. |
| **OC-4 — Push** | Any external publish | Authorizes `git push` (never implicit; [[ash_push_policy]]). |

Between OC-1 and OC-2 the orchestrator runs autonomously (docs-only). OC-2 is the **operator commitment boundary** (Pillar X): nothing downstream of it begins without it.

---

## 14 — Claude Code integration

The orchestrator treats ratification as a first-class workflow. For every substantial architectural proposal:

1. **Generate atomic claims** — `sequential-thinking` to decompose the ADR's `Decision` into attackable statements.
2. **Gather evidence** — repository-first (`Read`/`Grep`/`mcp__narsil__*`/`mcp__rust-analyzer__*` ⇒ T0), then `context7`/`docs-rs` (library contracts), then `perplexity`+`WebFetch` (T2–T5 with fetch dates). Tier every row.
3. **Saturate prior art** — `perplexity_search`, `WebFetch` (arXiv/GitHub), clean-room extraction subagents; produce the Adopt/Adapt/Reject/Unknown matrix.
4. **Spawn isolated reviewers** — parallel `Agent` dispatches, one lens each, distinct context packages (§8.3), distinct output paths; **never** cross-feed.
5. **Merge, not vote** — synthesize findings into a per-ADR objection ledger (§8.4); a lone evidence-backed FATAL blocks APPROVE.
6. **Deletion + complexity budget** — run Pillar VIII/III passes; fold results into `EXECUTION-FRONTIER.md`.
7. **Update ADRs** with explicit evidence provenance + reversibility; do not invent new decisions.
8. **Build the Execution Frontier** distinguishing autonomous (`EXECUTE_NOW`) from `OPERATOR_GATED`.
9. **Halt** at the operator boundary; write the ratification record; present recommendations.
10. **On operator ratification** — generate OpenSpec, acceptance criteria, **failing tests**, and implementation tasks.

**Claude-Code-specific optimizations (required where applicable):**
- **Parallel subagents** for the five lenses — isolation is the point; do not serialize them into one context.
- **Isolated reviewer contexts** — each subagent starts cold with only its package; this *is* the independence guarantee (Pillar III of §3 / Pillar IV).
- **Token-efficient partitioning** — give each reviewer the ADR + evidence ledger paths and let it read what it needs; do not inline megabytes.
- **Evidence bundles** — pass re-checkable locations (path:line, URL+date), not prose summaries that lose provenance.
- **MCP-backed research** where available (`perplexity`, `context7`, `docs-rs`, `narsil`, `rust-analyzer`); degrade gracefully (fail-soft, record the gap) when a server is down.
- **Repository-first reasoning** — a T0 repo read outranks any amount of generated argument.
- **Convergence synthesis** — confidence from independent methods agreeing, not from re-reasoning.
- **Deterministic implementation planning** — the Pillar VII output must be mechanical: same ADR ⇒ same acceptance criteria + test matrix.

**Resource-failure handling.** If reviewers fail (rate limit, server down), the run **pauses at stage [5]** with no verdict; re-dispatch on recovery. A paused run is a known, recorded state — not a failure to hide and not grounds to fabricate findings.

---

## 15 — Inaugural instance: ADR-0005 / 0006 / 0007 (pending ratification)

This is the first ratification this protocol governs. **No verdict is recorded here** — this section states what each pillar *requires* of these ADRs, so the run is reproducible. Verdicts will live only in a `RATIFICATION-<date>-…` record after stages [5]–[10] complete with real reviewer findings.

| ADR | Load-bearing claim(s) | Strongest current evidence | Lens most likely to find a FATAL | Provisional gate (pre-review, overturnable) |
|---|---|---|---|---|
| **0005** Execution Middleware | A fixed 5-hook substrate-agnostic chain unifies local-small/free-cloud/premium guards and makes every decision auditable. | T0 (12 little-coder ext files read first-party + SA-1/2/3 code-grounded); T1 (Qwen3.5-9B 19.11%→45.56% Aider Polyglot). | **Simplification** (can hooks collapse / can it fold into executorPort?) · **Maintainability** (is substrate-agnostic real?). | The *shape* (5 hooks) is partly T7 — design judgment, not measured; carries the most design risk. |
| **0006** Hashline edit transport | Tag-based optimistic-concurrency editing raises small-model edit reliability with ~20% fewer output tokens; AUGMENT not replace. | T3 (The Harness Problem) + T1 reference benchmark; failure modes **undocumented**. | **Performance** (tag-token overhead vs claimed saving at 32k) · **Security** (mismatch/precedence). | **CONDITIONAL by construction** — gated on the **R-A spike** (5 failure modes). Cannot be `Accepted` pre-spike. |
| **0007** Evidence→.facts promotion | A gated `promote()` routes only through `facts:stage`; `@implemented` stays CI-bot-only. | **T0** (`factsStaging.ts:62-64` validator forbids `implemented`; `evidenceBundle.ts` layer-H; `evidence/index.ts:8-11,19`). | **Security** (does promotion erode the Tier-5 boundary?). | Highest evidence tier of the three; the reuse-existing-writer design lowers risk. |

**Required next actions to ratify (stage [5] onward):** dispatch the five isolated reviewers against all three ADRs + the extraction ledger; synthesize by merge; for 0006 confirm it stays `CONDITIONAL` pending R-A; draft per-ADR verdicts; present at OC-2. **These reviews have not yet completed** — until they do, the inaugural ratification record does not exist and no ADR advances past `Proposed`.

---

## 16 — Deferred meta-task: Engineering Skill Extraction

**Status: NOT YET TRIGGERED.** This task is *locked* until the full cycle below has demonstrably succeeded. Do not begin it early.

### 16.1 Trigger (all MUST be true, in order)
1. ADR(s) ratified (operator `APPROVE`/`CONDITIONAL`-cleared).
2. OpenSpec proposal approved.
3. Failing tests written (red, for the right reason).
4. Implementation complete.
5. Tests passing (green; full suite, pristine output).
6. Integration verification passed.
7. Post-implementation review complete.

Only after **7** does extraction begin.

### 16.2 Mining inputs
ADRs · commit history · execution logs · review artifacts (ratification records + reviewer findings) · convergence notes (Execution Frontier diffs) · implementation outcomes (what the tests/integration actually showed vs. what the ADR predicted).

### 16.3 Extraction method
- Identify the engineering behaviors that **consistently improved correctness and reduced complexity** across the cycle (e.g., "repository-first T0 evidence overturned a T7 design assumption"; "the deletion challenge merged two abstractions").
- **Separate** reusable methodology (transferable to any architecture problem) from **CanonClaw-specific** decisions (the `.facts` boundary, the 5 hooks, hashline). Only the former becomes the skill.
- Draft a Claude Code Skill (`superpowers:writing-skills` discipline) encoding the validated behaviors as a process, not a narrative.

### 16.4 Canonicalization gate
The extracted skill is **provisional** until it is **validated against an unrelated architecture problem** (a different domain, not CanonClaw) and demonstrably improves that outcome. Only after that independent validation does it become canonical. *This ensures the workflow is derived from demonstrated engineering success, not theoretical best practice.*

---

## Appendix A — Per-ADR ratification checklist
```
[ ] 0. ADR has the §10.1 schema (Evidence table, Reversibility block, Rejected alternatives)
[ ] 1. Atomic claims extracted (each independently attackable)
[ ] 2. Evidence row + tier per claim; contradictions searched + logged; freshness dated
[ ] 3. Prior-art matrix complete; "why not the existing solution?" answered
[ ] 4. Rejected alternatives recorded (reason + evidence + reversibility) in EXECUTION-FRONTIER.md
[ ] 5. Deletion challenge answered for every introduced abstraction; complexity budget tallied
[ ] 6. Five isolated reviewers dispatched + returned (isolation preserved); optional domain reviewers as needed
[ ] 7. Findings synthesized by MERGE; per-ADR objection ledger with tiers; FATALs flagged
[ ] 8. Executable-Commitment block: OpenSpec scope + acceptance criteria + failing-test matrix + DoD
[ ] 9. Reversibility: migration/rollback/exit/lock-in recorded; irreversible ⇒ justified
[ ] 10. Execution Frontier updated; verdict drafted (APPROVE/CONDITIONAL/DENY) with evidence
[ ] 11. Operator verdict recorded (OC-2); ADR Status updated; ratification record written + linked
```

## Appendix B — Reviewer context-package template
```
ROLE: You are the <LENS> reviewer in an adversarial ADR ratification. You see ONLY this package.
OBJECTIVE: Try to INVALIDATE these ADRs through the <LENS> lens. Do not confirm; attack.
READ: <ADR paths> ; evidence ledger: <ledger paths>.
LENS QUESTIONS: <the 4–6 specific questions for this lens, from §8.2>
MANDATE:
  - For each ADR give a verdict: KEEP / CUT / CONDITION(<named gate>).
  - Cite an evidence tier (T0–T8) for every objection; prefer T0 repo reads.
  - Flag any FATAL objection explicitly (a defect that makes implementation unsafe).
  - Do NOT propose new architecture; attack the one on the table.
ISOLATION: You will not see other reviewers. Do not assume their findings.
RETURN: write <output path>; end with a fixed ~12-line summary: per-ADR verdict + top objection + tier.
```

## Appendix C — Ratification record template
```markdown
# RATIFICATION <YYYY-MM-DD> — <scope, e.g. ADR-0005/0006/0007>
- Run by: <orchestrator model> · Operator: Justin Poli · Protocol: docs/ADR-RATIFICATION-PROTOCOL.md vX
- Reviewers (isolated): simplification · performance · security · operations · maintainability [· domain…]
- Review completeness: <all returned? any re-dispatched? paused stages?>

## Pillar pass matrix
| ADR | I | II | III | IV | V | VI | VII | VIII | IX | X | Result |
|-----|---|----|----|----|---|----|-----|------|----|---|--------|

## Synthesized objection ledger (merge, not vote)
| ADR | Lens | Objection | Tier | Class (FATAL/CONDITION/NOTE) | Resolution |

## Drafted verdicts (orchestrator recommendation)
| ADR | Verdict | Rationale | Blocking gate (if CONDITIONAL) |

## Operator decision (OC-2)
| ADR | Operator verdict | New Status | Frontier move |

## Handoff (for each APPROVE)
- OpenSpec scope · acceptance criteria · failing-test list · DoD
```

## Appendix D — Evidence table template
```
| Claim ID | Atomic claim | Evidence (path:line / URL+date / DOI) | Tier | Freshness | Contradictory evidence | Open question |
```

## Appendix E — Glossary
See §2. Cross-refs: `[[facts_ledger_workflow]]`, `[[ash_push_policy]]`, `[[ash_gate_action_class]]`, project `CLAUDE.md` §13 (OpenSpec ↔ .facts), `AGENTIC_CONTRACT.md` (per-phase implementation loop).
