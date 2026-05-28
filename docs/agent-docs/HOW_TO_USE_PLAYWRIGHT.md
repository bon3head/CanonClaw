# How to Use Playwright MCP Tools

This guide explains how to use the Playwright Model Context Protocol (MCP) server integrated into the ASH project for browser automation.

## Overview

The Playwright MCP server allows you to launch a real Chromium browser, navigate to websites, interact with elements, and take screenshots. This is essential for verifying frontend changes, testing HITL (Human-In-The-Loop) interactions, and debugging visual issues.

## Available Tools

The Playwright MCP server provides a wide range of tools. The most common ones are:

### 1. `mcp__playwright__navigate`
**Purpose:** Navigate to a specific URL.
- **Parameters:** `url` (string)

### 2. `mcp__playwright__screenshot`
**Purpose:** Take a screenshot of the current page.
- **Parameters:** `name` (string), `selector` (optional string)

### 3. `mcp__playwright__click`
**Purpose:** Click on an element.
- **Parameters:** `selector` (string)

### 4. `mcp__playwright__fill`
**Purpose:** Fill an input field.
- **Parameters:** `selector` (string), `value` (string)

### 5. `mcp__playwright__get_console_logs`
**Purpose:** Retrieve the browser console logs.

## When to Use Playwright

| Scenario | Recommended Action |
|----------|--------------------|
| Verifying a new UI component | Launch browser → `navigate` to dev server → `screenshot`. |
| Debugging a frontend crash | `navigate` → `get_console_logs`. |
| Testing a multi-step workflow | `click`, `fill`, and `navigate` through the flow. |
| Scraping data from a dynamic SPA | `navigate` → `evaluate` or `get_content`. |

## Configuration Details

- **Binary:** `node_modules/.bin/playwright-mcp.exe`
- **Browsers:** Chromium is pre-installed in the project environment.
- **Headless:** By default, Playwright runs in headless mode.

## Troubleshooting

- **-32000 Error:** Ensure the binary path in `.mcp.json` is correct and browsers are installed (`npx playwright install chromium`).
- **Timeout Errors:** Web pages can take time to load. Use `wait_for_selector` or `wait_for_load_state` if available, or simply try again after a short delay.
