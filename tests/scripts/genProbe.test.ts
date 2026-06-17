// Phase 1 — genProbe: a quota-safe generation smoke that proves a key/model REALLY
// generates (not just authenticates). This first task is pure (no network): the
// minimal request-body builder + the HTTP-status → generation-kind classifier.
import { test, expect } from "bun:test";
import { buildGenBody, classifyGen } from "../../scripts/lib/genProbe";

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
