---
name: nlm-reauth-procedure
description: NotebookLM manual cookies authentication workflow and successful reauth status
metadata:
  type: reference
---

# NLM Reauthentication Procedure

## Manual Cookies Login
Command format:
```bash
nlm login --manual --file <path-to-cookies-file>
```

**Success Procedure:**
```bash
nlm login --manual --file docs/AGENTcookiesFILE.txt
```

Expected output:
```
Authenticating profile: default (None)
✓ Successfully authenticated!
  Profile saved: default
  Credentials saved to: /var/home/justin/.notebooklm-mcp-cli/profiles/default
```

## Status: ✓ ACTIVE (2026-05-17)
- Last verified: 2026-05-17
- Profile: default
- Credentials location: `~/.notebooklm-mcp-cli/profiles/default`
- Cookies source: `docs/AGENTcookiesFILE.txt` (sensitive — DO NOT commit)

## Notes
- Cookies file contains sensitive authentication data
- Profile is automatically set as default after successful auth
- MCP server will use this profile for NotebookLM API access
