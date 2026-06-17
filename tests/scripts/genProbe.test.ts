// Phase 1 — genProbe: a quota-safe generation smoke that proves a key/model REALLY
// generates (not just authenticates). This first task is pure (no network): the
// minimal request-body builder + the HTTP-status → generation-kind classifier.
import { test, expect } from "bun:test";
import { buildGenBody, classifyGen, isFresh, probeGen, type GenProbe } from "../../scripts/lib/genProbe";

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

test("probeGen POSTs the gen body with bearer auth and returns the classified result", async () => {
  let url = "";
  let auth = "";
  let method = "";
  const fakeFetch = async (u: string, init: any) => {
    url = u;
    auth = init.headers.Authorization;
    method = init.method;
    return { status: 200 } as any;
  };
  const r = await probeGen(
    { id: "openrouter", chatUrl: "https://openrouter.ai/api/v1/chat/completions" },
    "openrouter/free",
    "sk-or-v1-FAKE",
    fakeFetch as any,
  );
  expect(r.kind).toBe("generated");
  expect(r.ok).toBe(true);
  expect(method).toBe("POST");
  expect(url).toContain("/chat/completions");
  expect(auth).toBe("Bearer sk-or-v1-FAKE");
});

test("probeGen classifies a non-200 without throwing (rate-limited)", async () => {
  const r = await probeGen(
    { id: "groq", chatUrl: "https://api.groq.com/openai/v1/chat/completions" },
    "llama-3.3-70b-versatile",
    "k",
    (async () => ({ status: 429 })) as any,
  );
  expect(r.kind).toBe("ratelimited");
  expect(r.ok).toBe(false);
});
