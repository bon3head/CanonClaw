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

test("semantic vote-bloc: two near-duplicate eligible patches outvote a unique earlier patch", async () => {
  const p0 = P("p0", "rename the config flag");
  const p1 = P("p1", "guard against null pointer in handler");
  const p2 = P("p2", "guard against a null pointer in the handler");
  const r = await validateStage([p0, p1, p2], { runRegression: async () => 0, runReproduction: async () => true });
  // exact-match grouping would tie all 3 at 1 and pick p0 (earliest); semantic collapse makes {p1,p2} a 2-vote bloc
  expect(r.winner?.id).toBe("p1");
  expect(r.voteBreakdown[r.winner!.normalized]).toBe(2);
});

test("D1 diversity: winnerProviderCount counts distinct providers in the winning bloc", async () => {
  const p1: CandidatePatch = { id: "p1", normalized: "guard against null pointer in handler", provider: "deepseek" };
  const p2: CandidatePatch = { id: "p2", normalized: "guard against a null pointer in the handler", provider: "qwen" };
  const r = await validateStage([p1, p2], { runRegression: async () => 0, runReproduction: async () => true });
  expect(r.winnerProviderCount).toBe(2); // same bloc, two providers => stronger (non-collapsed) evidence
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
