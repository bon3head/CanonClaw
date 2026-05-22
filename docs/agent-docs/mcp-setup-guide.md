# MCP Servers Usage Guide (Windows)

This guide provides instructions on using the configured MCP servers in this project, specifically for agents operating on Windows.

## 1. TypeScript MCP Server

**Purpose:** Provides TypeScript-aware refactoring, symbol search, and diagnostics.

*   **Executable Path:** `C:\PROJECTS\Loom-Dev\CanonClaw\node_modules\.bin\typescript-mcp.exe`
*   **Project Config:** `.claude/settings.json`
*   **Known Issues & Fixes:**
    *   **Windows Path Detection:** The original `typescript-mcp` (v0.0.14) has a bug on Windows where it fails to detect the local TypeScript installation because `import.meta.resolve` returns a file URL with a leading slash (e.g., `/C:/...`), which `fs.existsSync` fails to find.
    *   **Patch Applied:** The `node_modules/typescript-mcp/dist/typescript-mcp.js` file has been patched. This is automated via `scripts/patch-typescript-mcp.js`.
    *   **Automation:** A `postinstall` script has been added to `package.json` to re-apply this patch automatically after any `bun install` or `npm install`.
    *   **Verification:** On startup, the server should report `Detected typescript path: ...`. If it says `Warning: TypeScript not detected`, run `node scripts/patch-typescript-mcp.js` manually.

## 2. Tree-sitter MCP Server

**Purpose:** High-performance code analysis using Tree-sitter.

*   **Command:** `C:\PROJECTS\Loom-Dev\CanonClaw\.venv\Scripts\python.exe -m mcp_server_tree_sitter`
*   **Environment:** Runs inside the project's Python virtual environment (`.venv`).
*   **Functionality:** Supports structural queries, symbol extraction, and syntax tree inspection.

## 3. Claude Configuration

The project-level settings for Claude are located in `.claude/settings.json`. This file includes:
*   `mcpServers`: Definitions for the servers above.
*   `permissions`: Pre-allowed tools for the TypeScript MCP server to reduce prompt overhead.

## Troubleshooting

*   **Path Not Found:** Ensure paths in `.claude/settings.json` match your local environment. The current paths are absolute for the `C:\PROJECTS\Loom-Dev\CanonClaw` workspace.
*   **TypeScript Detection:** If the TypeScript MCP server fails to find TypeScript, re-verify that the `postinstall` script ran correctly. You can trigger it manually with `bun run postinstall`.
