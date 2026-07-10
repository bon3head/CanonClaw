import { expect, test } from "bun:test";
import { assertFreeOnly, isFreeModelId } from "../../../src/ash-core/inference/freeOnlyGuard";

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
test("recognizes the OpenRouter free-router ids (free-any) as free", () => {
  // LiteLLM canonical double-prefix form (PROVIDER-MODELS-REFERENCE §B) + direct form.
  expect(isFreeModelId("openrouter/openrouter/free")).toBe(true);
  expect(isFreeModelId("openrouter/free")).toBe(true);
});
test("the paid-capable Auto Router is NOT free (fail-closed)", () => {
  expect(isFreeModelId("openrouter/auto")).toBe(false);
});
test("assertFreeOnly throws naming the first paid id", () => {
  expect(() => assertFreeOnly(["openrouter/x:free", "openai/gpt-4o"])).toThrow("openai/gpt-4o");
});
// SOLO arc L4 (spec 2026-07-08 §4, RES-4): nvidia_nim is free-by-construction
// (integrate.api.nvidia.com dev tier) and hosts the NIM side of dual-provider
// solo groups — the predicate must recognize it like the other free-tier providers.
test("recognizes nvidia_nim provider as free (solo NIM deployments)", () => {
  expect(isFreeModelId("nvidia_nim/nvidia/nemotron-3-super-120b-a12b")).toBe(true);
  expect(isFreeModelId("nvidia_nim/nvidia/nemotron-3-ultra-550b-a55b")).toBe(true);
});
