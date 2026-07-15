{
  "name": "antonio-sovereign-harness",
  "version": "0.1.0",
  "private": true,
  "description": "ASH — sovereign local-first agentic harness (data-processing utility)",
  "type": "module",
  "module": "src/ash-core/index.ts",
  "scripts": {
    "test": "bun test tests/ash tests/ui",
    "postinstall": "node scripts/patch-typescript-mcp.js"
  },
  "dependencies": {
    "openclaw": "^2026.5.20"
  },
  "devDependencies": {
    "@playwright/mcp": "^0.0.75",
    "@playwright/test": "^1.60.0",
    "perplexity-web-api-mcp": "^0.11.0",
    "tree-sitter-bash": "0.25.1",
    "typescript": "^6.0.3",
    "typescript-mcp": "^0.0.14",
    "web-tree-sitter": "0.25.10"
  }
}
