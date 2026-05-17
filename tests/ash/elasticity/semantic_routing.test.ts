import { test, expect } from "bun:test";
import { routeExperts } from "@ash/elasticity/semantic-router";
import { DEFAULT_ELASTICITY_CONFIG } from "@ash/elasticity/types";
import { moe80B } from "../../_helpers/fixtures";

test("unified semantic routing activates more experts for higher token reasoning complexity", () => {
  const model = moe80B();
  const cfg = DEFAULT_ELASTICITY_CONFIG;
  const simple = routeExperts(model, 0.1, "logic", cfg);
  const hard = routeExperts(model, 0.85, "expert", cfg);
  expect(hard.desiredExperts).toBeGreaterThan(simple.desiredExperts);
  expect(hard.activeExperts).toBeGreaterThanOrEqual(simple.activeExperts);
});

test("routing is a deterministic function of token complexity", () => {
  const model = moe80B();
  const a = routeExperts(model, 0.5, "logic", DEFAULT_ELASTICITY_CONFIG);
  const b = routeExperts(model, 0.5, "logic", DEFAULT_ELASTICITY_CONFIG);
  expect(a.desiredExperts).toBe(b.desiredExperts);
  expect(a.activeExperts).toBe(b.activeExperts);
});
