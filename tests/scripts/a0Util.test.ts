// End-to-end capstone target: a trivial pure helper implemented FULLY autonomously
// by `bun run a0:dispatch` (the driver dispatches to A0, gates, and reports — no manual steps).
import { test, expect } from "bun:test";
import { clampMaxRepairs } from "../../scripts/lib/a0Util";

test("clampMaxRepairs clamps n into [0,5]", () => {
  expect(clampMaxRepairs(3)).toBe(3);
  expect(clampMaxRepairs(-2)).toBe(0);
  expect(clampMaxRepairs(9)).toBe(5);
});
