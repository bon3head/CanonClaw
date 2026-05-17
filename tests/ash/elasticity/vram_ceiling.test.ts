import { test, expect } from "bun:test";
import { ElasticityManager } from "@ash/elasticity/manager";
import { moe80B } from "../../_helpers/fixtures";

test("an expert-level reasoning cycle fails when observed VRAM exceeds the 7.5GB ceiling", () => {
  const mgr = new ElasticityManager();
  const plan = mgr.plan(moe80B(), 0.9, "expert");
  const result = mgr.runExpertCycle(plan, 8.2);

  expect(result.ok).toBe(false);
  expect(result.status).toBe("failed");
  expect(result.error).toContain("7.5");
});

test("an expert-level cycle within the 7.5GB ceiling completes", () => {
  const mgr = new ElasticityManager();
  const plan = mgr.plan(moe80B(), 0.9, "expert");
  expect(mgr.runExpertCycle(plan, 7.0).ok).toBe(true);
});
