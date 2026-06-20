import { test, expect } from "bun:test";
import { LiteLLMAdapter } from "../../../src/ash-core/inference/liteLLMAdapter";

function fakeFetch(status: number, body: any): typeof fetch {
  return (async (_url: any, _init: any) => ({
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  })) as unknown as typeof fetch;
}

test("returns ok+text from a 200 completion", async () => {
  const f = fakeFetch(200, { choices: [{ message: { content: "hello" } }] });
  const a = new LiteLLMAdapter("http://localhost:4000/v1", "k", f);
  const r = await a.chat({ model: "groq/llama-3.3-70b-versatile", messages: [{ role: "user", content: "hi" }] });
  expect(r.ok).toBe(true);
  expect(r.text).toBe("hello");
  expect(r.status).toBe(200);
});

test("non-2xx maps to ok:false with the status", async () => {
  const f = fakeFetch(429, {});
  const a = new LiteLLMAdapter("http://localhost:4000/v1", "k", f);
  const r = await a.chat({ model: "groq/llama-3.3-70b-versatile", messages: [] });
  expect(r.ok).toBe(false);
  expect(r.status).toBe(429);
});

test("free-only guard rejects a paid model BEFORE any fetch call", async () => {
  let called = false;
  const f = (async () => { called = true; return { ok: true, status: 200, json: async () => ({}) }; }) as unknown as typeof fetch;
  const a = new LiteLLMAdapter("http://localhost:4000/v1", "k", f);
  await expect(a.chat({ model: "openai/gpt-4o", messages: [] })).rejects.toThrow("gpt-4o");
  expect(called).toBe(false);
});
