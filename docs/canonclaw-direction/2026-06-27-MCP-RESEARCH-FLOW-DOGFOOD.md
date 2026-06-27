# MCP Research-Flow Dogfood — toward a "grounded architecture-validation" agent skill

**Date:** 2026-06-27 · **Purpose:** capture the *actual* `sequentialthinking → perplexity → gentleman-book
→ primary-source` call sequence used to validate Idea-B, with what each call yielded, so this can later be
distilled into a reusable agent **skill** ("how to run a token-frugal, drift-guarded, primary-source-first
architecture-validation research pass"). Append additively as the run proceeds.

## Minimum content contract (for the eventual skill) — set by Phase-1 review
Every cluster's entry below MUST carry: (a) a **seqthinking query-shaping transcript** — what the agent knew
before the call and why it chose that exact query; (b) **2–3 brainstorming-style self-Q&A pairs** per
cluster; (c) a contribution to the **proto-skill outline** (inputs → tool sequence → output shape). Goal:
this doc distills directly into an agent skill, not a raw notes dump.

## Proto-skill outline (filled additively)
- **Skill name (working):** `grounded-architecture-validation`
- **Inputs:** a thing-under-test + its claimed atoms; user constraints; local DNA dirs.
- **Tool sequence:** seqthink(decompose→atoms+guards+tool-map) → [per cluster: seqthink→cheapest-sufficient
  tool(primary-source|perplexity|gentleman-book|DNA)→record cited verdict] → seqthink(synthesis) →
  verification-before-completion → independent audit-council(delta/merge).
- **Output shape:** atom verdict table (cited) + two traceable recommendations + dogfood trail.

## The flow pattern (emerging)
1. **sequentialthinking FIRST** — decompose the thing-under-test into falsifiable atoms; encode user
   constraints; name drift guards; map each atom → the cheapest sufficient tool. *(Always before perplexity,
   so the query is shaped against full project state — not a generic web search.)*
2. **Primary-source for mechanism atoms** — official docs / GitHub source @ pinned commit / PyPI. Cheapest
   high-trust evidence; reuse prior findings, fetch only the new fact an atom needs.
3. **perplexity (web+social) for market atoms** — pain points + moat/gap from YC/HN/Reddit/forums;
   `scholar` for arxiv/prior-art. Shaped by step 1, never blind.
4. **gentleman-book for architecture theory** — ports/adapters, gateway/orchestration patterns for AI systems.
5. **local DNA (Read/narsil/Explore) for clean-room feasibility** — excerpts only; confirm the atom is
   buildable from harvested source, not just plausible.
6. **sequentialthinking at each cluster gate** — synthesize verdicts, course-correct, checkpoint ledger.

## Call-by-call trail
### Session 2026-06-27 — Phase 0 (planning)
- **sequentialthinking ×17 (this session)** — yielded: task decomposition, atom list A1–D3, drift guards
  DG-1..7, tool-integration map, phase structure, the adaptive-loop design, the two-rec framing. *(No
  perplexity/gentleman-book yet — Phase 0 is plan-only; research calls begin Phase 2.)*
- _perplexity calls: pending Phase 2._
- _gentleman-book calls: pending Phase 2 (B1/B5/C1)._

_(Phase 2+ appends each call: query → source → yield → which atom it moved.)_
