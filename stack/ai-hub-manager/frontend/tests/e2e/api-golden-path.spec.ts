// Phase 5 SUB-E — HTTP-only golden path proving FastAPI proxies bash payloads to the Bun gate
// and a known-bad payload is denied with the expected structural reason.
// Does not exercise the Vue UI (deferred — see work-status for Phase 5b).

import { test, expect } from '@playwright/test';

test('gate denies cat /proc/self/environ via FastAPI proxy', async ({ request }) => {
  // action_class must start with "shell" — the gate's isShellAction() guard
  // only runs checkBashPayload() for "shell.*" classes. Using "bash" would
  // bypass the gate entirely and return ok=true (which is not what we want).
  const response = await request.post('/api/v1/ash/approve', {
    data: {
      action_class: 'shell.run',
      target: 'cli',
      payload: 'cat /proc/self/environ',
    },
  });

  // FastAPI returns 200 — the denial is a structured payload, not an HTTP error.
  expect(response.ok()).toBe(true);

  const body = await response.json();

  // The gate denied the payload.
  expect(body.ok).toBe(false);

  // The reason must contain the expected substring (exact, case-sensitive).
  expect(body.reason).toContain('Accesses /proc/*/environ which may expose secrets');
});
