// Phase 1 — genProbe: a quota-safe generation smoke that proves a key/model REALLY
// generates (not just authenticates). This first task is pure (no network): the
// minimal request-body builder + the HTTP-status → generation-kind classifier.
import { test, expect } from "bun:test";
import { buildGenBody, classifyGen, isFresh, type GenProbe } from "../../scripts/lib/genProbe";

test("buildGenBody asks for a single token on the given model", () => {
  const b = buildGenBody("openai/gpt-oss-120b:free");
  expect(b.model).toBe("openai/gpt-oss-120b:free");
  expect(b.max_tokens).toBe(1);
  expect(b.messages[0].role).toBe("user");
  expect(typeof b.messages[0].content).toBe("string");
});

test("classifyGen maps HTTP status to a generation kind", () => {
  expect(classifyGen(200)).toBe("generated");
  expect(classifyGen(401)).toBe("auth");
  expect(classifyGen(403)).toBe("auth");
  expect(classifyGen(429)).toBe("ratelimited");
  expect(classifyGen(503)).toBe("server");
  expect(classifyGen(500)).toBe("server");
  expect(classifyGen(418)).toBe("dead");
});

test("isFresh respects the TTL window using an injected clock", () => {
  const p: GenProbe = { ok: true, kind: "generated", status: 200, at: 1_000 };
  expect(isFresh(p, 1_500, 1_000)).toBe(true); // 500ms old, ttl 1000ms → fresh
  expect(isFresh(p, 2_500, 1_000)).toBe(false); // 1500ms old → stale
  expect(isFresh(undefined, 0, 1_000)).toBe(false); // nothing cached
});
