import { test, expect } from "bun:test";
import { memoryScore } from "@ash/memory/scoring";
import { mkMemory } from "../../_helpers/memory";

test("the memory score follows S(Mi) = alpha*Ri + beta*Ei + gamma*Ui", () => {
  const weights = { alpha: 0.5, beta: 0.3, gamma: 0.2 };
  const m = mkMemory({ id: "m", recency: 0.8, engagement: 0.4, usage: 0.1 });
  expect(memoryScore(m, weights)).toBeCloseTo(0.5 * 0.8 + 0.3 * 0.4 + 0.2 * 0.1);
});
