// tests/ash/factsheet/adapters/openAiSampler.test.ts
import { test, expect } from "bun:test";
import { makeOpenAiSampler } from "@ash/factsheet/adapters/openAiSampler";

// ---------------------------------------------------------------------------
// Helpers to build fake fetchFn responses
// ---------------------------------------------------------------------------

function okResponse(content: string): Response {
  return new Response(
    JSON.stringify({ choices: [{ message: { content } }] }),
    { status: 200 },
  );
}

function errorResponse(status: number): Response {
  return new Response(JSON.stringify({ error: "bad" }), { status });
}

/** A fetchFn that returns a pre-set sequence of responses (one per call). */
function sequentialFetch(responses: Response[]): typeof fetch {
  let idx = 0;
  return async (_url: string | URL | Request, _init?: RequestInit): Promise<Response> => {
    const resp = responses[idx++];
    if (!resp) throw new Error("sequentialFetch: exhausted responses");
    return resp;
  };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

test("3 successful 200 responses => returns 3 content strings in order", async () => {
  const fetchFn = sequentialFetch([
    okResponse("alpha"),
    okResponse("beta"),
    okResponse("gamma"),
  ]);
  const sampler = makeOpenAiSampler(fetchFn, "http://localhost:11434", "OPENAI_API_KEY");
  const results = await sampler.sample("test task", 3);
  expect(results).toEqual(["alpha", "beta", "gamma"]);
});

test("one non-200 response in N=3 => that sample is skipped, returns 2 strings", async () => {
  const fetchFn = sequentialFetch([
    okResponse("first"),
    errorResponse(500),
    okResponse("third"),
  ]);
  const sampler = makeOpenAiSampler(fetchFn, "http://localhost:11434", "OPENAI_API_KEY");
  const results = await sampler.sample("test task", 3);
  expect(results).toEqual(["first", "third"]);
});

test("all N=2 responses fail (non-200) => returns empty array", async () => {
  const fetchFn = sequentialFetch([errorResponse(401), errorResponse(429)]);
  const sampler = makeOpenAiSampler(fetchFn, "http://localhost:11434", "OPENAI_API_KEY");
  const results = await sampler.sample("test task", 2);
  expect(results).toEqual([]);
});

test("fetch throws (network error) => that sample is skipped, returns fewer results", async () => {
  let calls = 0;
  const fetchFn: typeof fetch = async (): Promise<Response> => {
    calls++;
    if (calls === 2) throw new Error("network error");
    return okResponse("ok-" + calls);
  };
  const sampler = makeOpenAiSampler(fetchFn, "http://localhost:11434", "OPENAI_API_KEY");
  const results = await sampler.sample("test task", 3);
  expect(results).toHaveLength(2);
  expect(results).toContain("ok-1");
  expect(results).toContain("ok-3");
});

test("malformed JSON response body => that sample is skipped", async () => {
  const badFetch: typeof fetch = async (): Promise<Response> => {
    return new Response("not-json", { status: 200 });
  };
  const sampler = makeOpenAiSampler(badFetch, "http://localhost:11434", "OPENAI_API_KEY");
  const results = await sampler.sample("test task", 1);
  expect(results).toEqual([]);
});

test("200 response with missing choices field => that sample is skipped", async () => {
  const weirdFetch: typeof fetch = async (): Promise<Response> => {
    return new Response(JSON.stringify({ result: "no choices here" }), { status: 200 });
  };
  const sampler = makeOpenAiSampler(weirdFetch, "http://localhost:11434", "OPENAI_API_KEY");
  const results = await sampler.sample("test task", 1);
  expect(results).toEqual([]);
});

test("POSTs to baseUrl + /chat/completions", async () => {
  let capturedUrl = "";
  const fetchFn: typeof fetch = async (url, _init): Promise<Response> => {
    capturedUrl = typeof url === "string" ? url : String(url);
    return okResponse("content");
  };
  const sampler = makeOpenAiSampler(fetchFn, "http://myhost:8080", "OPENAI_API_KEY");
  await sampler.sample("ping", 1);
  expect(capturedUrl).toBe("http://myhost:8080/chat/completions");
});

test("reads API key from process.env using the apiKeyEnv parameter name", async () => {
  const origVal = process.env["MY_CUSTOM_KEY"];
  process.env["MY_CUSTOM_KEY"] = "test-key-xyz";
  let capturedAuthHeader = "";
  const fetchFn: typeof fetch = async (_url, init): Promise<Response> => {
    const headers = init?.headers as Record<string, string> | undefined;
    capturedAuthHeader = headers?.["Authorization"] ?? "";
    return okResponse("content");
  };
  const sampler = makeOpenAiSampler(fetchFn, "http://localhost", "MY_CUSTOM_KEY");
  await sampler.sample("task", 1);
  expect(capturedAuthHeader).toBe("Bearer test-key-xyz");
  // Restore
  if (origVal === undefined) delete process.env["MY_CUSTOM_KEY"];
  else process.env["MY_CUSTOM_KEY"] = origVal;
});

test("n=0 => returns empty array without calling fetchFn", async () => {
  let called = false;
  const fetchFn: typeof fetch = async (): Promise<Response> => {
    called = true;
    return okResponse("x");
  };
  const sampler = makeOpenAiSampler(fetchFn, "http://localhost", "OPENAI_API_KEY");
  const results = await sampler.sample("task", 0);
  expect(results).toEqual([]);
  expect(called).toBe(false);
});
