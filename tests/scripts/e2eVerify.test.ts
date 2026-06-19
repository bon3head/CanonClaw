// SP2 §8 e2e criterion logic: counting DISTINCT provider:model pool identities in
// A0/KAME log text to verify a fleet run actually spread across >=2 pools. The live
// run (real A0, real keys) is human-gated; THIS is the format-agnostic, fail-closed
// counter it feeds into. A regex mismatch under-counts → meetsSpread is conservatively
// false (never a false "verified"), matching the fail-closed spine.
import { test, expect } from "bun:test";
import { countDistinctPools, meetsSpread } from "../../scripts/lib/e2eVerify";

test("countDistinctPools dedupes and counts distinct provider:model identities", () => {
  const log = [
    "🐢 Chat|openrouter:openai/gpt-oss-120b:free ✅ key 3/15",
    "🐢 Chat|openrouter:openai/gpt-oss-120b:free ✅ key 4/15", // same pool, different key
    "🐢 Chat|mistral:codestral-latest ✅ key 1/3", // different pool
  ].join("\n");
  const r = countDistinctPools(log);
  expect(r.count).toBe(2);
  expect(r.identities.sort()).toEqual([
    "mistral:codestral-latest",
    "openrouter:openai/gpt-oss-120b:free",
  ]);
});

test("meetsSpread requires >=2 distinct pools (the §8 e2e spread criterion)", () => {
  const onePool = "Chat|groq:llama-3.3-70b-versatile ✅\nChat|groq:llama-3.3-70b-versatile ✅";
  expect(meetsSpread(onePool)).toBe(false);
  const twoPool = "Chat|groq:llama-3.3-70b-versatile ✅\nChat|mistral:codestral-latest ✅";
  expect(meetsSpread(twoPool)).toBe(true);
});

test("meetsSpread is fail-closed: no recognizable identities → false (never a false pass)", () => {
  expect(meetsSpread("")).toBe(false);
  expect(meetsSpread("some unrelated log with no pool identities")).toBe(false);
  // a caller may supply the real KAME identity regex once confirmed (§10 doc-bot);
  // an empty/garbage match set must never report the spread goal as met.
  expect(countDistinctPools("garbage").count).toBe(0);
});
