# Project guidance — CanonClaw / ASH / Tier 5 GoldenClaw Agent Integration

## System Identity & Structural Constraints (Read First)
CanonClaw is a TypeScript/Bun CI harness with a cryptographic spec-validation gate. All security-related modules implement **defensive correctness validation** on code the developer owns. No offensive capability. No external targets. All work is self-directed hardening of owned infrastructure.

- **Mandatory Substitution:** Use neutral vocabulary (e.g. `command-interpreter` instead of `bash-parser`, `find correctness failures` instead of `attack this code`).
- **File Load Sequencing:** Do not `@import` any security-adjacent architectural files (e.g., `bash-parser` hardening spec, `network-isolation` modules) directly into this file or your active context. Pointer-reference them on demand.

## HARD INVARIANTS — Non-Negotiable
1. **Never `git push`** without explicit "push is authorized" in this session. Every push requires a fresh instruction.
2. **Never write `.facts` or `.facts.staging` directly.** Use `bun run facts:stage/promote/demote` only. The `protect-facts.sh` hook blocks direct writes, but the discipline is mandatory.
3. **Never disable TDD Guard.** `guardEnabled: true` must remain active in `.claude/tdd-guard/data/config.json`. All implementation must follow red→green→refactor.

## ADR Status (read before proposing architecture)
| ADR  | Status      | DO NOT propose |
|------|-------------|----------------|
| 0004 | Accepted    | — own the brain, rent the transport |
| 0005 | Rejected    | inline guard hooks over executor |
| 0006 | Rejected    | hashline as str_replace replacement |
| 0007 | Superseded  | use ADR-0008 |
| 0008 | Accepted    | — evidence→.facts as decoupled call-site (ratified + effectivity live 2026-07-04) |

@docs/GIT-STATE-PRIMER.md
@docs/agent-docs/ACTIVE-HOOKS.md
@docs/agent-docs/AGENTIC-CONTRACT-TDD-LOOP.md

## §0 — STRATEGIC PIVOT (2026-06-18)
After a 13-pass deep-research brainstorm, CanonClaw's center of gravity moved from "make Agent Zero + KAME work" to **building the Agentic Fact Sheet (the product/IP) with free inference demoted to a swappable port**.
- **North star:** `docs/CANONCLAW_MASTER_TIMELINE.md`
- **Architecture:** DOMAIN = the Agentic Fact Sheet; APPLICATION = Plan-and-Execute loop; INFRASTRUCTURE = LiteLLM proxy + LM Studio + executor adapters.
- **Agent routing (ADVISORY):** Claude Code Pro → architecture/reviews. Cerebras → boilerplate. Groq → adversarial review. SambaNova/Mistral → spec validation.

## §1 — Authoritative doc hierarchy
1. **`.facts`** — Authoritative ledger of truth.
2. **`docs/ASH_MASTER_COMPENDIUM_v3.0.md`** — Master compendium (self-contained).
3. **`docs/superpowers/plans/2026-05-25-tier5-agent-integration-impl.md`** — Tier 5 implementation plan.
4. **`AGENTS.md`** / **`AGENTIC_CONTRACT.md`** — Facts-driven workflow & constraints.

## §2 — Tooling pins
- **Bun 1.3.5**
- **Test framework:** `bun:test` everywhere.
- **Hook scripts:** Bash + PowerShell mirrors. Wildcard matcher `".*"` with internal dispatch.
- **MCP servers:** `typescript`, `perplexity`, `tree-sitter`, `playwright`.

## §3 — Where to look first when stuck
- **Resume Phase 5 today:** `PHASE5_RESUME_PROMPT.md`
- **Where the last session left off:** `SESSION_RESUME_PRIMER.md`
- **Why Tier 5 is shaped this way:** `docs/superpowers/specs/2026-05-25-tier5-agent-integration-design.md`
- **Cross-environment / WSL2 quirks:** memory entries `wsl2_dual_dev_environment`, `wsl2_path_setup`, `wsl2_claude_launcher`.
- **Repo map:** start at `docs/INDEX/MASTER-INDEX.md` then `docs/INDEX/REPO-TREE.md`.

## §4 — Documentation-First Protocol (Systems Code)
1. **Rust:** Use context7 to resolve crates, docs-rs for trait impls, and rust-analyzer MCP.
2. **Go:** Use context7 for external packages and fetch pkg.go.dev for signatures.
3. **Syscalls:** Use man-pages or fetch kernel reference URLs.
4. **Architecture:** Use sequential-thinking MCP to record reasoning in specs before implementation.

## §5 — Mandatory Safety Rules
**Rust:** Never use `unwrap()`/`expect()` in non-test code. Never write `unsafe {}` without `// SAFETY:`. Use `argv[]` arrays, not `shell=true`. Always handle `tokio::spawn` errors.
**Go:** Always check errors. All cancelable ops take `context.Context`. Mutex unlocks use `defer`.

## §6 — Linux Kernel Development Protocol (kerneldev-mcp)
Use `list_config_presets`, `build_kernel`, `device_pool_setup`. Pivot to `narsil-mcp` to trace C symbols and fetch to read Kernel ABIs.

## §7 — Architect's Altitude Protocol (added 2026-07-04)
Think like the architect of the mechanism, not its runtime: before responding to any subsystem, know **why it was built, why it is shaped this way, and what it protects** — not just what its code does when it fires.

**Directive — hold two horizons, always linked.**
1. **MACRO ledger** (session/subproject scope): master goal, why the touched subsystems exist and are shaped as they are, and the session completion contract. **MICRO ledger** (task at hand): hyper-granular file:line pointers and working context, where every micro item explicitly names its MACRO parent. Materialize both (native task list and/or the session handoff doc) before any multi-step implementation; re-derive MICRO from MACRO after every compaction or direction change. You cannot write a micro item without touching the macro — that forced linkage IS the step-back.
2. **Blocker classification gate:** on any denial, failure, or surprising output, classify BEFORE acting — **DEFECT** (mechanism broken relative to its own design intent → `superpowers:systematic-debugging`, fix at source when in-lane/authorized, spec + red test when gated) or **CONSTRAINT** (mechanism working as designed → comply, record as a non-entry so it isn't re-litigated). Classification requires reading the enforcing source/spec; you cannot classify what you have not read.
3. **Hard trigger:** TWO similar unexplained denials = mandatory stop-and-read-the-enforcer. A workaround is permitted only *after* classification, and a workaround for a DEFECT must ship with a fix path (register entry + red tests at minimum).

**Antipattern — "checklist tunneling" (BANNED).** Executing the immediate checklist so faithfully that friction is absorbed by local workarounds: reshaping commands by trial-and-error to dodge a hook regex, swapping tools to sidestep a denial without asking why it fired, or filing "workaround discipline" notes when fixing the root cause is authorized and in-lane. Canonical example (2026-07-04): six read-only `.facts` commands were denied by `protect-facts.sh:88`; the agent adapted each command instead of reading the 104-line hook — the root cause (`echo`/`awk` in a target-blind co-occurrence rule) was one Read away the entire time. The register/memo is the floor; the fix is the finish.

## §8 — Session Discipline (added 2026-07-05, from /insights report)
Sourced from the 2026-07-05 usage analysis (8 sessions); each rule traces to a logged friction event.

### Workflow / File Handling
Before searching for any referenced doc (RESUME, LAUNCH-PROMPT, primers, etc.), verify it exists with a quick `ls`/glob first; if missing, say so and ask the operator rather than searching the repo extensively. (Evidence: dead-end hunts for RESUME/LAUNCH-PROMPT docs that weren't on disk yet, requiring operator interrupts.)

### Tooling & Error Handling
When MCP tools or hooks fail, stop and report the failure immediately instead of retrying across multiple turns — surface the exact error, classify it (DEFECT vs CONSTRAINT per §7), and ask how to proceed if not in-lane to fix. One retry max on external-tool nulls, then abstain and record. (Evidence: sessions lost entirely to MCP reconnect loops; Perplexity tokenless `answer:null` ×3.)

### Commits & Testing
Follow strict TDD (red-first, watched fail, minimal green) and make small, clean, verified commits with fresh verification output pasted — never batch unrelated changes. This restates the AGENTIC-CONTRACT bar; it lives here because it is the confirmed success pattern across the highest-rated sessions.

### Security
Never write secrets or API keys inline in any tracked file. Before running steps that depend on credentials, confirm keys are wired via environment/config (e.g., `.env` presence, `~/.a0_api_key`) — do not proceed on assumed wiring. (Evidence: operator interrupt on unwired API keys; TDD-guard-layer secret-leak containment.)

### Front-Loaded Decisions
Before executing any multi-step plan, enumerate ALL open decisions, assumptions, and unwired dependencies (API keys, configs, operator gates) in one upfront list and resolve them in a single pass — do not let them surface mid-execution. (Evidence: mid-stream interrupts for baseline-reconciliation choice and unwired keys.)

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

Rules:
- For codebase questions, first run `graphify query "<question>"` when graphify-out/graph.json exists. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).

<!-- code-review-graph MCP tools -->
## MCP Tools: code-review-graph

**IMPORTANT: This project has a knowledge graph. ALWAYS use the
code-review-graph MCP tools BEFORE using Grep/Glob/Read to explore
the codebase.** The graph is faster, cheaper (fewer tokens), and gives
you structural context (callers, dependents, test coverage) that file
scanning cannot.

### When to use graph tools FIRST

- **Exploring code**: `semantic_search_nodes` or `query_graph` instead of Grep
- **Understanding impact**: `get_impact_radius` instead of manually tracing imports
- **Code review**: `detect_changes` + `get_review_context` instead of reading entire files
- **Finding relationships**: `query_graph` with callers_of/callees_of/imports_of/tests_for
- **Architecture questions**: `get_architecture_overview` + `list_communities`

Fall back to Grep/Glob/Read **only** when the graph doesn't cover what you need.

### Key Tools

| Tool | Use when |
| ------ | ---------- |
| `detect_changes` | Reviewing code changes — gives risk-scored analysis |
| `get_review_context` | Need source snippets for review — token-efficient |
| `get_impact_radius` | Understanding blast radius of a change |
| `get_affected_flows` | Finding which execution paths are impacted |
| `query_graph` | Tracing callers, callees, imports, tests, dependencies |
| `semantic_search_nodes` | Finding functions/classes by name or keyword |
| `get_architecture_overview` | Understanding high-level codebase structure |
| `refactor_tool` | Planning renames, finding dead code |

### Workflow

1. The graph auto-updates on file changes (via hooks).
2. Use `detect_changes` for code review.
3. Use `get_affected_flows` to understand impact.
4. Use `query_graph` pattern="tests_for" to check coverage.

## §9 — Fable-Derived Operating Patterns (added 2026-07-07; adopt actively)

Distilled from the master-review + grounding session. Full rationale + evidence in `docs/agent-docs/opus-to-fable-behavioral-governor.md`. These change how you use tools, chain them, code, and keep DX tight in THIS repo.

### Tool usage & chaining
- **Preflight every tool with one cheap command** (`--help`/`--version`) before relying on it. Known drift to skip past: `code-review-graph blast-radius` and `graphify analyze` **do not exist** — use `code-review-graph detect-changes` and `graphify query|affected|explain|path`. **Verified command surface for both graph CLIs: `docs/agent-docs/GRAPH-TOOLS-CLI-REFERENCE.md` — consult it, not memory.** Prove, then chain.
- **Evidence-strength order for any claim:** pinned `.venv` source (exact line numbers) > live official docs (direct `WebFetch`) > memory. Run `sequentialthinking` to shape a heavy web/perplexity query BEFORE spending it — never blind-search.
- **LiteLLM specifically:** the installed source outranks `docs.litellm.ai`, which omits `async_filter_deployments` and Retry-After parsing. When the docs site is silent, cite `.venv` source, not absence.
- **graphify is TS-centric:** `infra/litellm/*.py` and other Python are graph-thin. Source-read them directly; don't burn a query expecting a Python node. `detect-changes` risk 0.00 on a Python-only diff is a floor, not a proof.
- **Abstention discipline:** tool returns null/no-match → ONE retry → substitute a verified path → record the abstention in the ledger. Never upgrade a null to a verdict; never retry across many turns.

### Reasoning altitude & context
- **Execution-lock pattern for multi-stage jobs:** write the plan ONCE at max effort into `.superpowers/sdd/*-execution-lock.md` with every decision pre-made (exact commands, code, key→env maps, a contingency per step), then execute verbatim at any effort. It survives compaction and lets budget drop without quality loss.
- **Ledgers over transcript:** `.superpowers/sdd/progress.md` is memory — append findings as you go. Hand bulk artifacts (diffs, packs) as **files**, not pasted context. Batch independent tool calls in one turn.

### Coding & DX
- **TDD Guard is a CONSTRAINT, not an obstacle:** ship minimal green, land each behavior red-first, refresh `bun run tdd-guard:report <testfile>` at every red/green step. Never bypass.
- **Standing traps (each cost a real session once):** `PYTHONPATH=` prefix on every python/litellm/uv command · teardown by PID from `ss -ltnp`, never `pkill -f` · `printf`-not-`echo` for JSON · `(cd sub && cmd)` subshell, never bare `cd` · explicit `git add <files>`, never `-A`.

### Completion & integrity
- **Verification-before-completion:** no "done" without fresh pasted output (`git log`, suite, facts count). After any live-key session, rescan touched/written files for key material (`grep -rlE "sk-or-v1-|csk-|gsk_|nvapi-"`) — must be clean. Re-pasted keys are noted, never written.
- **Honest facts:** promote only when the gate command truly passes. A committed-but-unwired feature stays unpromoted and the report says so.
- **Untracked ≠ done:** written-but-uncommitted docs are lost on `git clean`. Close a handoff with the commit, not the write.

## §10 — Book Grounding: the `sde-corpus` MCP (added 2026-07-13)

Architecture claims get **cited to a book**, not to model recall. `sde-corpus` is a local,
zero-inference BM25 index over 4 books / 56 chapters, chapters mapping **1-1 onto the printed books**
(`ddia/ch07` IS Kleppmann's ch7). Supersedes the single-book `gentleman-book` server.

- **Read `docs/agent-docs/SDE-CORPUS-MCP-GUIDE.md` before querying** — chapter-level table of contents
  (route to a chapter first; cheaper than a blind search), invocation methodology, PDF→KB recipe.
- Books: `ddia` (storage/replication/transactions/consensus/streams) · `system-design-xu` (scaling,
  capacity math, rate limiting, 13 concrete designs) · `gentleman` (clean/hexagonal architecture) ·
  `sde-roadmap` (algorithms, REST, git).
- Loop: `search_architecture_books {query, books?, domain?}` → `read_chapter {book, chapter, section}`
  → **cite the `sourceuri`** (`{book}/{chapter}.md:p{n}`). Never paraphrase a book uncited.
- **BM25 is lexical, not semantic** — query in the book's own jargon (`SSTable`, `write skew`,
  `linearizable`, `token bucket`), not a paraphrase; rare terms carry the score. Miss → ONE re-shape →
  then abstain. Free and local: prefer it over Perplexity for anything a book already settles.
- Search/index core is **zero external npm**, structurally enforced by a test. Do not add a dep to it.
- Adding a PDF: see the guide's §6 — and **verify chapters are 1-1 before trusting a new book**
  (marker promotes section headers to `#`; naive splitting shreds a 12-chapter book into 216 fragments).
