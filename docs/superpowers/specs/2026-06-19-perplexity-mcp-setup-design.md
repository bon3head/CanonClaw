# Perplexity Web API MCP Server Setup Design

This document details the configuration and verification plan for installing the `perplexity-web-api-mcp` server in the Antigravity IDE on Windows.

## Goal Description
Integrate Perplexity AI search, research, and reasoning capabilities into the Antigravity IDE using the user's Pro subscription. This will enable access to advanced tools (`perplexity_research`, `perplexity_reason`) without needing a paid API key, leveraging browser session cookies.

## User Review Required
No breaking changes or security regressions are expected, but the `mcp_config.json` containing sensitive cookies will reside in the user's local AppData path: `C:\Users\Justin Poli\.gemini\antigravity-ide\mcp_config.json`. This path is outside version control and secure.

> [!WARNING]
> Keep the `mcp_config.json` file private. Do not check it into version control (it is ignored by default as it is outside the project repository).

## Proposed Changes

### Configuration Strategy (Approach B)
We will globally install the `perplexity-web-api-mcp` module and run it using the native Windows `node.exe` engine. This is the most robust setup method on Windows, avoiding command execution wrappers or WSL path issues.

#### [NEW] [mcp_config.json](file:///C:/Users/Justin%20Poli/.gemini/antigravity-ide/mcp_config.json)
Configure the MCP server to point to the global installation node script and include the credentials:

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

---

## Verification Plan

### Automated/Local Tests
1. **Package Installation**: Run `npm install -g perplexity-web-api-mcp` on Windows and verify that the global path `C:\Users\Justin Poli\AppData\Roaming\npm\node_modules\perplexity-web-api-mcp\dist\index.js` is created and exists.
2. **Standalone Run Test**: Run the command directly from the shell with the environment variables to verify that the server boots successfully without errors:
   ```powershell
   $env:PERPLEXITY_SESSION_TOKEN="eyJhbGciOiJ..."
   $env:PERPLEXITY_CSRF_TOKEN="976075..."
   node "C:\Users\Justin Poli\AppData\Roaming\npm\node_modules\perplexity-web-api-mcp\dist\index.js"
   ```
   (Expect standard JSON-RPC schema output or no immediate crashes).

### Manual Verification
- Restart the Antigravity IDE session to ensure the config file `mcp_config.json` is reloaded.
- Run a test prompt inside the IDE to verify that the `perplexity_ask` or `perplexity_search` tool can be resolved and yields accurate results.
