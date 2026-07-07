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
