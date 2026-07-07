import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type MockUpstream, startMockUpstream } from "./mock-upstream";
import { chat, type ProxyHandle, readLog, startProxy } from "./proxy-harness";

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
      p = await startProxy({
        mockUrl: mock.url,
        withGuard: true,
        policyPath: "/nonexistent/rotation-policy.yaml",
      });
      const r = await chat(p.url, "duo");
      expect(r.status).toBe(200);
      const log = await readLog(p);
      expect(log).toContain("rotation-guard policy load FAILED");
      expect(log).not.toContain("Traceback (most recent call last)");
    } finally {
      await p?.stop();
    }
  }, 60_000);

  test("guard wired + malformed policy (valid yaml, wrong shape): proxy serves, guard NO-OP, error logged", async () => {
    const dir = mkdtempSync(join(tmpdir(), "rotation-badpolicy-"));
    const badPath = join(dir, "rotation-policy.yaml");
    writeFileSync(badPath, "version: 1\n");
    let p: ProxyHandle | undefined;
    try {
      p = await startProxy({ mockUrl: mock.url, withGuard: true, policyPath: badPath });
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
      {
        status: 429,
        body: { error: { message: "Rate limit exceeded: free-models-per-day", code: 429 } },
        sticky: true,
      },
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
      {
        status: 429,
        body: { error: { message: "strange throttle xyz", code: 429 } },
        sticky: true,
      },
    ]);
    await mock.script("mock-b", [{ status: 200, body: null, sticky: true }]);
    await chat(gp.url, "solo-a");
    await waitForLog("rotation-guard unclassified-429");
    await waitForLog("action=block kind=minute deployment=mock-a-id");
    await thawAll();
  }, 30_000);

  test("fail-open: all deployments blocked -> unfiltered pass-through, request still attempted", async () => {
    await mock.reset();
    const daily = {
      status: 429,
      body: { error: { message: "Rate limit exceeded: free-models-per-day", code: 429 } },
      sticky: true,
    };
    await mock.script("mock-a", [daily]);
    await mock.script("mock-b", [daily]);
    await chat(gp.url, "solo-a");
    await waitForLog("action=block kind=daily deployment=mock-a-id");
    await chat(gp.url, "solo-b");
    await waitForLog("action=block kind=daily deployment=mock-b-id");
    const hitsBefore = ((await mock.hits())["mock-a"] ?? 0) + ((await mock.hits())["mock-b"] ?? 0);
    await chat(gp.url, "duo"); // both blocked -> fail-open must pass originals through
    await waitForLog("rotation-guard action=fail-open model=duo");
    const hitsAfter = ((await mock.hits())["mock-a"] ?? 0) + ((await mock.hits())["mock-b"] ?? 0);
    expect(hitsAfter).toBeGreaterThan(hitsBefore); // upstream attempted, not starved
    await thawAll();
  }, 30_000);
});
