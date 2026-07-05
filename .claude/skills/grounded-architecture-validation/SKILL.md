---
name: grounded-architecture-validation
description: Use when validating new architectural ideas, planning major features, making dependency decisions, or writing decision records (ADRs), before writing any production code. Applies when the user asks "is X feasible?", "should we use Y?", or wants to explore an architecture change.
---

# Grounded Architecture Validation

## Overview
A token-frugal, drift-guarded research loop that validates ideas against primary sources and structured synthesis before writing code. It prevents hallucinations by enforcing a strict sequence: decompose into atoms, check local sources, shape external queries, record findings, and synthesize.

## Dependencies
- `mcp__sequential-thinking__sequentialthinking`
- `mcp__perplexity__perplexity_ask` (if available)
- `mcp__gentleman-book__search_book` / `read_chapter` (if available)

## Core Pattern: Evidence-Strength Order
1. **Primary Source (Local DNA)**: Read the actual dependency source (`.venv`, `node_modules`) and project substrate (`src/`).
2. **External Grounding (Web/Market)**: `perplexity` for pain points, prior art, gaps.
3. **Architecture Theory**: `gentleman-book` for cross-checking patterns.

## The Drift Guards (Hard Rules)

- **Sequentialthinking FIRST:** `sequentialthinking` MUST precede every heavy external tool call (`perplexity`, `gentleman-book`) to shape the query against full project state. No blind web searches.
- **Cheap-Local-Recon BEFORE External:** Always check local primary sources (official docs, pinned commits, existing repo code via `rg`/`sg`/`Read`) BEFORE making external calls. Reframe "is this feasible?" to "does this already exist?".
- **Record Before Advancing:** Write findings to a durable markdown ledger after every cluster to survive context compaction.
- **Facts > Vibes:** Every architectural atom requires a cited verdict (✅ / 🔧 / ⬜), a crux, and a source.
- **No Code Without Approval:** Stop at the build boundary. This is a research/docs-only loop. First production code is gated on explicit human operator authorization.

## Failure-Handling Guards (added 2026-07-05; each traces to a documented production baseline failure)

- **Existence-Probe Before Search:** Before hunting for any referenced doc (RESUME, LAUNCH-PROMPT, primer, ledger), run ONE `ls`/glob. Missing → report and ask; do NOT sweep the repo. (Baseline: multi-turn dead-end hunts for docs not yet on disk; operator interrupts required.)
- **Retry-Once-Then-Abstain:** External tool (perplexity, gentleman-book, any MCP) returns null/error → ONE retry max, then record an abstention in the ledger and either route to a verified alternative (e.g., built-in WebSearch) or mark the atom ⬜-blocked. Never silently upgrade a null to a verdict; never retry across turns. (Baseline: whole sessions lost to MCP reconnect loops; tokenless Perplexity `answer:null` ×3, 2026-07-05.)
- **Preflight Health-Check:** Before starting a validation arc that depends on external tools, probe each dependency once (one cheap call each). Dead tool → surface it and decide the routing BEFORE the loop begins, not mid-cluster. (Baseline: grounded loops only partially achieved because tool failures surfaced mid-loop.)
- **Adversarial-Audit Mode:** When the atom under test is itself a guard/gate/hook (security-relevant), validate it adversarially: attempt the bypass empirically, confirm with a failing probe BEFORE proposing fixes, one atomic commit per confirmed fix. (Baseline win to replicate: TDD-guard audit that empirically confirmed a false-ALLOW alias bypass and contained a secret leak.)

**Red flags — stop and re-read this section:** "one more search might find it" · "retry it a few more times" · "the tool will probably work for the next cluster" · "the guard looks correct from reading it".

## Workflow

### 1. Decompose & Plan
- Invoke the `sequential_thinking` tool iteratively to decompose the goal/idea into testable, falsifiable claims (Atoms). Pass `thought`, `thoughtNumber`, and set `nextThoughtNeeded` to map the problem space.
- Create a durable Markdown ledger (e.g., `<date>-<TOPIC>-VALIDATION-LEDGER.md`) with a table of these atoms.

### 2. Validate Atoms (Cluster by Cluster)
For each atom or related cluster of atoms:
- **Local Recon**: Read local source files. *Refuting a prior assumption via source code is a valid win.*
- **Query Shaping**: Invoke `sequential_thinking` (using `isRevision` if assumptions changed) to shape precise external queries based on what is known locally.
- **External Calls**: 
  - **Perplexity**: Default to `perplexity_ask` (answers with sources). Use `perplexity_search` if you only need links, or `perplexity_research` if token-authenticated deep analysis is needed.
  - **Gentleman Book**: Use `search_book` to discover keywords, then `read_chapter` for deep dives. Use Level 2 prompts like `compare_patterns` or `explain_concept` to validate high-level theory.
- **Checkpoint**: Record the cited verdicts and evidence to the ledger.

### 3. Arbiter Synthesis
- Use `sequentialthinking` to synthesize the findings from the ledger into a final shape.
- **NEVER** write a keystone document (Decision/ADR/Plan) without this arbiter pass.

### 4. Decide & Stop
- Write the final formal document (e.g., ADR or Incremental Plan) tracing stages back to validated atoms.
- **STOP.** Present the plan to the human operator. Await approval before continuing.

## Quick Reference: Tool Selection

| Need | Tool to Use | Rule |
|------|-------------|------|
| "Is this feasible?" | `Read`, `rg`, `sg` on local DNA | Always first. Reframe to "does this already exist?" |
| "What are the exact API contracts?" | Local docs/source | Read version-pinned source, not memory or web. |
| "What is the market pain point / moat?" | `perplexity_ask` / `perplexity_search` | Default to `perplexity_ask`. Shape query via `sequential_thinking` first. |
| "Is this the right architectural pattern?" | `search_book` / `compare_patterns` | Use Gentleman Book to discover patterns and read chapters to cross-check theory. |
| "What should my next external query be?" | `sequential_thinking` | Always shape queries against current knowledge (use `isRevision` to adjust). |
| "What is the final decision?" | `sequential_thinking` | The Arbiter pass synthesizes all recorded facts. |

## Common Mistakes

- **Skipping the local read:** Assuming a feature doesn't exist locally and jumping straight to Perplexity.
- **Blind web searches:** Using Perplexity without a `sequentialthinking` step to shape the query based on project state.
- **Context bloat:** Failing to write findings to the markdown ledger, leading to lost context on long sessions.
- **Writing code:** Treating this as an implementation skill. It is strictly for validation and planning.
