# The INGEST → RESEARCH → SPEC Loop — reusable workflow (future agent skill)

> **Purpose:** capture the operator's blended phase-flow + seamless tool-call integration as a *reusable* procedure,
> so it never has to be re-stated. **Destination:** morph into a Claude Code agent skill (`tool-cleanroom-study` or
> similar) once proven on the TDD-Guard study (`2026-06-22-TDD-GUARD-CLEANROOM-STUDY.md`). Dated 2026-06-22.
> Token-budget aware: every phase **records to durable MD before advancing** so the loop survives context limits/compaction.

---

## The loop (phase-agnostic; resumable at any phase from the work-status doc)

```
INGEST ──► DERIVED RESEARCH (Perplexity) ──► GENTLEMAN-BOOK quick ref ──► sequentialthinking
   │                                                                            │
   └──────────────── record findings to work-status MD after each ─────────────┘
                                       │
                                       ▼
            AGENTIC GRANULAR SPEC (docs/superpowers/specs/, ordered markable task list)
                                       │
                                       ▼
       INDEPENDENT SUBAGENT ALIGNMENT AUDIT (plan vs session verbatim directives)
                          → YES | YES-WITH-EDITS | NO  (decision tree)
                                       │
                                       ▼
                        STOP & WAIT FOR OPERATOR PLAN APPROVAL
```

### Phase contracts + tool choreography

| Phase | Tools (in order) | Output (recorded where) | Guardrails |
|---|---|---|---|
| **1 INGEST** | `ls`/`find`/`wc` (structure) → **ast-grep `sg`** (every ref + precise intent) → `rg` (text/docs) → `Read` (load-bearing files only) | Findings + BOM → work-status MD `§INGESTION FINDINGS` | READ-ONLY on the source; **step back each pass to re-read the GUIDEPOST** (what we're improving) |
| **2 RESEARCH** | `mcp__perplexity__perplexity_ask` — few, targeted, gap-patch queries derived from §OPEN QUESTIONS; don't flood context | Cited answers → work-status MD | Questions DERIVED from ingestion gaps, not generic |
| **3 GENTLEMAN-BOOK** | `mcp__gentleman-book__search_book` / `read_chapter` (en) | Architecture cross-check note → work-status MD | Quick ref only — confirm/refute, don't re-derive |
| **4 SEQUENTIALTHINKING** | `mcp__sequential-thinking__sequentialthinking` | The integrated final shape → folded into spec | **Pausable/resumable** — if more context needed, pause, gather, resume |
| **5 SPEC** | `Write` (writing-plans discipline) | `docs/superpowers/specs/<date>-<topic>.md` — ordered, markable, agent-runnable, encodes deliverables+directives+prefs | No placeholders; cite source file:line |
| **6 AUDIT** | `Agent` (independent subagent) with session verbatim directives | YES / YES-WITH-EDITS / NO + context package | Subagent gets the directives + spec only — independent |
| **7 STOP** | — | Alert operator; await approval | NEVER proceed to implementation pre-approval |

### Token-budget / compaction survival
- **Record before advancing.** Each phase writes durable MD so a fresh context resumes from the work-status doc.
- **The `/goal` prompt is the relaunch handle** — it re-states the mission + phase plan + deliverables + non-negotiables
  so the loop continues after compaction.
- **sequentialthinking state is ephemeral** — fold its conclusions into MD immediately; never rely on the thought chain
  surviving a context boundary.
- **Hand bulk artifacts as files** (diff packages, review packages) — never paste large blobs into context.
- **Dated, non-overwriting docs** — every ledger/BOM/spec carries a date + distinct name; append-only.

### Commit discipline (high-signal, agent-reference)
One logical unit = one commit; dated docs; conventional prefixes; `Co-Authored-By: Claude Opus 4.8`. Commit messages
explain WHY (agent reference), not just what.

---

## The ZERO-TRUST CODE-REVIEW loop variant (proven 2026-06-22 on the TDD-Guard layer)

A second reusable choreography for *reviewing* (not building) — when the operator wants an adversarial,
"assume-every-line-is-wrong" pass on a finished unit. Skill: `superpowers:receiving-code-review` (how to RECEIVE
findings) + `requesting-code-review` (how to dispatch). Proven on the deterministic TDD-corralling layer.

```
INGEST review targets (full content, NOT a diff — zero-trust = every line suspect)
   ──► GROUND the review pillars (Perplexity ×N stack-specific + gentleman-book architecture + sequentialthinking)
   ──► WRITE two durable docs: a LEDGER (mission/invariant/BOM/cited-grounding/pillars/triage-table)
       + a REVIEW-PACKAGE (full file contents + attack surface + pillars), committed
   ──► ESTABLISH an auditor /loop scoped to the review phase (CronCreate)
   ──► DISPATCH a fresh adversarial reviewer subagent (most-capable model; background; self-assigned severities;
       writes its report to a FILE; returns only verdict+counts+path — never pollutes controller context)
   ──► TRIAGE (receiving-code-review): VERIFY each finding vs the codebase before accepting; push back on
       wrong-for-this-stack; no performative agreement; Critical/Important → fix-plan, Minor → defer
   ──► STOP: present the triaged plan; gate fixes on operator approval (fixes are their own RED-first commits)
```

| Phase | Tools (in order) | Output | Guardrails |
|---|---|---|---|
| **R1 INGEST** | `Read` all targets, `wc` LOC, `Bash` pin tool versions by name | full content in the package | NO diffs — every line is suspect; pin exact stack versions |
| **R2 GROUND** | `perplexity_ask` (stack-specific edge-cases + security: spawnSync/maxBuffer, ReDoS, Zod, framework) → `gentleman-book` (architecture principle) → `sequentialthinking` (synthesize pillars) | cited grounding + the 7 pillars → LEDGER | derive queries from the unit's real attack surface; pull resources INTO docs |
| **R3 PACKAGE** | `Write` LEDGER + REVIEW-PACKAGE, `git commit` | two durable, named, committed docs | naming convention `<date>-<TOPIC>-*` for easy location |
| **R4 LOOP** | `CronCreate` | review-phase auditor (read-only-clone, no-AI-judge-port, fail-closed invariant, ledger-synced, no-push, no-unauthorized-code-edit) | session-only ok; 7-day expiry |
| **R5 DISPATCH** | `Agent` (opus, `run_in_background`) | reviewer report FILE; controller gets verdict+counts+path only | DON'T pre-judge — arm with attack surface, not answers; require self-assigned severities |
| **R6 TRIAGE** | `Read` report, `Bash`/`Read` to verify each finding | LEDGER §triage filled (verified, severity, accept/push-back, action) | VERIFY before accept; push back with technical reasoning; no "you're absolutely right" |
| **R7 STOP** | — | present triaged fix-plan; await approval | fixes are operator-gated + RED-first; never auto-implement a review |

**Review-specific guardrails that earned their keep:** (a) the **sacred-invariant lens** — rank every finding by
closeness to the unit's worst failure (here: a silent false-ALLOW gate bypass); (b) hand the reviewer the FULL content
+ an **attack surface to probe**, never the suspected verdicts (zero-trust integrity); (c) reviewer writes to a FILE,
returns only a summary (controller context stays clean); (d) **receiving-code-review discipline on the way back** —
external findings are suggestions to VERIFY, not orders; disproving a suspicion is a valid, valuable outcome.

---

## FIX-DESIGN grounding (the R6→build bridge — proven 2026-06-22)

When triage surfaces a finding whose fix is non-trivial (a tool's expressiveness is in doubt, an API surface is
incompletely known), **ground the fix DESIGN before writing code** — same three-tool stack as R2, plus an empirical
probe, recorded before the RED-first build:

```
Perplexity (architecture / "is this even the right signal?") ──► context7 (EXACT live API + syntax, by version)
   ──► empirical PROBE (a corpus of hard cases run against the real tool) ──► record verified design to the ledger
   ──► only then RED-first implement
```

| Tool | Answers | 2026-06-22 worked example (C1 test-counter gap) |
|---|---|---|
| **Perplexity** | architecture / trade-offs / fail-safe direction | "over-count = false-BLOCK (safe); under-count = false-ALLOW (catastrophe); runner-collection-primary + AST tripwire" |
| **context7** | exact API + syntax, version-pinned (NOT memory) | ast-grep YAML `kind: call_expression` + `has:{field:function,regex}`; bun has **no** collect/list mode → AST is correct for a pre-write gate |
| **empirical probe** | does the designed fix actually work on hard cases? | one YAML regex-callee rule + byteOffset dedup → **14/14** corpus (variants/curry/deep-chain/computed all correct, zero false matches) |

**Lesson:** context7 beat both memory and Perplexity for the load-bearing syntax — Perplexity couldn't confirm the
YAML rule form or the bun collect-mode question; context7's version-pinned docs did. For "exact contract" questions,
go to context7 first. Always close with an empirical probe — a 14-case corpus turned a *plausible* fix into a *verified*
one and revealed the single-rule design is both more robust AND faster (1 spawn vs 12) than the enumerated patterns.

**Dogfooding signal (the system corralling its own author):** while probing, a `printf '…' > /tmp/x.ts` shell redirect
was **blocked by our own `block-tdd-bypass` hookify rule** (T4) — live proof the deterministic guard fires on a real
bypass attempt, even one the controller issued by reflex. Recorded as a positive enforcement event, not a nuisance.

## Provenance
First exercised on: TDD-Guard clean-room study (2026-06-22). Derived verbatim from operator directives this session;
see `2026-06-22-TDD-GUARD-CLEANROOM-STUDY.md` §0 GUIDEPOST + §1 PHASE PLAN. The zero-trust review variant was proven on
the same layer (2026-06-22); see `2026-06-22-TDD-GUARD-ZEROTRUST-REVIEW-LEDGER.md`. When this proves out, lift §"The
loop" + §"Phase contracts" + §"The ZERO-TRUST CODE-REVIEW loop variant" into `~/.claude/skills/` (or a plugin skill).
