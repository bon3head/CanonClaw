# Rotation Guard Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Per-error-kind cooldown escalation, daily-quota awareness, and thaw-on-recovery in the LiteLLM layer, proven black-box through the gateway and e2e through FCC.

**Architecture:** Policy-as-data (`rotation-policy.yaml`, domain) + one CustomLogger adapter (`rotation_guard.py`, infrastructure) + bun:test mock-upstream harness (test boundary). Native LiteLLM `retry_policy`/`allowed_fails_policy` adopted config-first; the adapter covers only what config cannot express (429-daily vs 429-burst duration split, thaw). Spec: `docs/superpowers/specs/2026-07-06-rotation-guard-design.md`. Verbatim evidence: `docs/agent-docs/LITELLM-VERBATIM-ROTATION-REFERENCE.md`.

**Tech Stack:** litellm 1.89.2 (pinned, `.venv/bin/litellm`), Python 3.12 (adapter only), Bun + bun:test (everything else), PyYAML (ships with litellm).

## Global Constraints

- NO key material in any tracked file or log line — mock keys are literal `"mock"`, dead-key fault injection uses literal `"sk-dead"`.
- FREE models only in production config; mock models only in test configs.
- KAME tree (`docs/claw-research/kame-api-engine/`) reference-only — never import/copy; numbers live in `rotation-policy.yaml` with citations.
- bun:test only — NO pytest. The Python adapter is covered black-box through the proxy.
- TDD Guard strict: red test watched failing BEFORE implementation code, every task. Refresh guard state via scoped `tdd-guard:report` at each red/green step (memory: `protect_facts_hook_false_positives`).
- Environment traps (memory: `zsh_equals_expansion_bash_errors`): `PYTHONPATH=` prefix on every litellm spawn; teardown by PID (direct child handle), never `pkill -f`; `printf`/file+parse, never `echo "$json"`; quote `=`-labels.
- `async_filter_deployments` exceptions are RE-RAISED by the router (`router.py:7707`) — every guard hook body must be exception-contained.
- Commit header ≤ 120 chars (commitlint).
- Fresh verification output pasted before any "done" claim.

## File Structure

```
infra/litellm/rotation-policy.yaml          # NEW  domain data: markers + ladders
infra/litellm/rotation_guard.py             # NEW  the ONLY Python artifact
infra/litellm/litellm-config.yaml           # MOD  router_settings + callbacks wire
tests/tier5/rotation/mock-upstream.ts       # NEW  scripted OpenAI-compatible fault server
tests/tier5/rotation/mock-upstream.test.ts  # NEW  unit tests for the mock itself
tests/tier5/rotation/proxy-harness.ts       # NEW  boot/readiness/teardown/log helpers
tests/tier5/rotation/rotation-guard.e2e.test.ts  # NEW  behavior suite T1-T8
```

---

### Task 1: Mock upstream server

**Files:**
- Create: `tests/tier5/rotation/mock-upstream.ts`
- Test: `tests/tier5/rotation/mock-upstream.test.ts`

**Interfaces:**
- Produces: `startMockUpstream(): Promise<MockUpstream>` where
  `MockUpstream = { port: number, url: string, script(model: string, phases: Phase[]): Promise<void>, hits(): Promise<Record<string, number>>, reset(): Promise<void>, stop(): void }`
  and `Phase = { status: number, body: object, headers?: Record<string, string>, sticky?: boolean }`.
  Endpoints: `POST /v1/chat/completions` (consumes phase queue per model; last phase sticky if `sticky:true`, else final phase repeats), `GET /v1/models`, `POST /__script` `{model, phases}`, `GET /__script` → `{hits}`, `POST /__reset`.

- [ ] **Step 1: Write the failing test**

```typescript
// tests/tier5/rotation/mock-upstream.test.ts
import { describe, test, expect, beforeAll, afterAll } from "bun:test";
import { startMockUpstream, type MockUpstream } from "./mock-upstream";

let mock: MockUpstream;

beforeAll(async () => {
  mock = await startMockUpstream();
});

afterAll(() => {
  mock.stop();
});

describe("mock upstream", () => {
  test("serves scripted phases in order, last repeats", async () => {
    await mock.reset();
    await mock.script("mock-a", [
      { status: 429, body: { error: { message: "Rate limit exceeded: free-models-per-day", code: 429 } } },
      { status: 200, body: null, sticky: true }, // body null => default success completion
    ]);
    const call = () =>
      fetch(`${mock.url}/v1/chat/completions`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer mock" },
        body: JSON.stringify({ model: "mock-a", messages: [{ role: "user", content: "hi" }] }),
      });
    const r1 = await call();
    expect(r1.status).toBe(429);
    const b1 = await r1.json();
    expect(b1.error.message).toContain("free-models-per-day");
    const r2 = await call();
    expect(r2.status).toBe(200);
    const b2 = await r2.json();
    expect(b2.choices[0].message.content).toBe("MOCK OK");
    const r3 = await call(); // sticky repeats
    expect(r3.status).toBe(200);
  });

  test("tracks per-model hit counts and resets", async () => {
    await mock.reset();
    await mock.script("mock-b", [{ status: 200, body: null, sticky: true }]);
    await fetch(`${mock.url}/v1/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer mock" },
      body: JSON.stringify({ model: "mock-b", messages: [{ role: "user", content: "hi" }] }),
    });
    const hits = await mock.hits();
    expect(hits["mock-b"]).toBe(1);
    expect(hits["mock-a"] ?? 0).toBe(0);
    await mock.reset();
    expect((await mock.hits())["mock-b"] ?? 0).toBe(0);
  });

  test("GET /v1/models lists scripted models", async () => {
    await mock.reset();
    await mock.script("mock-a", [{ status: 200, body: null, sticky: true }]);
    const r = await fetch(`${mock.url}/v1/models`, { headers: { Authorization: "Bearer mock" } });
    expect(r.status).toBe(200);
    const j = await r.json();
    expect(j.data.some((m: { id: string }) => m.id === "mock-a")).toBe(true);
  });

  test("respects Retry-After header phase", async () => {
    await mock.reset();
    await mock.script("mock-a", [
      { status: 429, body: { error: { message: "Too many requests, retry shortly", code: 429 } }, headers: { "Retry-After": "1" }, sticky: true },
    ]);
    const r = await fetch(`${mock.url}/v1/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer mock" },
      body: JSON.stringify({ model: "mock-a", messages: [{ role: "user", content: "hi" }] }),
    });
    expect(r.status).toBe(429);
    expect(r.headers.get("retry-after")).toBe("1");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test tests/tier5/rotation/mock-upstream.test.ts 2>&1 | tail -5`
Expected: FAIL — `Cannot find module './mock-upstream'`

- [ ] **Step 3: Write the implementation**

```typescript
// tests/tier5/rotation/mock-upstream.ts
export type Phase = {
  status: number;
  body: object | null;
  headers?: Record<string, string>;
  sticky?: boolean;
};

export type MockUpstream = {
  port: number;
  url: string;
  script(model: string, phases: Phase[]): Promise<void>;
  hits(): Promise<Record<string, number>>;
  reset(): Promise<void>;
  stop(): void;
};

function successCompletion(model: string) {
  return {
    id: `chatcmpl-mock-${Date.now()}`,
    object: "chat.completion",
    created: Math.floor(Date.now() / 1000),
    model,
    choices: [
      {
        index: 0,
        message: { role: "assistant", content: "MOCK OK" },
        finish_reason: "stop",
      },
    ],
    usage: { prompt_tokens: 1, completion_tokens: 2, total_tokens: 3 },
  };
}

export async function startMockUpstream(): Promise<MockUpstream> {
  const scripts = new Map<string, Phase[]>();
  const hitCounts = new Map<string, number>();

  const server = Bun.serve({
    port: 0,
    async fetch(req) {
      const url = new URL(req.url);

      if (url.pathname === "/__script" && req.method === "POST") {
        const { model, phases } = (await req.json()) as { model: string; phases: Phase[] };
        scripts.set(model, [...phases]);
        return Response.json({ ok: true });
      }
      if (url.pathname === "/__script" && req.method === "GET") {
        return Response.json({ hits: Object.fromEntries(hitCounts) });
      }
      if (url.pathname === "/__reset" && req.method === "POST") {
        scripts.clear();
        hitCounts.clear();
        return Response.json({ ok: true });
      }
      if (url.pathname === "/v1/models") {
        return Response.json({
          object: "list",
          data: [...scripts.keys()].map((id) => ({ id, object: "model", owned_by: "mock" })),
        });
      }
      if (url.pathname === "/v1/chat/completions" && req.method === "POST") {
        const body = (await req.json()) as { model: string };
        const model = body.model;
        hitCounts.set(model, (hitCounts.get(model) ?? 0) + 1);
        const queue = scripts.get(model);
        if (!queue || queue.length === 0) {
          return Response.json(
            { error: { message: `no script for model ${model}`, code: 404 } },
            { status: 404 },
          );
        }
        const phase = queue.length === 1 ? queue[0] : (queue.shift() as Phase);
        const payload = phase.body ?? successCompletion(model);
        return Response.json(payload, { status: phase.status, headers: phase.headers ?? {} });
      }
      return new Response("not found", { status: 404 });
    },
  });

  const port = server.port;
  const url = `http://127.0.0.1:${port}`;
  const post = (path: string, payload: object) =>
    fetch(`${url}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

  return {
    port,
    url,
    async script(model, phases) {
      await post("/__script", { model, phases });
    },
    async hits() {
      const r = await fetch(`${url}/__script`);
      const j = (await r.json()) as { hits: Record<string, number> };
      return j.hits;
    },
    async reset() {
      await post("/__reset", {});
    },
    stop() {
      server.stop(true);
    },
  };
}
```

Note on phase semantics: when one phase remains it repeats forever (sticky by construction);
`sticky:true` on the last phase documents intent at call sites.

- [ ] **Step 4: Run test to verify it passes**

Run: `bun test tests/tier5/rotation/mock-upstream.test.ts 2>&1 | tail -5`
Expected: `4 pass, 0 fail`

- [ ] **Step 5: Verify existing suites untouched**

Run: `bun test tests/scripts/ tests/tier5/hooks/ 2>&1 | tail -3`
Expected: same green baseline as before this task.

- [ ] **Step 6: Commit**

```bash
git add tests/tier5/rotation/mock-upstream.ts tests/tier5/rotation/mock-upstream.test.ts
git commit -m "test(rotation): scripted OpenAI-compatible mock upstream for rotation-guard suite"
```

---

### Task 2: Proxy harness + baseline plumbing test

**Files:**
- Create: `tests/tier5/rotation/proxy-harness.ts`
- Test: extend `tests/tier5/rotation/rotation-guard.e2e.test.ts` (create with baseline test only)

**Interfaces:**
- Consumes: `startMockUpstream()` from Task 1.
- Produces: `startProxy(opts: ProxyOpts): Promise<ProxyHandle>` where
  `ProxyOpts = { mockUrl: string, withGuard?: boolean, policyPath?: string }`,
  `ProxyHandle = { port: number, url: string, logPath: string, pid: number, stop(): Promise<void> }`.
  Also `chat(proxyUrl: string, model: string, opts?: { stream?: boolean }): Promise<Response>`,
  `readLog(handle: ProxyHandle): Promise<string>`,
  `TEST_POLICY: object` (fast ladders), `writeTestPolicy(overrides?: object): Promise<string>` → temp path.
  Generated test config uses `routing_strategy` default, `num_retries: 0`, groups:
  `solo-a` = [mock-a, `model_info.id: mock-a-id`], `solo-b` = [mock-b, id `mock-b-id`],
  `duo` = [mock-a id `mock-a-id`, mock-b id `mock-b-id`] (explicit shared ids — one guard
  state entry per upstream regardless of group).

- [ ] **Step 1: Write the failing baseline test**

```typescript
// tests/tier5/rotation/rotation-guard.e2e.test.ts
import { describe, test, expect, beforeAll, afterAll } from "bun:test";
import { startMockUpstream, type MockUpstream } from "./mock-upstream";
import { startProxy, chat, readLog, type ProxyHandle } from "./proxy-harness";

let mock: MockUpstream;
let proxy: ProxyHandle;

beforeAll(async () => {
  mock = await startMockUpstream();
  await mock.script("mock-a", [{ status: 200, body: null, sticky: true }]);
  await mock.script("mock-b", [{ status: 200, body: null, sticky: true }]);
  proxy = await startProxy({ mockUrl: mock.url }); // no guard yet
}, 60_000);

afterAll(async () => {
  await proxy?.stop();
  mock?.stop();
});

describe("baseline plumbing (no guard)", () => {
  test("proxy serves both mock deployments through duo group", async () => {
    const r1 = await chat(proxy.url, "duo");
    expect(r1.status).toBe(200);
    const j1 = await r1.json();
    expect(j1.choices[0].message.content).toBe("MOCK OK");
    const r2 = await chat(proxy.url, "solo-a");
    expect(r2.status).toBe(200);
    const r3 = await chat(proxy.url, "solo-b");
    expect(r3.status).toBe(200);
    const hits = await mock.hits();
    expect((hits["mock-a"] ?? 0) + (hits["mock-b"] ?? 0)).toBeGreaterThanOrEqual(3);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test tests/tier5/rotation/rotation-guard.e2e.test.ts 2>&1 | tail -5`
Expected: FAIL — `Cannot find module './proxy-harness'`

- [ ] **Step 3: Write the harness**

```typescript
// tests/tier5/rotation/proxy-harness.ts
import { mkdtempSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const REPO_ROOT = resolve(import.meta.dir, "../../..");
const LITELLM_BIN = join(REPO_ROOT, ".venv/bin/litellm");

export type ProxyOpts = { mockUrl: string; withGuard?: boolean; policyPath?: string };
export type ProxyHandle = {
  port: number;
  url: string;
  logPath: string;
  pid: number;
  stop(): Promise<void>;
};

// Fast ladders: identical math to production policy, shrunk constants so the
// suite completes in seconds. daily floor 5s / cap 5s (audit F3), minute base 1 ceiling 2,
// server base 0.5 ceiling 1.
export const TEST_POLICY = {
  version: 1,
  fail_open: true,
  markers: {
    daily: [
      "perday", "per day", "per-day", "/day", "requests per day", "tokens per day",
      "daily", "rpd", "insufficient_quota", "insufficient quota",
      "free-models-per-day", "credits exhausted",
    ],
  },
  ladders: {
    daily: { floor_s: 5, cap_s: 5 }, // audit F3: cap bounds the guard's hardcoded 20*2^(n-1) daily escalation base — keeps the test daily window at exactly 5s
    minute: { base_s: 1, ceiling_s: 2 },
    server: { base_s: 0.5, ceiling_s: 1 },
  },
};

export function writeTestPolicy(overrides: object = {}): string {
  const dir = mkdtempSync(join(tmpdir(), "rotation-policy-"));
  const policy = { ...TEST_POLICY, ...overrides };
  const path = join(dir, "rotation-policy.yaml");
  writeFileSync(path, JSON.stringify(policy)); // YAML superset: JSON is valid YAML
  return path;
}

function testConfigYaml(mockUrl: string, withGuard: boolean): string {
  const dep = (name: string, id: string) => `
  - model_name: ${name}
    litellm_params: { model: openai/${id.replace("-id", "")}, api_key: mock, api_base: "${mockUrl}/v1" }
    model_info: { id: ${id} }`;
  const guardBlock = withGuard ? `
litellm_settings:
  callbacks: rotation_guard.guard_instance
` : "";
  return `model_list:${dep("solo-a", "mock-a-id")}${dep("solo-b", "mock-b-id")}${dep("duo", "mock-a-id")}${dep("duo", "mock-b-id")}
router_settings:
  num_retries: 0
  allowed_fails: 100
  cooldown_time: 1
${guardBlock}general_settings: {}
`;
}

async function freePort(): Promise<number> {
  const s = Bun.serve({ port: 0, fetch: () => new Response("") });
  const p = s.port;
  s.stop(true);
  return p;
}

export async function startProxy(opts: ProxyOpts): Promise<ProxyHandle> {
  const dir = mkdtempSync(join(tmpdir(), "rotation-proxy-"));
  const configPath = join(dir, "config.yaml");
  writeFileSync(configPath, testConfigYaml(opts.mockUrl, opts.withGuard ?? false));
  if (opts.withGuard) {
    // config-relative module resolution (get_instance_fn): copy guard next to config
    const guardSrc = join(REPO_ROOT, "infra/litellm/rotation_guard.py");
    if (existsSync(guardSrc)) {
      writeFileSync(join(dir, "rotation_guard.py"), readFileSync(guardSrc));
    }
  }
  const port = await freePort();
  const logPath = join(dir, "proxy.log");
  const logFile = Bun.file(logPath);
  const child = Bun.spawn(
    [LITELLM_BIN, "--config", configPath, "--port", String(port)],
    {
      cwd: dir,
      env: {
        ...process.env,
        PYTHONPATH: "",
        LITELLM_LOG: "INFO", // audit F1: verbose_proxy_logger sits at WARNING by default — without this every log-grep assert silently fails
        ROTATION_POLICY_PATH: opts.policyPath ?? writeTestPolicy(),
      },
      stdout: logFile,
      stderr: logFile,
    },
  );

  const url = `http://127.0.0.1:${port}`;
  const deadline = Date.now() + 45_000;
  for (;;) {
    try {
      const r = await fetch(`${url}/v1/models`, {
        headers: { Authorization: "Bearer sk-noauth" },
        signal: AbortSignal.timeout(2_000),
      });
      if (r.status === 200) break;
    } catch {
      // not up yet
    }
    if (Date.now() > deadline) {
      child.kill(9);
      throw new Error(`proxy did not become ready; log: ${logPath}`);
    }
    await Bun.sleep(1_000);
  }

  return {
    port,
    url,
    logPath,
    pid: child.pid,
    async stop() {
      child.kill(9); // direct child handle: no pkill self-match risk
      await child.exited;
    },
  };
}

export async function chat(
  proxyUrl: string,
  model: string,
  opts: { stream?: boolean } = {},
): Promise<Response> {
  return fetch(`${proxyUrl}/v1/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer sk-noauth" },
    body: JSON.stringify({
      model,
      messages: [{ role: "user", content: "hi" }],
      max_tokens: 10,
      ...(opts.stream ? { stream: true } : {}),
    }),
    signal: AbortSignal.timeout(30_000),
  });
}

export async function readLog(handle: ProxyHandle): Promise<string> {
  return readFileSync(handle.logPath, "utf-8");
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `bun test tests/tier5/rotation/rotation-guard.e2e.test.ts 2>&1 | tail -5`
Expected: `1 pass, 0 fail` (allow ~15-30s: proxy boot)

- [ ] **Step 5: Commit**

```bash
git add tests/tier5/rotation/proxy-harness.ts tests/tier5/rotation/rotation-guard.e2e.test.ts
git commit -m "test(rotation): proxy harness (ephemeral boot, PID teardown) + baseline plumbing green"
```

---

### Task 3: Native reliability config in production litellm-config.yaml

**Files:**
- Modify: `infra/litellm/litellm-config.yaml` (router_settings block, currently lines 41-50)

**Interfaces:**
- Produces: production `router_settings` carrying `retry_policy` + `allowed_fails_policy` (exact values below). NO callbacks wire yet (guard lands Task 8 — config must stay bootable throughout).

- [ ] **Step 1: Red check — config lacks policies**

Run: `grep -c "retry_policy\|allowed_fails_policy" infra/litellm/litellm-config.yaml`
Expected: `0`

- [ ] **Step 2: Apply the edit**

Append inside `router_settings:` (after the `fallbacks:` list):

```yaml
  retry_policy:                               # per-exception retries (types/router.py:497)
    AuthenticationErrorRetries: 0             # dead key: fail fast to fallback
    RateLimitErrorRetries: 2
    TimeoutErrorRetries: 1
    InternalServerErrorRetries: 2
  allowed_fails_policy:                       # N tolerated, cooldown on N+1 (types/router.py:480)
    AuthenticationErrorAllowedFails: 0        # cooldown on 1st auth failure
    RateLimitErrorAllowedFails: 2             # cooldown on 3rd 429 within cooldown_time window
    TimeoutErrorAllowedFails: 2
    InternalServerErrorAllowedFails: 3
```

- [ ] **Step 3: Verify — boot with dummy keys, models list serves, teardown by PID**

```bash
PYTHONPATH= OPENROUTER_KEY_1=dummy OPENROUTER_KEY_2=dummy OPENROUTER_KEY_3=dummy \
OPENROUTER_KEY_4=dummy OPENROUTER_KEY_5=dummy OPENROUTER_KEY_6=dummy \
GROQ_KEY_1=dummy GROQ_KEY_2=dummy CEREBRAS_KEY_1=dummy SAMBANOVA_KEY_1=dummy \
SAMBANOVA_KEY_2=dummy MISTRAL_KEY_1=dummy NIM_KEY_1=dummy \
.venv/bin/litellm --config infra/litellm/litellm-config.yaml --port 4123 > /tmp/rg-task3.log 2>&1 &
sleep 20
curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:4123/v1/models -H "Authorization: Bearer sk-noauth"
PID=$(ss -ltnp 2>/dev/null | grep ':4123' | grep -o 'pid=[0-9]*' | cut -d= -f2 | head -1); kill -9 "$PID"
```

Expected: `200`, then port released.

- [ ] **Step 4: Commit**

```bash
git add infra/litellm/litellm-config.yaml
git commit -m "feat(litellm): native retry_policy + allowed_fails_policy (per-kind thresholds, N+1 semantics)"
```

---

### Task 4: Policy file + guard skeleton with crash containment (spec T7)

**Files:**
- Create: `infra/litellm/rotation-policy.yaml`
- Create: `infra/litellm/rotation_guard.py`
- Test: add T7 tests to `tests/tier5/rotation/rotation-guard.e2e.test.ts`

**Interfaces:**
- Consumes: `startProxy({ withGuard: true, policyPath })`, `chat`, `readLog` from Task 2.
- Produces: `rotation_guard.guard_instance` (module-level `RotationGuard` instance); policy schema `{version, fail_open, markers:{daily:[...]}, ladders:{daily:{floor_s,cap_s}, minute:{base_s,ceiling_s}, server:{base_s,ceiling_s}}}`. Later tasks fill hook bodies — class + policy loader + containment land here.

- [ ] **Step 1: Write the failing tests (new describe block in rotation-guard.e2e.test.ts)**

```typescript
describe("T7 guard crash containment", () => {
  test("guard wired + valid policy: proxy boots and serves", async () => {
    let p: ProxyHandle | undefined;
    try {
      p = await startProxy({ mockUrl: mock.url, withGuard: true });
      const r = await chat(p.url, "duo");
      expect(r.status).toBe(200);
    } finally {
      await p?.stop();
    }
  }, 60_000);

  test("guard wired + missing policy: proxy still serves, guard NO-OP, error logged once", async () => {
    let p: ProxyHandle | undefined;
    try {
      p = await startProxy({ mockUrl: mock.url, withGuard: true, policyPath: "/nonexistent/rotation-policy.yaml" });
      const r = await chat(p.url, "duo");
      expect(r.status).toBe(200);
      const log = await readLog(p);
      expect(log).toContain("rotation-guard policy load FAILED");
      expect(log).not.toContain("Traceback (most recent call last)");
    } finally {
      await p?.stop();
    }
  }, 60_000);
});
```

- [ ] **Step 2: Run to verify red**

Run: `bun test tests/tier5/rotation/rotation-guard.e2e.test.ts 2>&1 | tail -6`
Expected: both T7 tests FAIL — proxy readiness times out (`callbacks: rotation_guard.guard_instance` names a module that does not exist yet). Baseline test still passes.

- [ ] **Step 3: Write production policy file**

```yaml
# infra/litellm/rotation-policy.yaml
# Rotation-guard policy (domain data). Numbers re-derived from KAME reference
# (docs/agent-docs/LITELLM-VERBATIM-ROTATION-REFERENCE.md §9) + live observations.
version: 1
fail_open: true                  # filter hook never raises; all-blocked => unfiltered
markers:
  daily:                         # substring match on lowercased exception text
    - "perday"
    - "per day"
    - "per-day"
    - "/day"
    - "requests per day"
    - "tokens per day"
    - "daily"
    - "rpd"
    - "insufficient_quota"
    - "insufficient quota"
    - "free-models-per-day"      # OpenRouter free daily slug (live-observed)
    - "credits exhausted"
ladders:
  daily:   { floor_s: 3600, cap_s: 86400 }
  minute:  { base_s: 20, ceiling_s: 300 }
  server:  { base_s: 5,  ceiling_s: 90 }
```

- [ ] **Step 4: Write the guard (complete file — hooks contained; enforcement logic arrives Tasks 5-7 but the full class ships now so later tasks only ADD logic, never restructure)**

```python
# infra/litellm/rotation_guard.py
"""Rotation Guard - per-error-kind cooldown escalation for the LiteLLM proxy.

CanonClaw infrastructure adapter. Spec:
docs/superpowers/specs/2026-07-06-rotation-guard-design.md
Wired via `litellm_settings: callbacks: rotation_guard.guard_instance`
(module resolves relative to the config file - get_instance_fn).

Fail-open by construction: the router RE-RAISES filter-hook exceptions
(router.py:7707), so every hook body here is exception-contained. A missing
or malformed policy file turns the guard into a NO-OP, never a crash.
"""

import asyncio
import os
import time
from typing import Any, Dict, List, Optional

import yaml
from litellm._logging import verbose_proxy_logger
from litellm.integrations.custom_logger import CustomLogger

_DEFAULT_POLICY_FILENAME = "rotation-policy.yaml"

_MINUTE_PHRASES = (
    "rate limit",
    "too many requests",
    "requests per minute",
    "high demand",
)


def _load_policy() -> Optional[dict]:
    path = os.environ.get(
        "ROTATION_POLICY_PATH",
        os.path.join(
            os.path.dirname(os.path.abspath(__file__)), _DEFAULT_POLICY_FILENAME
        ),
    )
    try:
        with open(path, "r", encoding="utf-8") as f:
            policy = yaml.safe_load(f)
        if (
            not isinstance(policy, dict)
            or "ladders" not in policy
            or "markers" not in policy
        ):
            raise ValueError(f"malformed rotation policy: {path}")
        for kind in ("daily", "minute", "server"):
            if kind not in policy["ladders"]:
                raise ValueError(f"rotation policy missing ladder: {kind}")
        return policy
    except Exception as e:  # containment: guard must never break the proxy
        verbose_proxy_logger.error(
            f"rotation-guard policy load FAILED ({e}) - guard is NO-OP"
        )
        return None


def _deployment_id(kwargs: dict) -> Optional[str]:
    litellm_params = kwargs.get("litellm_params") or {}
    model_info = litellm_params.get("model_info") or {}
    dep_id = model_info.get("id")
    return str(dep_id) if dep_id else None


class RotationGuard(CustomLogger):
    def __init__(self) -> None:
        super().__init__()
        self._policy = _load_policy()
        self._state: Dict[str, Dict[str, Any]] = {}
        self._lock = asyncio.Lock()

    # ---- classification (Task 5) ----------------------------------------
    def _classify(self, text: str, status: Optional[int]) -> str:
        markers = self._policy["markers"].get("daily", []) if self._policy else []
        if any(m in text for m in markers):
            return "daily"
        if status == 429 or any(p in text for p in _MINUTE_PHRASES):
            if status == 429 and not any(p in text for p in _MINUTE_PHRASES):
                verbose_proxy_logger.warning(
                    f"rotation-guard unclassified-429 body={text[:160]}"
                )
            return "minute"
        return "server"

    @staticmethod
    def _retry_after_seconds(exception: Any) -> Optional[float]:
        # audit F2: 3-tier header chain mirroring litellm's own _get_response_headers
        # (exception_mapping_utils.py:173-189) — RateLimitError sets .response.headers,
        # never a top-level .headers; .litellm_response_headers is the third real tier.
        headers = getattr(exception, "headers", None)
        if not headers:
            response = getattr(exception, "response", None)
            headers = getattr(response, "headers", None) if response is not None else None
        if not headers:
            headers = getattr(exception, "litellm_response_headers", None)
        if not headers:
            return None
        try:
            value = headers.get("retry-after") or headers.get("Retry-After")
            return float(value) if value is not None else None
        except (TypeError, ValueError, AttributeError):
            return None

    def _deadline(
        self, kind: str, strikes: int, retry_after: Optional[float]
    ) -> float:
        ladders = self._policy["ladders"]  # type: ignore[index]
        now = time.time()
        if kind == "daily":
            lad = ladders["daily"]
            return now + min(
                max(float(lad["floor_s"]), 20.0 * (2 ** (strikes - 1))),
                float(lad["cap_s"]),
            )
        lad = ladders[kind]
        if kind == "minute" and strikes == 1 and retry_after is not None:
            return now + retry_after
        return now + min(
            float(lad["base_s"]) * (2 ** (strikes - 1)), float(lad["ceiling_s"])
        )

    # ---- hooks ------------------------------------------------------------
    async def async_log_failure_event(self, kwargs, response_obj, start_time, end_time):
        try:
            if self._policy is None:
                return
            dep_id = _deployment_id(kwargs)
            if dep_id is None:
                return
            exception = kwargs.get("exception")
            text = str(exception or "").lower()
            status = getattr(exception, "status_code", None)
            kind = self._classify(text, status)
            async with self._lock:
                entry = self._state.setdefault(
                    dep_id, {"kind": None, "strikes": 0, "blocked_until": None}
                )
                entry["strikes"] += 1
                entry["kind"] = kind
                entry["blocked_until"] = self._deadline(
                    kind, entry["strikes"], self._retry_after_seconds(exception)
                )
                strikes = entry["strikes"]
                until = entry["blocked_until"]
            verbose_proxy_logger.info(
                f"rotation-guard action=block kind={kind} deployment={dep_id} "
                f"strikes={strikes} until={until:.0f}"
            )
        except Exception as e:
            verbose_proxy_logger.error(f"rotation-guard failure-hook contained: {e}")

    async def async_filter_deployments(
        self,
        model: str,
        healthy_deployments: List,
        messages: Optional[List] = None,
        request_kwargs: Optional[dict] = None,
        parent_otel_span: Optional[Any] = None,
    ) -> List[dict]:
        try:
            if self._policy is None or not healthy_deployments:
                return healthy_deployments
            now = time.time()
            allowed = []
            for dep in healthy_deployments:
                dep_id = (dep.get("model_info") or {}).get("id")
                entry = self._state.get(str(dep_id)) if dep_id else None
                if (
                    entry
                    and entry.get("blocked_until")
                    and entry["blocked_until"] > now
                ):
                    continue
                allowed.append(dep)
            if not allowed:
                verbose_proxy_logger.info(
                    f"rotation-guard action=fail-open model={model}"
                )
                return healthy_deployments
            return allowed
        except Exception as e:
            verbose_proxy_logger.error(f"rotation-guard filter-hook contained: {e}")
            return healthy_deployments

    async def async_log_success_event(self, kwargs, response_obj, start_time, end_time):
        try:
            if self._policy is None:
                return
            dep_id = _deployment_id(kwargs)
            if dep_id is None:
                return
            async with self._lock:
                if dep_id in self._state and self._state[dep_id]["strikes"] > 0:
                    self._state[dep_id] = {
                        "kind": None,
                        "strikes": 0,
                        "blocked_until": None,
                    }
                    thawed = True
                else:
                    thawed = False
            if thawed:
                verbose_proxy_logger.info(
                    f"rotation-guard action=thaw deployment={dep_id}"
                )
        except Exception as e:
            verbose_proxy_logger.error(f"rotation-guard success-hook contained: {e}")


guard_instance = RotationGuard()
```

- [ ] **Step 5: Run T7 tests to verify green**

Run: `bun test tests/tier5/rotation/rotation-guard.e2e.test.ts 2>&1 | tail -6`
Expected: baseline + both T7 tests pass (`3 pass, 0 fail`).

- [ ] **Step 6: Commit**

```bash
git add infra/litellm/rotation-policy.yaml infra/litellm/rotation_guard.py tests/tier5/rotation/rotation-guard.e2e.test.ts
git commit -m "feat(rotation-guard): policy file + CustomLogger adapter with crash containment (T7 green)"
```

Note: Task 4 ships the complete class (classification/ladder/thaw code included) because
splitting the Python file across tasks would force restructuring edits; Tasks 5-7 are the
BEHAVIOR gates — each proves a spec test row red-first against a guard build that could
silently not enforce it (wiring bugs, kwargs-shape bugs, timing bugs are the real risks
the red tests catch, per atom B4 🔧).

---

### Task 5: Daily blocking + unclassified-429 observability (spec T1, T6)

**Files:**
- Test: add to `tests/tier5/rotation/rotation-guard.e2e.test.ts`

**Interfaces:**
- Consumes: guarded proxy (`startProxy({ withGuard: true })`) booted in a `describe`-scoped `beforeAll` shared by Tasks 5-7 tests; `mock.hits()`; `readLog`.
- Produces: `thawAll(proxy, mock)` helper (exported from the test file or harness) used by later tests: scripts both mocks success-sticky, waits out max fast-ladder window (5.5s), calls `solo-a` + `solo-b` once each, asserting 200s — guard state clean.

- [ ] **Step 1: Write the failing tests**

```typescript
describe("guard behavior (shared guarded proxy)", () => {
  let gp: ProxyHandle;

  beforeAll(async () => {
    gp = await startProxy({ mockUrl: mock.url, withGuard: true });
  }, 60_000);

  afterAll(async () => {
    await gp?.stop();
  });

  async function thawAll() {
    await Bun.sleep(5_500); // max fast daily floor
    await mock.reset();
    await mock.script("mock-a", [{ status: 200, body: null, sticky: true }]);
    await mock.script("mock-b", [{ status: 200, body: null, sticky: true }]);
    expect((await chat(gp.url, "solo-a")).status).toBe(200);
    expect((await chat(gp.url, "solo-b")).status).toBe(200);
  }

  // audit F4: hooks run on litellm's decoupled GLOBAL_LOGGING_WORKER queue (utils.py:1197)
  // — guard state mutation is NOT ordering-guaranteed vs the next call. Gate every
  // state-then-assert sequence on the log line; never trust a fixed sleep for ordering.
  async function waitForLog(needle: string, timeoutMs = 4_000): Promise<void> {
    const deadline = Date.now() + timeoutMs;
    for (;;) {
      if ((await readLog(gp)).includes(needle)) return;
      if (Date.now() > deadline) throw new Error(`log line not seen in ${timeoutMs}ms: ${needle}`);
      await Bun.sleep(200);
    }
  }

  test("T1: daily marker blocks deployment for floor window", async () => {
    await mock.reset();
    await mock.script("mock-a", [
      { status: 429, body: { error: { message: "Rate limit exceeded: free-models-per-day", code: 429 } }, sticky: true },
    ]);
    await mock.script("mock-b", [{ status: 200, body: null, sticky: true }]);

    const strike = await chat(gp.url, "solo-a"); // deterministic strike on mock-a
    expect(strike.status).toBeGreaterThanOrEqual(400);
    await waitForLog("action=block kind=daily deployment=mock-a-id"); // F4 gate: state committed

    const hitsAfterStrike = (await mock.hits())["mock-a"] ?? 0;
    for (let i = 0; i < 4; i++) {
      const r = await chat(gp.url, "duo"); // duo filtered to mock-b only
      expect(r.status).toBe(200);
    }
    expect((await mock.hits())["mock-a"] ?? 0).toBe(hitsAfterStrike); // frozen
    await thawAll();
  }, 30_000);

  test("T6: unclassified 429 warns and is treated as minute", async () => {
    await mock.reset();
    await mock.script("mock-a", [
      { status: 429, body: { error: { message: "strange throttle xyz", code: 429 } }, sticky: true },
    ]);
    await mock.script("mock-b", [{ status: 200, body: null, sticky: true }]);
    await chat(gp.url, "solo-a");
    await waitForLog("rotation-guard unclassified-429");
    await waitForLog("action=block kind=minute deployment=mock-a-id");
    await thawAll();
  }, 30_000);
});
```

- [ ] **Step 2: Run to verify red-or-green honestly**

Run: `bun test tests/tier5/rotation/rotation-guard.e2e.test.ts 2>&1 | tail -8`
Task 4 shipped enforcement code, so these MAY pass immediately. Both outcomes are informative:
- FAIL → a real wiring/kwargs/timing bug surfaced exactly where atom B4 predicted; debug via `readLog` + `superpowers:systematic-debugging`, fix `rotation_guard.py`, re-run.
- PASS on first run → record in commit message that T1/T6 passed first-run against Task-4 build (the red phase for this behavior was Task 4 Step 2's boot-failure red).

- [ ] **Step 3: Commit**

```bash
git add tests/tier5/rotation/rotation-guard.e2e.test.ts
git commit -m "test(rotation-guard): T1 daily blocking + T6 unclassified-429 observability green"
```

---

### Task 6: Burst + server escalation windows (spec T2, T3)

**Files:**
- Test: add to the shared guarded-proxy `describe` in `tests/tier5/rotation/rotation-guard.e2e.test.ts`

**Interfaces:**
- Consumes: `gp`, `thawAll`, `mock`, `chat`, `readLog`.

- [ ] **Step 1: Write the failing tests**

```typescript
  test("T2: burst 429 excluded for the provider's Retry-After window", async () => {
    await mock.reset();
    await mock.script("mock-a", [
      // audit F2: Retry-After (3) deliberately != minute base_s (1) — a guard that fails
      // to read exception.response.headers would unblock after 1s and FAIL the 1.5s
      // frozen check below. Never let these two values coincide again.
      { status: 429, body: { error: { message: "Too many requests, retry shortly", code: 429 } }, headers: { "Retry-After": "3" } },
      { status: 200, body: null, sticky: true },
    ]);
    await mock.script("mock-b", [{ status: 200, body: null, sticky: true }]);

    await chat(gp.url, "solo-a"); // strike 1: minute kind, deadline = Retry-After 3s
    await waitForLog("action=block kind=minute deployment=mock-a-id strikes=1"); // F4/F6 gate
    const frozen = (await mock.hits())["mock-a"] ?? 0;

    await Bun.sleep(1_500); // past base_s (1s) but inside Retry-After (3s)
    const r1 = await chat(gp.url, "duo"); // must still route to mock-b only
    expect(r1.status).toBe(200);
    expect((await mock.hits())["mock-a"] ?? 0).toBe(frozen); // proves 3-tier Retry-After honored

    await Bun.sleep(2_000); // Retry-After elapsed (~3.5s total)
    const r2 = await chat(gp.url, "solo-a"); // mock-a serves again (phase 2 success)
    expect(r2.status).toBe(200);
    await thawAll();
  }, 30_000);

  test("T3: server errors escalate strikes then recover", async () => {
    await mock.reset();
    await mock.script("mock-a", [
      { status: 500, body: { error: { message: "internal server error", code: 500 } } },
      { status: 500, body: { error: { message: "internal server error", code: 500 } } },
      { status: 200, body: null, sticky: true },
    ]);
    await mock.script("mock-b", [{ status: 200, body: null, sticky: true }]);

    await chat(gp.url, "solo-a"); // strike 1 (0.5s block, fast ladder)
    await Bun.sleep(700);
    await chat(gp.url, "solo-a"); // strike 2 (1s block)
    await Bun.sleep(1_200);
    const r = await chat(gp.url, "solo-a"); // success phase
    expect(r.status).toBe(200);
    await waitForLog("action=block kind=server deployment=mock-a-id strikes=1");
    await waitForLog("action=block kind=server deployment=mock-a-id strikes=2");
    await thawAll();
  }, 30_000);
```

- [ ] **Step 2: Run, fix if red, verify green**

Run: `bun test tests/tier5/rotation/rotation-guard.e2e.test.ts 2>&1 | tail -8`
Expected end state: all tests pass. If T2/T3 fail: primary suspects are Retry-After header
extraction (`exception.headers` shape in litellm 1.89.2) and timing margins — inspect
`readLog(gp)` for actual `until=` values before touching ladder math.

- [ ] **Step 3: Commit**

```bash
git add tests/tier5/rotation/rotation-guard.e2e.test.ts
git commit -m "test(rotation-guard): T2 burst window + T3 server escalation green"
```

---

### Task 7: Thaw, fail-open, streaming (spec T4, T5, T8)

**Files:**
- Test: add to the shared guarded-proxy `describe` in `tests/tier5/rotation/rotation-guard.e2e.test.ts`

**Interfaces:**
- Consumes: `gp`, `thawAll`, `mock`, `chat`, `readLog`.

- [ ] **Step 1: Write the failing tests**

```typescript
  test("T4: success thaws - escalation counter resets to strikes=1", async () => {
    await mock.reset();
    await mock.script("mock-a", [
      { status: 429, body: { error: { message: "Too many requests, retry shortly", code: 429 } }, headers: { "Retry-After": "1" } },
      { status: 200, body: null },
      { status: 429, body: { error: { message: "Too many requests, retry shortly", code: 429 } }, headers: { "Retry-After": "1" }, sticky: true },
    ]);
    await chat(gp.url, "solo-a");            // strike 1
    await waitForLog("action=block kind=minute deployment=mock-a-id strikes=1"); // F4 gate
    await Bun.sleep(1_300);
    const ok = await chat(gp.url, "solo-a"); // success => thaw
    expect(ok.status).toBe(200);
    await waitForLog("action=thaw deployment=mock-a-id"); // F4 gate
    await chat(gp.url, "solo-a");            // new failure after thaw
    // second block line has IDENTICAL text to the first — poll on COUNT, not substring
    let blocks: string[] = [];
    const deadline = Date.now() + 4_000;
    while (Date.now() < deadline) {
      blocks = (await readLog(gp)).match(/action=block kind=minute deployment=mock-a-id strikes=(\d)/g) ?? [];
      if (blocks.length >= 2) break;
      await Bun.sleep(200);
    }
    expect(blocks.length).toBeGreaterThanOrEqual(2);
    expect(blocks[blocks.length - 1]).toContain("strikes=1"); // NOT strikes=2: counter reset by success
    await thawAll();
  }, 30_000);

  test("T5: all deployments blocked => fail-open, traffic still flows", async () => {
    await mock.reset();
    const daily = { status: 429, body: { error: { message: "Rate limit exceeded: free-models-per-day", code: 429 } }, sticky: true } as const;
    await mock.script("mock-a", [daily]);
    await mock.script("mock-b", [daily]);
    await chat(gp.url, "solo-a"); // block mock-a (daily)
    await chat(gp.url, "solo-b"); // block mock-b (daily)
    await waitForLog("action=block kind=daily deployment=mock-a-id"); // F4 gates: both
    await waitForLog("action=block kind=daily deployment=mock-b-id"); // states committed
    const before = ((await mock.hits())["mock-a"] ?? 0) + ((await mock.hits())["mock-b"] ?? 0);
    const r = await chat(gp.url, "duo"); // both blocked => fail-open => upstream reached
    expect(r.status).toBeGreaterThanOrEqual(400); // provider 429 bubbles, NOT an empty-pool error
    const after = ((await mock.hits())["mock-a"] ?? 0) + ((await mock.hits())["mock-b"] ?? 0);
    expect(after).toBeGreaterThan(before); // upstream WAS reached
    await waitForLog("action=fail-open model=duo");
    await thawAll();
  }, 30_000);

  test("T8: streaming failure classified same as non-streaming", async () => {
    await mock.reset();
    await mock.script("mock-a", [
      { status: 429, body: { error: { message: "Rate limit exceeded: free-models-per-day", code: 429 } }, sticky: true },
    ]);
    await mock.script("mock-b", [{ status: 200, body: null, sticky: true }]);
    const r = await chat(gp.url, "solo-a", { stream: true });
    expect(r.status).toBeGreaterThanOrEqual(400);
    // poll log briefly: streaming failure handler fires via async task
    let seen = false;
    for (let i = 0; i < 10 && !seen; i++) {
      await Bun.sleep(300);
      seen = (await readLog(gp)).includes("action=block kind=daily deployment=mock-a-id");
    }
    expect(seen).toBe(true);
    await thawAll();
  }, 30_000);
```

- [ ] **Step 2: Run, fix if red, verify green**

Run: `bun test tests/tier5/rotation/rotation-guard.e2e.test.ts 2>&1 | tail -8`
Expected end state: full suite green. T8 suspect on failure: pre-stream 429 may surface
through the non-streaming failure path anyway (fine — assert stands); if the log line never
appears, check whether the proxy converted the error before router failure callbacks fired
(`readLog` for `deployment_callback_on_failure`).

- [ ] **Step 3: Full local verification**

Run: `bun test tests/tier5/rotation/ tests/scripts/ tests/tier5/hooks/ 2>&1 | tail -4`
Expected: everything green.

- [ ] **Step 4: Commit**

```bash
git add tests/tier5/rotation/rotation-guard.e2e.test.ts
git commit -m "test(rotation-guard): T4 thaw + T5 fail-open + T8 streaming green - behavior contract complete"
```

---

### Task 8: Wire guard into production config

**Files:**
- Modify: `infra/litellm/litellm-config.yaml` (litellm_settings block)

**Interfaces:**
- Consumes: `rotation_guard.py` + `rotation-policy.yaml` living in `infra/litellm/` (same dir as config — config-relative module resolution).

- [ ] **Step 1: Apply the edit**

In `litellm_settings:` add one line:

```yaml
litellm_settings:
  callbacks: rotation_guard.guard_instance   # rotation-guard adapter (spec 2026-07-06)
  drop_params: true
  request_timeout: 120
  num_retries: 3
```

- [ ] **Step 2: Verify — dummy-key boot serves models AND guard loads**

```bash
PYTHONPATH= OPENROUTER_KEY_1=dummy OPENROUTER_KEY_2=dummy OPENROUTER_KEY_3=dummy \
OPENROUTER_KEY_4=dummy OPENROUTER_KEY_5=dummy OPENROUTER_KEY_6=dummy \
GROQ_KEY_1=dummy GROQ_KEY_2=dummy CEREBRAS_KEY_1=dummy SAMBANOVA_KEY_1=dummy \
SAMBANOVA_KEY_2=dummy MISTRAL_KEY_1=dummy NIM_KEY_1=dummy \
.venv/bin/litellm --config infra/litellm/litellm-config.yaml --port 4123 > /tmp/rg-task8.log 2>&1 &
sleep 20
curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:4123/v1/models -H "Authorization: Bearer sk-noauth"
grep -c "rotation-guard policy load FAILED" /tmp/rg-task8.log || echo "policy loaded clean"
PID=$(ss -ltnp 2>/dev/null | grep ':4123' | grep -o 'pid=[0-9]*' | cut -d= -f2 | head -1); kill -9 "$PID"
```

Expected: `200` + `policy loaded clean` (grep count 0), port released.

- [ ] **Step 3: Commit**

```bash
git add infra/litellm/litellm-config.yaml
git commit -m "feat(litellm): wire rotation_guard callbacks into production config"
```

---

### Task 9: E2E gate — FCC wave + fault injection (OPERATOR-GATED: needs live keys)

**Files:**
- None created; evidence only. Requires operator-supplied keys (inline env — keys NEVER on disk).

- [ ] **Step 1: Boot real gateway + FCC** (pattern from `ROTATION-HARDENING-EXECUTION-FRONTIER.md`: inline-env litellm boot on :4000, FCC on :8082 with `MODEL=litellm/free-coder`, readiness polls, verify port-owner PIDs)

- [ ] **Step 2: 16-parallel FCC wave** (existing wave script pattern: 16 concurrent `/v1/messages` calls, python file-parse scoring)
Expected: 16/16 OK; `grep "rotation-guard" <gateway log>` shows no `action=block` on healthy pool (guard transparent — spec B8 → ✅).

- [ ] **Step 3: Fault injection** — append temporary deployment to a COPY of the config (never edit production mid-test): `{ model_name: free-chat, litellm_params: { model: openai/gpt-oss-120b:free → openrouter/openai/gpt-oss-120b:free, api_key: sk-dead } }`, boot the copy, run 8-call wave on free-chat.
Expected: wave green (fallbacks + guard); gateway log shows native auth cooldown AND `rotation-guard action=block` for the dead deployment after native cooldown expiry if traffic re-strikes it. Delete config copy after.

- [ ] **Step 4: Teardown by PID; ledger + traces evidence** — append E2E cluster to `2026-07-06-ROTATION-GUARD-VALIDATION-LEDGER.md`: B4 → ✅ (kwargs body access proven by T1), B8 → ✅ (wave transparent).

- [ ] **Step 5: Commit**

```bash
git add 2026-07-06-ROTATION-GUARD-VALIDATION-LEDGER.md
git commit -m "docs(rotation-guard): e2e gate evidence - FCC wave green with guard active, fault injection contained"
```

---

### Task 10: Close-out

- [ ] **Step 1:** Update memory `inference_rotation_not_wired.md` (+ MEMORY.md line): rotation-guard live, per-kind escalation + daily markers + thaw active, T1-T8 contract location.
- [ ] **Step 2:** `superpowers:verification-before-completion` — full fresh run: `bun test tests/tier5/rotation/ tests/scripts/ tests/tier5/hooks/ 2>&1 | tail -4` + `git log --oneline -8` + `git status --short`, paste output.
- [ ] **Step 3:** Report to operator: DoD checklist ticked, deferred levers (complexity router, tag lanes, `.env`), $10 unlock reminder (their gate: "after further testing succeeds" — this IS the further testing).

## Self-Review (done at plan time)

- Spec coverage: T1-T8 → Tasks 5-7 + Task 4 (T7); native config → Task 3; wiring → Task 8; e2e → Task 9; DoD → Task 10. Mock/harness (spec §5) → Tasks 1-2. No gaps.
- Placeholders: none — all code complete, commands exact.
- Type consistency: `Phase`/`MockUpstream` (Task 1) match harness + suite usage; `startProxy` opts consistent; `mock-a-id`/`mock-b-id` ids consistent across config generator and log asserts.
- Known honest deviation: Task 4 ships the full guard class (splitting a single Python file across TDD tasks would force restructuring); the red discipline is preserved via Task 4's boot-failure red + Tasks 5-7 behavior gates with debugging protocol on first-run failures.
