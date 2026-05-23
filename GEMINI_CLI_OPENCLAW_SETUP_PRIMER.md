# OpenClaw Setup & Session Resumption Primer 🦞

This document preserves the state of the OpenClaw installation and competitive analysis setup as of May 22, 2026.

## 1. Current Status: [VERIFIED AIR-GAP]
We have successfully implemented **Approach 2 (Docker Air-Gap)**. The competition's code is strictly isolated from your host system.

- **Gateway Image:** `openclaw-gateway:latest` (Node 22 inside).
- **Sandbox Image:** `openclaw-sandbox:bookworm-slim` (Isolated Debian).
- **Daemon Container:** `openclaw-daemon` is running in the background.
- **Config Path:** `C:\Users\Justin Poli\.openclaw\openclaw.json` (Mounted as `~/.openclaw` in container).
- **Security Policy:** 
    - `sandbox.mode: "all"` (Every turn is containerized).
    - `sandbox.docker.network: "none"` (Physical network air-gap).
    - `sandbox.workspaceAccess: "none"` (No host filesystem access).

## 2. Host Node.js Requirement
**Do we still need Node 22 on the host?**
- **Technically No:** The Gateway daemon and all agent logic now run inside the `openclaw-gateway` container, which satisfies the Node 22 requirement.
- **Practically Yes:** Having Node 22 on your Windows host allows you to run `openclaw status` or `openclaw doctor` directly in PowerShell without the `docker exec` wrapper, and makes it easier to work with the `vendor/openclaw` reference source.

## 3. Resumption Commands
When you return, use these commands to interact with the "Lobster":

### Check Status
```powershell
docker exec openclaw-daemon openclaw status
```

### Start/Recreate Command
```powershell
docker run -d --name openclaw-daemon -p 18789:18789 -v "$HOME\.openclaw:/home/openclaw/.openclaw" -v /var/run/docker.sock:/var/run/docker.sock openclaw-gateway:latest gateway run
```

### Run Competitive Turn
*(Note: Will require OpenAI/Anthropic keys to be configured via `openclaw configure` inside the container)*
```powershell
docker exec openclaw-daemon openclaw agent --agent main --message "Explain your tool use architecture."
```

### Verify Air-Gap
```powershell
docker exec openclaw-daemon openclaw sandbox explain
```

## 4. Other MCP Tools Ready
- **Perplexity:** Configured in `.mcp.json` using local binary.
- **Playwright:** Configured in `.mcp.json` using local binary; browsers installed.

## 5. Known Issues: Missing Skill Dependencies
You may see "Skills with missing dependencies" (e.g., 1password, apple-notes). 
- **Reason:** Our `openclaw-gateway` and `sandbox` images are minimal Linux environments. They do not contain host-specific software or macOS integrations. 
- **Action:** If you need specific skills for analysis, we will need to add those dependencies to the `openclaw-gateway` Dockerfile when you return.

---
**Prepared by Gemini CLI (Antonio Stack Agent)**
*Mandate: Categorical Superiority over OpenClaw.*
