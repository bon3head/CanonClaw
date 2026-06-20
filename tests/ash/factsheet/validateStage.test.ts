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
