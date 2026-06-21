# Reference: opencode-mcp server-manager (for our defaultServerManager + smoke test)

> REFERENCE-ONLY. Clone (gitignored): `docs/claw-research/oss-harness/opencode-mcp` (AlaeddineMessadi, MIT, 328
> tests, `@opencode-ai/sdk`, upgraded May 2026). Confirms our SDK-flavor choice and hands us the exact
> boot/attach/health/auth/shutdown pattern for `openCodeServerManager.ts` (primer next-action #2) + smoke test.

## SDK flavor (RESOLVED): bind `@opencode-ai/sdk`
```ts
import { createOpencodeClient, createOpencodeServer, OpencodeClient } from "@opencode-ai/sdk";
```
- `createOpencodeServer({ hostname, port, timeout })` → `{ url, close() }` (in-process boot).
- `createOpencodeClient({ baseUrl, ... })` → typed `OpencodeClient` (attach to running server).
- NOT the anomalyco `opencode-sdk-js` (`new Opencode()`/`session.chat`). Decision locked.

## ensureServer() pattern (port into defaultServerManager)
1. Probe `GET ${baseUrl}/global/health` with `AbortSignal.timeout(3000)`; healthy iff `res.healthy === true`
   (optional `Authorization: Basic base64(user:pass)` when `OPENCODE_SERVER_PASSWORD` set).
2. If healthy → ATTACH (`managedByUs:false`).
3. Else if `autoServe !== false` → `createOpencodeServer({hostname,port,timeout})`, store `managedServer`,
   register shutdown, re-probe for version (`managedByUs:true`). Else throw "not running & AUTO_SERVE=false".
4. **Coalesce concurrent startups** via a `Map<baseUrl, Promise>` in-flight cache → only one `createOpencodeServer`
   per URL (prevents EADDRINUSE / leaked handles). Keyed by normalized baseUrl (trailing-slash stripped).
5. **Shutdown:** register once — `process.on("exit"|"SIGINT"|"SIGTERM")` → `managedServer.close()` → our `dispose()`.
6. Managed in-process servers DO NOT enforce auth → probe them unauthenticated; only external servers get creds.

## Error classification (port into the adapter/client resiliency)
`OpenCodeError.isTransient` = status ∈ {429,502,503,504}; `isAuth` = {401,403}; `isNotFound` = 404.
Connection errors: msg includes econnrefused/enotfound/ehostunreach/fetch failed/network error/socket hang up.
Constants: `MAX_RETRIES=2`, `BASE_DELAY_MS=500`, `MAX_RECONNECT_ATTEMPTS=3`.

## Env surface (mirror in our manager; we override defaults to FREE)
`OPENCODE_BASE_URL` (def `http://127.0.0.1:4096`) · `OPENCODE_SERVER_USERNAME` (def `opencode`) ·
`OPENCODE_SERVER_PASSWORD` (enables auth) · `OPENCODE_AUTO_SERVE` (def true). Their `*_DEFAULT_PROVIDER/MODEL`
default to PAID (anthropic/claude) — IGNORE; free-only governs.

## Our deltas (do NOT copy wholesale)
- It is a full MCP SERVER (80 tools/10 resources/6 prompts) — we take ONLY the server-manager half.
- Add our headless boot env on `createOpencodeServer`/spawn: `OPENCODE_DISABLE_AUTOUPDATE=true`,
  `OPENCODE_DISABLE_LSP_DOWNLOAD=true`, `OPENCODE_DISABLE_CLAUDE_CODE=true`.
- Keep our injected-port seam: bind `createOpencodeClient` → `OpencodeClientLike` inside `defaultServerManager`;
  unit tests still inject fakes; this real binding is exercised only by the gated smoke test.
- Files to read in the clone: `src/server-manager.ts`, `src/client.ts`, `scripts/mcp-smoke-test.mjs`.
