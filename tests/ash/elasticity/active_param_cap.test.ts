import { test, expect } from "bun:test";
import { routeExperts } from "@ash/elasticity/semantic-router";
import { DEFAULT_ELASTICITY_CONFIG } from "@ash/elasticity/types";
import { moe80B } from "../../_helpers/fixtures";

test("an 80B MoE holds active params near the 3B target across every complexity", () => {
  const model = moe80B();
  const cfg = DEFAULT_ELASTICITY_CONFIG;
  expect(model.totalParamsB).toBe(80);

  for (const complexity of [0, 0.25, 0.5, 0.75, 1.0]) {
    const plan = routeExperts(model, complexity, "expert", cfg);
    // never exceeds the active-parameter target...
    expect(plan.activeParamsB).toBeLessThanOrEqual(cfg.activeParamTargetB);
    // ...and never collapses below the always-resident shared params
    expect(plan.activeParamsB).toBeGreaterThanOrEqual(model.sharedParamsB);
    // the whole point: the full 80B is never resident — it fits in 8GB VRAM
    expect(plan.activeParamsB).toBeLessThan(model.totalParamsB * 0.1);
    expect(plan.projectedVramGB).toBeLessThanOrEqual(8.0);
  }
});
