import { test, expect } from "bun:test";
import { validateStage } from "../../../src/ash-core/factsheet/validateStage";
import type { CandidatePatch } from "../../../src/ash-core/factsheet/validateStage";

const P = (id: string, normalized: string): CandidatePatch => ({ id, normalized });

test("prefers the patch with zero regression failures and passing reproduction", async () => {
  const a = P("a", "DIFF_A"), b = P("b", "DIFF_B");
  const reg = new Map([["a", 0], ["b", 2]]);
  const r = await validateStage([a, b], {
    runRegression: async (p) => reg.get(p.id)!,
    runReproduction: async () => true,
  });
  expect(r.winner?.id).toBe("a");
  expect(r.eligibleCount).toBe(1);
});

test("majority vote among eligible: two identical normalized patches beat a unique one", async () => {
  const a = P("a", "SAME"), b = P("b", "SAME"), c = P("c", "UNIQUE");
  const r = await validateStage([a, b, c], { runRegression: async () => 0, runReproduction: async () => true });
  expect(r.winner?.normalized).toBe("SAME");
  expect(r.voteBreakdown["SAME"]).toBe(2);
  expect(r.eligibleCount).toBe(3);
});

test("falls back to min-regression when NO candidate passes reproduction", async () => {
  const a = P("a", "A"), b = P("b", "B");
  const reg = new Map([["a", 1], ["b", 3]]);
  const r = await validateStage([a, b], { runRegression: async (p) => reg.get(p.id)!, runReproduction: async () => false });
  expect(r.winner?.id).toBe("a"); // min regression (1 < 3); reproduction requirement dropped
});

test("empty candidate set -> null winner, no throw", async () => {
  const r = await validateStage([], { runRegression: async () => 0, runReproduction: async () => true });
  expect(r.winner).toBeNull();
  expect(r.eligibleCount).toBe(0);
});

test("collapses ONLY exact-equal patches; a near-variant stays a separate bloc (R1-1/R2-X fix)", async () => {
  const a = P("a", "guard null in handler");
  const b = P("b", "guard null in handler"); // identical to a -> one bloc of 2
  const c = P("c", "guard NULL in handler!!"); // near but NOT identical -> must NOT merge
  const r = await validateStage([a, b, c], { runRegression: async () => 0, runReproduction: async () => true });
  expect(r.winner?.normalized).toBe("guard null in handler");
  expect(r.voteBreakdown["guard null in handler"]).toBe(2);
  expect(r.voteBreakdown["guard NULL in handler!!"]).toBe(1); // c did NOT fuzzily merge into the bloc
});

test("D1 diversity: winnerProviderCount counts distinct providers in the winning (exact-equal) bloc", async () => {
  const p1: CandidatePatch = { id: "p1", normalized: "guard null pointer", provider: "deepseek" };
  const p2: CandidatePatch = { id: "p2", normalized: "guard null pointer", provider: "qwen" }; // identical normalized
  const r = await validateStage([p1, p2], { runRegression: async () => 0, runReproduction: async () => true });
  expect(r.winnerProviderCount).toBe(2);
});

test("D1 guard: on a vote tie, the bloc with MORE distinct providers wins (consensus-collapse defense)", async () => {
  const b1: CandidatePatch = { id: "b1", normalized: "PATCH_B", provider: "groq" };
  const b2: CandidatePatch = { id: "b2", normalized: "PATCH_B", provider: "groq" }; // bloc B: 2 votes, 1 provider
  const a1: CandidatePatch = { id: "a1", normalized: "PATCH_A", provider: "deepseek" };
  const a2: CandidatePatch = { id: "a2", normalized: "PATCH_A", provider: "qwen" }; // bloc A: 2 votes, 2 providers
  const r = await validateStage([b1, b2, a1, a2], { runRegression: async () => 0, runReproduction: async () => true });
  // both blocs tie at 2 votes; B is earlier — but A has more provider diversity, so A wins
  expect(r.winner?.normalized).toBe("PATCH_A");
  expect(r.winnerProviderCount).toBe(2);
});

test("D1 invariant: agreeing WRONG patches that fail reproduction lose to one passing patch", async () => {
  const w1 = P("w1", "SAME WRONG"), w2 = P("w2", "SAME WRONG"), w3 = P("w3", "SAME WRONG");
  const right = P("r", "CORRECT FIX");
  const repro = new Map([["w1", false], ["w2", false], ["w3", false], ["r", true]]);
  const r = await validateStage([w1, w2, w3, right], {
    runRegression: async () => 0,
    runReproduction: async (p) => repro.get(p.id)!,
  });
  // the 3-vote WRONG bloc is filtered out by reproduction; consensus cannot override the gate
  expect(r.winner?.id).toBe("r");
  expect(r.eligibleCount).toBe(1);
});
