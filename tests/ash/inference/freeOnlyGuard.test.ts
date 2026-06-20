import { test, expect } from "bun:test";
import { isFreeModelId, assertFreeOnly } from "../../../src/ash-core/inference/freeOnlyGuard";

test("recognizes :free suffix and known free-tier providers as free", () => {
  expect(isFreeModelId("openrouter/qwen/qwen3-coder:free")).toBe(true);
  expect(isFreeModelId("groq/llama-3.3-70b-versatile")).toBe(true);
});
test("flags paid ids as not free", () => {
  expect(isFreeModelId("openai/gpt-4o")).toBe(false);
  expect(isFreeModelId("anthropic/claude-opus-4-8")).toBe(false);
});
test("unknown provider without :free is NOT free (fail-closed)", () => {
  expect(isFreeModelId("mystery/some-model")).toBe(false);
});
test("assertFreeOnly throws naming the first paid id", () => {
  expect(() => assertFreeOnly(["openrouter/x:free", "openai/gpt-4o"])).toThrow("openai/gpt-4o");
});
