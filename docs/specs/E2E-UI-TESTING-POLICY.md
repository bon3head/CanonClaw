# UI End-to-End Testing Policy

> **MANDATE:** No UI feature is considered complete or tagged `@implemented` in `.facts` until it is verified by a full browser-driven Playwright test. API-only tests (HTTP assertions) are necessary but insufficient for UI-facing components.

This document enforces structural end-to-end (E2E) verification for the frontend Vue application (`stack/ai-hub-manager/frontend`), ensuring that what the user sees matches the security and functional guarantees of the backend and ASH core.

## 1. The Playwright Proof Obligation

For every UI component or flow defined in `EVENTUAL-future_ui_intentions.md` (e.g., SequenceCommander, MemoryVault, HitlModal) or the upcoming PRD:

1. **Browser Driven:** Tests must launch a real browser (Chromium/Webkit/Firefox) via Playwright and interact with the DOM using user-facing selectors (`getByRole`, `getByLabel`, `getByTestId`).
2. **Full Stack:** The Playwright `webServer` configuration must boot the complete stack (Bun sidecar + FastAPI uvicorn backend + Vite dev server).
3. **No Mocking the Gate:** You may mock external LLM APIs, but you MUST NOT mock the local FastAPI backend or the ASH bash gate. The test must trigger real system transitions.
4. **Fact Traceability:** The `.facts` ledger entry for a UI feature MUST use the Playwright test command as its verification proof.
   - Example: `command: 'cd stack/ai-hub-manager/frontend && npx playwright test tests/e2e/hitl-approval-flow.spec.ts'`

## 2. Secure Test Authentication

E2E testing requires authenticating the Playwright browser session without compromising the security of the production application or resorting to insecure "no-auth" development modes.

**The Policy:**
We do not disable auth for tests. Instead, we use Playwright's state injection to securely bypass interactive login flows using cryptographically valid, short-lived test tokens.

### Implementation Steps

1. **Test-Mode Environment:**
   Configure the FastAPI backend to recognize a `TESTING_MODE=true` environment variable. When active, the backend accepts tokens signed by a known local `TEST_SECRET_KEY` (never deployed to production).

2. **Deterministic Token Generation:**
   Before tests run, a global setup script (`global-setup.ts`) calls a dedicated test-only endpoint (e.g., `/api/v1/auth/test-token`) or locally signs a JWE/JWT with the `TEST_SECRET_KEY` to mint an administrative session.

3. **Playwright Storage State:**
   Use Playwright's `browserContext.addCookies()` or `page.evaluate()` to inject the generated token into `localStorage`/`sessionStorage` or secure HTTP-only cookies before navigating to the app.

```typescript
// Example: Playwright secure auth injection pattern
import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page, context }) => {
  // 1. Generate or fetch deterministic test token
  const testToken = generateTestJWE({ role: 'admin', session_id: 'test-123' });
  
  // 2. Inject into storage state
  await page.addInitScript((token) => {
    window.localStorage.setItem('ash_auth_token', token);
  }, testToken);
  
  // 3. Navigate to application
  await page.goto('/');
});
```

4. **Visual Verification (Traceability):**
   Critical path tests (e.g., a hitl-modal denial) must capture artifacts to prove the UI rendered the correct state.
   - Configure Playwright to retain traces on failure (`trace: 'retain-on-failure'`).
   - For major milestones, explicitly capture screenshots in the test block to store in `docs/screenshots/` (e.g., `await page.screenshot({ path: 'docs/screenshots/phase5c-ui-denied.png' })`).

## 3. Playwright Configuration Checklist

Ensure `stack/ai-hub-manager/frontend/playwright.config.ts` maintains these standards:

- [ ] `webServer`: Boots all three services (Vue, FastAPI, Bun) and waits for their respective URLs to return 200 OK.
- [ ] `reuseExistingServer`: Set to `!process.env.CI` to speed up local dev while ensuring clean slate in CI.
- [ ] `workers`: Set to `1` in CI to prevent database/Redis state collisions and port conflicts.
- [ ] `testDir`: Isolates E2E tests in `tests/e2e/`, ensuring Vitest unit tests (in `src/`) do not overlap.
- [ ] `actionTimeout`: Enforce strict timeouts (e.g., 10s) to catch infinite loops or blocked websocket streams early.

## 4. Converting Option B to Option A

In Phase 5 SUB-E, we pivoted to "Option B" (HTTP API golden-path) because the UI was not wired. 
**Phase 5c Scope:** The immediate next step for the UI is to convert the `api-golden-path.spec.ts` into a true UI test that types `cat /proc/self/environ` into the Vue command bar, clicks submit, and asserts that the `HitlModal.vue` or error panel renders the correct denial string in the DOM.

This policy applies immediately to Phase 5c and all future UI-facing facts.
