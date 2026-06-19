# Perplexity Web API MCP Integration Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Install and configure the Perplexity Web API MCP Server globally on Windows and configure the Antigravity IDE settings to authenticate and enable all advanced tools.

**Architecture:** Approach B (Globally install the NPM module and launch it via Node.exe directly to bypass CMD execution environment limits on Windows).

**Tech Stack:** Node.js, NPM, MCP (Model Context Protocol).

---

### Task 1: Global Package Installation

**Files:**
- Create: None (npm global location)
- Test: Verify existence of `C:\Users\Justin Poli\AppData\Roaming\npm\node_modules\perplexity-web-api-mcp\dist\index.js`

- [ ] **Step 1: Install perplexity-web-api-mcp globally**

  Run: `npm install -g perplexity-web-api-mcp`
  Expected: Successful installation output with package version (e.g., `perplexity-web-api-mcp@...`).

- [ ] **Step 2: Verify the installed script exists**

  Run in PowerShell: `Test-Path "C:\Users\Justin Poli\AppData\Roaming\npm\node_modules\perplexity-web-api-mcp\dist\index.js"`
  Expected: `True`

---

### Task 2: Configure Antigravity IDE MCP Config

**Files:**
- Modify: `C:\Users\Justin Poli\.gemini\antigravity-ide\mcp_config.json`

- [ ] **Step 1: Write the config JSON**

  Write to `C:\Users\Justin Poli\.gemini\antigravity-ide\mcp_config.json` (overwrite/create):
  ```json
  {
    "mcpServers": {
      "perplexity-web": {
        "command": "node",
        "args": [
          "C:\\Users\\Justin Poli\\AppData\\Roaming\\npm\\node_modules\\perplexity-web-api-mcp\\dist\\index.js"
        ],
        "env": {
          "PERPLEXITY_SESSION_TOKEN": "eyJhbGciOiJkaXIiLCJlbmMiOiJBMjU2R0NNIn0..MK9fXMz01J0RaO6T.ItH77ZIzuFNs41iOephWi1seH_I_AdZQcTa-wtCQo9U35OWsLU4AyRTAydGqFzdmA1wZAauZ0MxcpfQYns6iqbdAmLRbi8QgQYkGk48A75ykOliphgw4AF39vc_e029Ff3Ww6cGGSmkpylX3QZFEY0aBf1LVga0ExuqVCZdYAviE7TiTGaHrr3CmSNMGE3R3LyGhFaNueJu4jTFuZy4y0UbqW0nwvO1MFmmtCY5V3Q742U3uSu--gHe76hSfzNc_qao-FXiHUhqoe-LDvqHmdzZjCGIORZoz6IqrdqJEUoNSAUUXS6gPvJs-2_7IOFDCIIP_5Qy6xF3g1_fhYHvaP0JHj_Le8lLlVLHj2GYIhQd1PtXwVkIpD_I-kaeVIf-coWsBgNKwpWgHit9rpJ63fX-XbO-vOaO09v6t2PwtxeKisP-cPgY.R0FFZwe12HH6A7hLBHB8Xw",
          "PERPLEXITY_CSRF_TOKEN": "976075dc78d2be4776b12689ff49c8dcefd47721dcfb1861e3747f29f6a7baa4"
        }
      }
    }
  }
  ```

- [ ] **Step 2: Verify file contents**

  Run: `cat "C:\Users\Justin Poli\.gemini\antigravity-ide\mcp_config.json"`
  Expected: JSON prints successfully.

---

### Task 3: Standalone Verification of MCP Server Execution

**Files:**
- Test: Run command process to check for immediate crash or stderr.

- [ ] **Step 1: Execute server process in dry run mode**

  Set environment variables and launch the JS file via node under a 5000ms timeout task:
  Run in Powershell:
  ```powershell
  $env:PERPLEXITY_SESSION_TOKEN="eyJhbGciOiJkaXIiLCJlbmMiOiJBMjU2R0NNIn0..MK9fXMz01J0RaO6T.ItH77ZIzuFNs41iOephWi1seH_I_AdZQcTa-wtCQo9U35OWsLU4AyRTAydGqFzdmA1wZAauZ0MxcpfQYns6iqbdAmLRbi8QgQYkGk48A75ykOliphgw4AF39vc_e029Ff3Ww6cGGSmkpylX3QZFEY0aBf1LVga0ExuqVCZdYAviE7TiTGaHrr3CmSNMGE3R3LyGhFaNueJu4jTFuZy4y0UbqW0nwvO1MFmmtCY5V3Q742U3uSu--gHe76hSfzNc_qao-FXiHUhqoe-LDvqHmdzZjCGIORZoz6IqrdqJEUoNSAUUXS6gPvJs-2_7IOFDCIIP_5Qy6xF3g1_fhYHvaP0JHj_Le8lLlVLHj2GYIhQd1PtXwVkIpD_I-kaeVIf-coWsBgNKwpWgHit9rpJ63fX-XbO-vOaO09v6t2PwtxeKisP-cPgY.R0FFZwe12HH6A7hLBHB8Xw"
  $env:PERPLEXITY_CSRF_TOKEN="976075dc78d2be4776b12689ff49c8dcefd47721dcfb1861e3747f29f6a7baa4"
  node "C:\Users\Justin Poli\AppData\Roaming\npm\node_modules\perplexity-web-api-mcp\dist\index.js"
  ```
  Expected: Process starts successfully, remains running (waiting for stdio JSON-RPC), and does not immediately exit or crash. (We will terminate the task manually after checking it runs).
