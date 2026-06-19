// SP2 ki-server-token-untracked: the A0 X-API-KEY is read at runtime from the
// A0_API_KEY env var or ~/.a0_api_key — NEVER hardcoded as a literal in tracked
// source. This binds the security invariant (design §7) to a verifiable test.
// NOTE: this file deliberately contains NO real token value, so it never trips the
// repo-wide leak grep (the only sanctioned token fixtures live in check-api-keys.test.ts).
import { test, expect } from "bun:test";
import { readFileSync } from "node:fs";

const A0_SOURCES = [
  "scripts/a0-dispatch-cli.ts",
  "scripts/a0-fleet-cli.ts",
  "scripts/a0-health-server.ts",
];

test("no A0 X-API-KEY string literal is hardcoded in the dispatch/health source", () => {
  for (const f of A0_SOURCES) {
    const src = readFileSync(f, "utf-8");
    // a hardcoded header like `"X-API-KEY": "somevalue"` is forbidden; the function
    // form `"X-API-KEY": apiKey()` (no quoted value) is the required, safe pattern.
    expect(src).not.toMatch(/["']X-API-KEY["']\s*:\s*["'][A-Za-z0-9_]{6,}["']/);
  }
});

test("the A0 token is sourced from the A0_API_KEY env var or ~/.a0_api_key", () => {
  for (const f of ["scripts/a0-dispatch-cli.ts", "scripts/a0-fleet-cli.ts"]) {
    const src = readFileSync(f, "utf-8");
    expect(src).toMatch(/A0_API_KEY/);
    expect(src).toMatch(/\.a0_api_key/);
  }
});
