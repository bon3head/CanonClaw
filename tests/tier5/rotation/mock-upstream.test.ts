import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { type MockUpstream, startMockUpstream } from "./mock-upstream";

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
      {
        status: 429,
        body: { error: { message: "Rate limit exceeded: free-models-per-day", code: 429 } },
      },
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
      {
        status: 429,
        body: { error: { message: "Too many requests, retry shortly", code: 429 } },
        headers: { "Retry-After": "1" },
        sticky: true,
      },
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
