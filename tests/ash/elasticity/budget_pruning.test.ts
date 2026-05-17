import { test, expect } from "bun:test";
import { ElasticityManager } from "@ash/elasticity/manager";
import { moe80B } from "../../_helpers/fixtures";

test("Flex-MoE budget-aware pruning fits a tight envelope by shedding experts, never OOM-ing", () => {
  const mgr = new ElasticityManager();
  const model = moe80B();
  const plan = mgr.plan(model, 0.9, "expert");
  const pruned = mgr.pruneToEnvelope(model, plan, 5.0);

  expect(pruned.projectedVramGB).toBeLessThanOrEqual(5.0);
  expect(pruned.degraded).toBe(true);
  expect(pruned.activeExperts).toBeLessThanOrEqual(plan.activeExperts);
});

test("pruning degrades expert rank rather than failing when the budget is below one full expert", () => {
  const mgr = new ElasticityManager();
  const model = moe80B();
  const plan = mgr.plan(model, 0.9, "expert");
  const pruned = mgr.pruneToEnvelope(model, plan, 3.0);

  expect(pruned.projectedVramGB).toBeLessThanOrEqual(3.0);
  expect(pruned.rankFraction).toBeLessThan(1.0);
});
