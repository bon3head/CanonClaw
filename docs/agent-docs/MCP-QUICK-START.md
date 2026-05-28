# MCP Tools Quick Start — ASH Project

All MCP tools in this project are **pre-approved** and run without permission prompts. This document shows how to use each one effectively.

## Overview

| Server | Purpose | When to Use |
|--------|---------|-----------|
| **TypeScript MCP** | Type-safe code analysis & refactoring | Before tests, symbol renames, import verification |
| **Tree-sitter MCP** | AST inspection for Bash/TypeScript/Python | Bash parser debugging, structural pattern matching |
| **Perplexity MCP** | Web-grounded research & reasoning | External API versions, security patterns, current info |
| **Playwright MCP** | Browser automation for UI testing | Manual UI verification, end-to-end testing |

---

## TypeScript MCP (12 tools)

**Pre-flight check before any code change:**
```bash
mcp__typescript__get_diagnostics(root, filePath)
```
Returns TypeScript errors/warnings. Always run this first to catch type issues before tests.

**Symbol analysis:**
```bash
mcp__typescript__get_definitions(root, filePath, line, symbolName)
mcp__typescript__get_type_at_symbol(root, filePath, line, symbolName)
mcp__typescript__get_symbols_in_scope(root, filePath, line)
```

**Refactoring tools (never manual edit for these):**
```bash
mcp__typescript__rename_symbol(root, filePath, line, oldName, newName)
mcp__typescript__find_references(root, filePath, line, symbolName)
mcp__typescript__delete_symbol(root, filePath, line, symbolName)
mcp__typescript__move_file(root, oldPath, newPath)
```

**Example:** Before moving a file, always run `find_references` to understand the impact.

---

## Tree-sitter MCP (26 tools)

**Register the project (one-time):**
```bash
mcp__tree_sitter__register_project_tool(path, name, description)
# Example: register_project_tool("C:\\PROJECTS\\Loom-Dev\\CanonClaw", "ash", "Antonio Sovereign Harness")
```

**Inspect AST for Bash debugging:**
```bash
mcp__tree_sitter__get_ast(project, file_path)
```
Shows the full parse tree. Use when understanding `bash-parser.ts` output or debugging semantic patterns.

**Structural pattern matching:**
```bash
mcp__tree_sitter__run_query(project, file_path, query)
```
Execute tree-sitter S-expression queries to find syntax patterns across code samples.

**Example query:** Find all command substitutions:
```
(command_substitution)
```

**Extract symbols:**
```bash
mcp__tree_sitter__get_symbols(project, file_path)
```

---

## Perplexity MCP (4 tools)

**Quick URL/snippet lookup (no auth required):**
```bash
mcp__perplexity__perplexity_search(query)
```
Returns ranked list of URLs and snippets. Fast, cheap, no authentication.

**AI-answered question with sources:**
```bash
mcp__perplexity__perplexity_ask(query)
```
Returns synthesized answer + numbered citations. Use for "what's the right pattern for X" questions.

**Step-by-step reasoning (requires auth):**
```bash
mcp__perplexity__perplexity_reason(query)
```
For logic, tradeoffs, complex comparisons. Slower (requires thinking).

**Deep multi-source research (requires auth, ~60s+):**
```bash
mcp__perplexity__perplexity_research(query)
```
For comprehensive investigation. Returns detailed response + citations. Use sparingly.

**When to use:**
- `perplexity_search` — "find me the CVE number for X"
- `perplexity_ask` — "how do modern frameworks handle concurrent writes"
- `perplexity_reason` — "should we use approach A or B, and why"
- `perplexity_research` — "comprehensive threat model for sandbox escape vectors"

---

## Playwright MCP (browser automation)

**Navigation:**
```bash
mcp__playwright__browser_navigate(url)
```

**Snapshots (accessibility tree — better than screenshots):**
```bash
mcp__playwright__browser_snapshot()
```
Returns the DOM structure + element descriptions. Use this before actions.

**Interactions:**
```bash
mcp__playwright__browser_click(target)
mcp__playwright__browser_type(target, text)
mcp__playwright__browser_select_option(target, values)
```

**Network monitoring:**
```bash
mcp__playwright__browser_network_requests(static=false)
mcp__playwright__browser_network_request(index, part="response-body")
```

**Screenshots (for visual verification):**
```bash
mcp__playwright__browser_take_screenshot(type="png", fullPage=true)
```

**Workflow:**
1. `browser_navigate(url)` — go to the page
2. `browser_snapshot()` — see the structure
3. `browser_click(target)` or `browser_type(target, text)` — interact
4. `browser_snapshot()` — verify result
5. `browser_take_screenshot()` — capture for documentation

---

## Configuration

**Pre-approved commands in `.claude/settings.json`:**

All Bash commands, MCP tools, and Read operations are pre-approved. You will NOT see permission prompts for:
- Bash: git, bun, npm, node, python, curl, find, grep, cat, cd, etc.
- MCP tools: all TypeScript, tree-sitter, Perplexity, Playwright tools
- Read: any file read operation

**Edit/Write commands require one-time approval per file.** This protects against accidental overwrites but is tracked in your session.

---

## Example Workflows

### Scenario 1: Rename a Symbol Across Codebase
```
1. mcp__typescript__find_references(root, filePath, line, symbolName)
   → See all usages
2. mcp__typescript__rename_symbol(root, filePath, line, oldName, newName)
   → Refactor all at once (never manual edit for renames)
3. mcp__typescript__get_diagnostics(root, "**/*.ts")
   → Verify no type errors
```

### Scenario 2: Debug Bash Parser Issue
```
1. mcp__tree_sitter__get_ast(ash, "src/ash-core/bash-parser/bashParser.ts")
   → Inspect the parse tree for a failing test case
2. mcp__tree_sitter__run_query(ash, file, "(command_substitution)")
   → Find all command substitutions to understand patterns
3. mcp__typescript__get_definitions(root, "bashParser.ts", line, symbol)
   → Understand what a function does
```

### Scenario 3: Verify UI Change Works
```
1. bun run dev
   → Start the dev server (background)
2. mcp__playwright__browser_navigate("http://localhost:5173/lab")
   → Open the page
3. mcp__playwright__browser_snapshot()
   → See current state
4. mcp__playwright__browser_click(element)
   → Interact
5. mcp__playwright__browser_snapshot()
   → Verify result
6. mcp__playwright__browser_take_screenshot(fullPage=true)
   → Capture for documentation
```

---

## Troubleshooting

**TypeScript MCP not working:**
- Ensure `npx typescript-mcp` is in PATH
- Run `bun run postinstall` to re-patch Windows compatibility
- Check: `npm list typescript` shows it's installed

**Tree-sitter MCP not working:**
- Ensure `.venv/Scripts/python.exe -m mcp_server_tree_sitter` works
- Verify `.venv` exists: `.venv\Scripts\activate.bat`
- Run: `mcp__tree_sitter__diagnose_config()`

**Perplexity MCP not working:**
- Tokens are embedded in `.mcp.json` — do NOT check them into git
- Try `perplexity_search("test")` first (no auth required)
- If it fails, restart Claude Code to reload `.mcp.json`

**Playwright MCP not working:**
- Ensure `node_modules/.bin/playwright-mcp.exe` exists
- Run: `bun install` to ensure playwright binary is present
- Check: `bun run` can find playwright

---

## Safety Notes

- **Never guess file paths.** Always use TypeScript MCP to resolve imports.
- **Never manually rename symbols.** Use `rename_symbol` to update all references.
- **Never delete code without checking references.** Run `find_references` first.
- **Perplexity tokens are embedded in `.mcp.json`.** This file is project-local, not global. Never push tokens to git.
- **Playwright runs real browsers.** CI and automation tests use headless mode. Manual tests can show a visible browser.

---

## Next: Phase 5 E2E Testing with Playwright

When the categorical-superiority E2E gate is designed, Playwright will drive:
- Frontend form submission (approval request)
- Backend dispatch (bridging to sidecar)
- Sidecar approval verdict
- Result assertion in the UI

See `docs/superpowers/specs/` for the E2E gate design once it's written.
