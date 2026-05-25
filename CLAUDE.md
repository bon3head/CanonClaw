# Antonio Sovereign Harness (ASH) - Agent Development Guidelines

This document provides instructions for agents developing and maintaining the ASH project. All development MUST prioritize local-first sovereignty and structural correctness.


## **Canonical facts usage guide:**  
For any interaction with the CanonClaw `.facts` ledger, agents MUST read and follow:

- `docs/prompts-and-agent-specs/HOW-TO-USE-FACTS.md`
- `docs/prompts-and-agent-specs/FACT_AUTHORING_GUIDE.md`

### **Facts Automation:**
The repository runs three coherent CI workflows against the ledger. All target `stage3-hub-manager` (de-facto trunk; `main` does not exist yet but is listed for forward-compat).

| Local | Purpose | CI workflow |
|---|---|---|
| `bun run facts:sync` | Regenerate baseline managed blocks from `.facts` (writes) | — |
| `bun run facts:check` | Verify baselines match `.facts` (read-only) | `facts-consistency.yml` |
| `bun run facts:tests` | Per-fact gate: every in-scope `@implemented` Shape A fact must point at a real test that exits 0 | `facts-driven-tests.yml` |

- **Installation:** Run `bun run scripts/install_hooks.ts` once per clone to enable pre-commit warnings.
- **CI enforcement:** PRs to trunk are blocked by `facts-consistency` (doc drift) and `facts-driven-tests` (per-fact validation). Code-level subsystem tests run in `ci.yml` (`ash-core`, `hub-manager backend`, `bridge integration`) with per-job `paths:` filters.
- **Full operational guide:** `docs/agent-docs/FACTS_CI_WORKFLOW_GUIDE.md` (see §8 CI Architecture Overview for the design principles).

That document is the operational contract for how to use the `facts` CLI, how to interpret lifecycle tags (`@draft`, `@spec`, `@implemented`), and how to safely run `facts` commands via `tools/facts-env.bat` without mutating project state.

**Baseline docs:** Before implementing anything, agents MUST read:
- `docs/prompts-and-agent-specs/AGENT_START_BUNDLE_BASELINE.md`
- `docs/prompts-and-agent-specs/HOW-TO-USE-FACTS.md`

## **Fact-driven workflow (small-scope edits to `.facts`):**

When the user authorizes a `.facts` maintenance edit (promoting one fact `@spec` → `@implemented`, or one `[gate, …]` gap → `[spec, gate, …]`), follow the reusable pattern in `docs/prompts-and-agent-specs/FACT_WORKFLOW_PATTERN.md`. The first concrete run is captured in `docs/prompts-and-agent-specs/DEMO_FACT_WORKFLOW_RUN.md` as a worked example.

In short:

- **One fact per run.** Never edit labels or IDs; never add or remove facts in this pattern.
- **Run only the scoped test** named in the fact's `command:` field. Never run a blanket `facts check` and never re-run the full suite.
- **If green, edit `.facts` tags only** (Option A: swap `spec` for `implemented`; Option B: add `spec` to a `[gate, …]` list, optionally adding an aspirational `command:`).
- **Adjust `FACTS_STATE_BASELINE.md` only where it would be materially stale.** Do NOT edit the other four baselines in this pattern — flag stale lines for a future maintenance pass.
- **Log every run** in a `DEMO_FACT_WORKFLOW_RUN`-style transcript. Stage and commit on a clean tree; never push without explicit user instruction.


## MCP Servers & Grounding

This project uses MCP (Model Context Protocol) servers to ground implementations and debugging. Use these tools before proposing changes or declaring success.

### 1. TypeScript MCP (`typescript-mcp`)
**Purpose:** Precise TypeScript-aware analysis and refactoring.
- **Grounding Implementation:** Use `mcp__typescript__get_definitions` to resolve imported types/symbols. Do NOT guess file structures.
- **Pre-flight Check:** ALWAYS run `mcp__typescript__get_diagnostics` before running tests to catch type errors early.
- **Refactoring:** NEVER use manual Edit/Write for symbol renames; use `mcp__typescript__rename_symbol`.
- **Porting:** Use `mcp__typescript__find_references` to identify the transitive closure of dependencies for any function being moved or ported.
- **Type Safety:** Use `mcp__typescript__get_type_at_position` to verify complex return types.

### 2. Tree-sitter MCP (`mcp-server-tree-sitter`)
**Purpose:** Inspect real tree-sitter ASTs, especially for Bash.
- **Bash AST Grounding:** When working on `src/ash-core/bash-parser/*` or `security-extract.ts`, use this MCP to parse example shell snippets and inspect the *actual* node shapes that `tree-sitter-bash` produces (commands, words, redirections, heredocs, etc.).
- **Structural Discovery:** Use tree-sitter queries (S-expressions) when you need to match patterns across many code samples; this is more precise than grep for syntax-level patterns.

## Invoking MCPs in Claude Code

Both MCPs are configured in `.mcp.json` at the repo root and available as tools in Claude Code. All tools are **pre-approved** and run without permission prompts.

Server entries (verbatim):
- `typescript` → `npx typescript-mcp` (Node-based, no extra setup).
- `tree_sitter` → `.venv/Scripts/python.exe -m mcp_server_tree_sitter` (Windows venv; tool names are `mcp__tree_sitter__*`).

If the tree-sitter tools are missing from a session, the server was added without a CLI restart — restart Claude Code (or `/mcp` reload) to pick them up. Smoke-test: `printf '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2024-11-05","capabilities":{},"clientInfo":{"name":"smoke","version":"0"}}}\n' | .venv/Scripts/python.exe -m mcp_server_tree_sitter` should return a `result` with `serverInfo.name == "tree_sitter"`.

### TypeScript MCP Tools (12 total)

**Analysis Tools:**
- `mcp__typescript__get_diagnostics(root, filePath)` — Get TypeScript errors/warnings for a file. **Run before tests to catch type errors early.**
- `mcp__typescript__get_definitions(root, filePath, line, symbolName)` — Find where a symbol is defined (imports, types, functions, classes).
- `mcp__typescript__get_type_at_symbol(root, filePath, line, symbolName)` — Get the full type signature of a symbol.
- `mcp__typescript__get_symbols_in_scope(root, filePath, line)` — List all symbols visible at a code location.
- `mcp__typescript__get_module_symbols(root, moduleName)` — Get all exports from a module.
- `mcp__typescript__get_type_in_module(root, moduleName, typeName)` — Get detailed type info for a specific exported type.

**Refactoring Tools:**
- `mcp__typescript__find_references(root, filePath, line, symbolName)` — Find all usages of a symbol. **Use before deleting or moving code.**
- `mcp__typescript__rename_symbol(root, filePath, line, oldName, newName)` — Rename a symbol across all files. **Never manually rename; use this.**
- `mcp__typescript__delete_symbol(root, filePath, line, symbolName)` — Delete a symbol and all its references.
- `mcp__typescript__move_file(root, oldPath, newPath)` — Move a file and update all imports.
- `mcp__typescript__move_directory(root, sourcePath, targetPath)` — Move a directory and update all imports.
- `mcp__typescript__list_tools()` — List all available TypeScript MCP tools.

### Tree-sitter MCP Tools (26 total)

**Project & Language Management:**
- `mcp__tree_sitter__configure(config_path, cache_enabled, max_file_size_mb, log_level)` — Configure the tree-sitter server.
- `mcp__tree_sitter__register_project_tool(path, name, description)` — Register a project directory for analysis.
- `mcp__tree_sitter__list_projects_tool()` — List all registered projects.
- `mcp__tree_sitter__remove_project_tool(project_name)` — Unregister a project.
- `mcp__tree_sitter__list_languages()` — List supported languages (bash, typescript, python, etc.).
- `mcp__tree_sitter__check_language_available(language)` — Check if a language is available.

**File & AST Inspection:**
- `mcp__tree_sitter__list_files(project, pattern)` — List files in a project matching a pattern.
- `mcp__tree_sitter__get_file(project, file_path)` — Read a file's contents.
- `mcp__tree_sitter__get_file_metadata(project, file_path)` — Get file metadata (size, lines, etc.).
- `mcp__tree_sitter__get_ast(project, file_path)` — Get the full parse tree for a file. **Use to inspect real Bash AST node shapes.**
- `mcp__tree_sitter__get_node_at_position(project, file_path, line, column)` — Get the AST node at a specific position.
- `mcp__tree_sitter__get_node_types(project, file_path)` — Get all node types in a file's AST.

**Pattern Matching & Queries:**
- `mcp__tree_sitter__run_query(project, file_path, query)` — Execute a tree-sitter S-expression query. **Use for structural pattern matching.**
- `mcp__tree_sitter__build_query(language, description)` — Build a tree-sitter query from a description.
- `mcp__tree_sitter__adapt_query(query, language)` — Adapt a query to work with a different language.
- `mcp__tree_sitter__get_query_template_tool(language)` — Get query templates for a language.
- `mcp__tree_sitter__list_query_templates_tool()` — List all available query templates.
- `mcp__tree_sitter__find_text(project, pattern)` — Find text matching a regex across files.

**Analysis & Complexity:**
- `mcp__tree_sitter__get_symbols(project, file_path)` — Extract all symbols (functions, classes, vars) from a file.
- `mcp__tree_sitter__analyze_project(project)` — Analyze an entire project structure.
- `mcp__tree_sitter__get_dependencies(project, file_path)` — Extract dependencies/imports from a file.
- `mcp__tree_sitter__analyze_complexity(project, file_path)` — Calculate complexity metrics.
- `mcp__tree_sitter__find_similar_code(project, file_path, threshold)` — Find code duplication.
- `mcp__tree_sitter__find_usage(project, symbol)` — Find where a symbol is used.

**Maintenance:**
- `mcp__tree_sitter__clear_cache()` — Clear the parse tree cache.
- `mcp__tree_sitter__diagnose_config()` — Diagnose configuration issues.


## Available MCP Tools — Perplexity

You have access to the Perplexity MCP server for **external ground truth and decision grounding**. Auth tokens are pre-configured in `.mcp.json`.

### Critical Rule: Big Decisions Require Grounding via Perplexity

**Non-negotiable:** Any decision that affects architecture, security scope, or test coverage must be grounded via a Perplexity `perplexity_reason` call **before** committing to the approach. This includes:

- SCOPE vs EXTEND decisions (expand gate capabilities or keep v1 minimal?)
- Architecture tradeoffs (pytest-only vs full-stack Playwright?)
- Security threat coverage (which attack classes to handle in this phase?)
- Pattern viability (is tree-sitter approach X reliable for detecting Y?)
- **Test idioms with safety implications** (e.g., `xfail` vs `skip` for security tests — a wrong choice can execute unmitigated attack payloads in CI)
- **Cross-process / cross-runtime test patterns** (pytest fixture booting a Bun process; Windows-vs-Linux signal semantics; port-allocation race conditions)
- **Anything novel since your training cutoff** — Bun runtime quirks, late-2025/2026 CVEs (CVE-2026-44118 et al.), OpenClaw Claw Chain, Playwright+Bun integration, recent pytest plugins

Do NOT rationalize away this requirement. A 10–15 second `perplexity_reason` call is cheaper than building the wrong thing.

**Encouragement, not just permission.** You have UNFETTERED Perplexity access (rate-limit ~50 req/min — do not parallel-fire more than 3-4 at once). Pacing matters; throughput does not. **Default to grounding, not guessing.** Pre-Perplexity confidence (training-data recall) is unreliable for: novel toolchains, 2025-2026 CVEs, library best practices that shift quickly, and any pattern where a wrong choice has safety / security consequences. **You will get things wrong without it** — the wave-1 validation in this session caught an `xfail`-in-CI mistake that would have executed real fork bombs.

**When in doubt: ask Perplexity, not yourself.** This is cheaper than building the wrong thing AND cheaper than the user catching the error in review.

### The 4 Perplexity Tools (Cost Ladder)

| Tool | Best For | Latency | When to Use |
|------|----------|---------|-----------|
| `perplexity_search` | Find URLs / CVE numbers / version strings | ~1s | Quick fact lookup (no synthesis needed) |
| `perplexity_ask` | Sourced answers to technical questions | ~3–5s | "What is the pattern for X?" |
| `perplexity_reason` | **Architecture & security tradeoffs** | ~10–15s | **BEFORE big decisions** |
| `perplexity_research` | Comprehensive threat models, deep investigation | 60s+ | Session-start threat landscape analysis |

### When NOT to Use Perplexity

- ❌ Questions about your own codebase (use TypeScript MCP or tree-sitter MCP instead)
- ❌ Validating your own test results (that's circular; Perplexity is for external ground truth)
- ❌ Inside tight test loops (front-load research at session start; use `perplexity_ask` for individual patterns during coding)

### Phase 5 Concrete Integration

For the categorical-superiority E2E gate (Phase 5), Perplexity calls plug in as:

- Session-start threat model (`perplexity_research`)  
- Tradeoff decisions (`perplexity_reason`)  
- Pattern-specific questions (`perplexity_ask`)


**Reference:** `docs/agent-docs/HOW_TO_USE_PERPLEXITY.md` for complete mental model and anti-patterns.

### 4. Playwright MCP (`@playwright/mcp`)
**Purpose:** Browser automation for UI testing and verification.
- **Verification:** Use `mcp__playwright__navigate` and `mcp__playwright__screenshot` to verify frontend changes.
- **Debugging:** Use `mcp__playwright__get_console_logs` to debug browser-side errors.
- **Local Binary:** `node_modules/.bin/playwright-mcp.exe`.

Invoke only when external ground truth materially affects a decision.
Do not use for questions answerable from repo files.

### When to Use Which Tools

| Task | Tool | Note |
|------|------|------|
| Verify no type errors before coding | `mcp__typescript__get_diagnostics` | Always run this first |
| Find where a type/function is defined | `mcp__typescript__get_definitions` | Ground all imports |
| See who uses a symbol | `mcp__typescript__find_references` | Before deleting or moving |
| Rename a function/type | `mcp__typescript__rename_symbol` | Never use manual edit |
| Inspect Bash AST structure | `mcp__tree_sitter__get_ast` | For bash-parser debugging |
| Find Bash patterns | `mcp__tree_sitter__run_query` | S-expressions match syntax |
| Check code duplication | `mcp__tree_sitter__find_similar_code` | Refactoring guidance |
| Extract symbols from file | `mcp__tree_sitter__get_symbols` | Project analysis |

## Development Workflow

1.  **Grounding:** Use MCP tools to verify existing symbols, types, and structures.
2.  **Diagnostics:** Run TypeScript diagnostics to ensure a clean baseline.
3.  **Implementation:** Follow the patterns identified during grounding.
4.  **Verification:** 
    - Re-run TypeScript diagnostics.
    - Execute tests using `bun test`.
    - Cross-reference with `docs/agent-docs/mcp-setup-guide.md` if server issues occur.

## Windows Compatibility Note
The TypeScript MCP server is patched for Windows compatibility via `scripts/patch-typescript-mcp.js`. This patch is maintained automatically via a `postinstall` hook. If the server reports "TypeScript not detected," run `bun run postinstall` to re-apply the patch.

## Environment & Runtime
- **Runtime:** Bun (`bun`) is the primary runtime and package manager.
- **Python:** Use the project-local `.venv` for Python-based tools (like the Tree-sitter MCP).
- **Paths:** Always use absolute paths or verify working directory context when invoking MCP binaries.

## Related Documents

- `docs/prompts-and-agent-specs/HOW-TO-USE-FACTS.md` — Canonical guide for `facts` CLI usage and `.facts` lifecycle.
- `docs/prompts-and-agent-specs/FACTS_SCHEMA_BASELINE.md` — CanonClaw facts schema (Shape A/B, tags, sections).
- `docs/prompts-and-agent-specs/FACTS_STATE_BASELINE.md` — Current lifecycle/tag distribution and gate coverage.
- `docs/prompts-and-agent-specs/AGENT_START_BUNDLE_BASELINE.md` — Canonical start-of-session bundle.
- `docs/prompts-and-agent-specs/SESSION_RESUME_PRIMER_BASELINE.md` — Normalized primer template + baseline content.
- `docs/prompts-and-agent-specs/PROJECT_ORGANIZATION_CHECKPOINT.md` — Narrative summary of the master organization pass.
- `docs/prompts-and-agent-specs/FACT_WORKFLOW_PATTERN.md` — Reusable pattern for single-fact `@spec`→`@implemented` (or `[gate, …]`→`[spec, gate, …]`) edits.
- `docs/prompts-and-agent-specs/DEMO_FACT_WORKFLOW_RUN.md` — Worked example of the pattern (quote validators promotion, 2026-05-24).
- `docs/prompts-and-agent-specs/FACT_AUTHORING_GUIDE.md` — Authoritative scaffold for adding well-formed `.facts` entries.
- `docs/agent-docs/HOW_TO_USE_OPENCLAW.md` — Guide for containerized OpenClaw.
- `docs/agent-docs/HOW_TO_USE_PLAYWRIGHT.md` — Guide for Playwright MCP tools.
- `docs/agent-docs/HOW_TO_USE_PERPLEXITY.md` — Guide for Perplexity MCP tools.
- `AGENTS.md` — Fact-driven development loop (facts add → implement → facts check).
- `AGENTIC_CONTRACT.md` — Per-phase TDD + facts gate; defines when work is actually “done”.
- `docs/agent-docs/mcp-setup-guide.md` — MCP paths, Windows patch notes, troubleshooting.