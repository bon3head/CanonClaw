// Phase 5 SUB-E — Playwright config for the HTTP-only API golden-path test.
// Boots two processes: the Bun sidecar (gate) and FastAPI (proxy hub),
// then runs a single test proving FastAPI correctly proxies bash payloads
// to the Bun gate and denial flows back with the expected structured reason.
//
// WINDOWS / ESM NOTE: package.json has "type":"module" so __dirname is
// unavailable. Use fileURLToPath + import.meta.url instead.

import { defineConfig, devices } from '@playwright/test';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const repoRoot = path.resolve(__dirname, '../../..');
const hubManagerDir = path.resolve(__dirname, '..');

export default defineConfig({
  testDir: './tests/e2e',

  // One retry would risk executing a dangerous payload twice in CI.
  retries: 0,

  // One worker — the two webServers have a start-order dependency (sidecar must
  // be up before FastAPI resolves its first ASH call).
  workers: 1,

  use: {
    baseURL: 'http://127.0.0.1:8765',
  },

  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],

  webServer: [
    // 1 — Bun sidecar (ASH gate).
    // url (not port) is HTTP-readiness, not just TCP-bind. Perplexity-grounded
    // flake-fix: a process can bind a TCP port before the HTTP handler is
    // wired, so port-only checks race the actual request.
    {
      command: 'bun run src/ash-core/bridge/sidecar.ts',
      cwd: repoRoot,
      url: 'http://127.0.0.1:4242/v1/health',
      env: {
        ASH_SIDECAR_PORT: '4242',
        ASH_BASH_GATE: 'on',
      },
      reuseExistingServer: false,
      timeout: 20_000,
    },
    // 2 — FastAPI hub manager (proxy layer). /openapi.json is auto-mounted
    // and has no external dependencies, so it's a safe readiness probe even
    // on a box without Redis/Qdrant/docker.
    {
      command: 'uv run uvicorn backend.main:app --port 8765 --host 127.0.0.1',
      cwd: hubManagerDir,
      url: 'http://127.0.0.1:8765/openapi.json',
      env: {
        ASH_SIDECAR_PORT: '4242',
        ASH_SIDECAR_HOST: '127.0.0.1',
      },
      reuseExistingServer: false,
      timeout: 30_000,
    },
  ],
});
