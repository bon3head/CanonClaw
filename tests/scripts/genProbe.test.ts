// Phase 1 — genProbe: a quota-safe generation smoke that proves a key/model REALLY
// generates (not just authenticates). This first task is pure (no network): the
// minimal request-body builder + the HTTP-status → generation-kind classifier.
import { test, expect } from "bun:test";
import {
  buildGenBody,
  buildCapacityBody,
  classifyGen,
  isFresh,
  probeGen,
  probeCapacity,
  type GenProbe,
} from "../../scripts/lib/genProbe";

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
  expect(classifyGen(413)).toBe("toolarge");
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

// SP2 hardening — probeGen must be tool-failure-closed and bounded (rubric item-6 parity).
test("probeGen is fail-closed: a thrown fetch returns not-live(timeout), never propagates", async () => {
  const r = await probeGen(
    { id: "groq", chatUrl: "https://api.groq.com/openai/v1/chat/completions" },
    "llama-3.3-70b-versatile",
    "k",
    (async () => {
      throw new Error("ECONNRESET");
    }) as any,
  );
  expect(r.kind).toBe("timeout");
  expect(r.ok).toBe(false);
  expect(r.status).toBe(0);
});

test("probeGen passes an AbortSignal to fetch so a stall can be bounded", async () => {
  let sawSignal: unknown;
  const fakeFetch = async (_u: string, init: any) => {
    sawSignal = init.signal;
    return { status: 200 } as any;
  };
  await probeGen(
    { id: "openrouter", chatUrl: "https://openrouter.ai/api/v1/chat/completions" },
    "openrouter/free",
    "k",
    fakeFetch as any,
  );
  expect(sawSignal).toBeInstanceOf(AbortSignal);
});

// Phase 5 — A0-scale capacity probe. The 1-token genProbe overstates capacity:
// groq (413 "Request too large") and sambanova (timeout) pass a tiny "ping" but
// fail real A0 turns. buildCapacityBody sends a large *input* (max_tokens still 1,
// so no output-quota burn) to reproduce the per-request token cap; probeCapacity
// classifies 413 → "toolarge" and an aborted/thrown fetch → "timeout" as NOT-live.

test("buildCapacityBody pads a large input but still asks for one output token", () => {
  const b = buildCapacityBody("groq/llama-3.3-70b-versatile", 5000);
  expect(b.model).toBe("groq/llama-3.3-70b-versatile");
  expect(b.max_tokens).toBe(1);
  expect(b.messages[0].role).toBe("user");
  // ~3-4 chars/token: a 5000-token request is at least ~15k chars of input.
  expect(b.messages[0].content.length).toBeGreaterThanOrEqual(5000 * 3);
});

test("buildCapacityBody defaults to an A0-scale (~15k-token) input", () => {
  const b = buildCapacityBody("openai/gpt-oss-120b:free");
  expect(b.max_tokens).toBe(1);
  expect(b.messages[0].content.length).toBeGreaterThanOrEqual(15000 * 3);
});

test("probeCapacity POSTs a large body with bearer auth and classifies 200 as generated", async () => {
  let url = "";
  let auth = "";
  let method = "";
  let sentContentLen = 0;
  const fakeFetch = async (u: string, init: any) => {
    url = u;
    auth = init.headers.Authorization;
    method = init.method;
    sentContentLen = JSON.parse(init.body).messages[0].content.length;
    return { status: 200 } as any;
  };
  const r = await probeCapacity(
    { id: "openrouter", chatUrl: "https://openrouter.ai/api/v1/chat/completions" },
    "openai/gpt-oss-120b:free",
    "sk-or-v1-FAKE",
    { approxTokens: 5000 },
    fakeFetch as any,
  );
  expect(r.kind).toBe("generated");
  expect(r.ok).toBe(true);
  expect(method).toBe("POST");
  expect(url).toContain("/chat/completions");
  expect(auth).toBe("Bearer sk-or-v1-FAKE");
  expect(sentContentLen).toBeGreaterThanOrEqual(5000 * 3);
});

test("probeCapacity classifies a 413 'request too large' as toolarge (not live)", async () => {
  const r = await probeCapacity(
    { id: "groq", chatUrl: "https://api.groq.com/openai/v1/chat/completions" },
    "llama-3.3-70b-versatile",
    "k",
    { approxTokens: 5000 },
    (async () => ({ status: 413 })) as any,
  );
  expect(r.kind).toBe("toolarge");
  expect(r.ok).toBe(false);
  expect(r.status).toBe(413);
});

test("probeCapacity classifies an aborted/thrown fetch (stall) as timeout (not live)", async () => {
  const r = await probeCapacity(
    { id: "sambanova", chatUrl: "https://api.sambanova.ai/v1/chat/completions" },
    "DeepSeek-V3.1",
    "k",
    { approxTokens: 5000, timeoutMs: 10 },
    (async () => {
      throw new Error("The operation was aborted");
    }) as any,
  );
  expect(r.kind).toBe("timeout");
  expect(r.ok).toBe(false);
  expect(r.status).toBe(0);
});
