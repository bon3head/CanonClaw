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

## Provenance
First exercised on: TDD-Guard clean-room study (2026-06-22). Derived verbatim from operator directives this session;
see `2026-06-22-TDD-GUARD-CLEANROOM-STUDY.md` §0 GUIDEPOST + §1 PHASE PLAN. When this proves out, lift §"The loop" +
§"Phase contracts" into `~/.claude/skills/` (or a plugin skill) as the reusable procedure.
