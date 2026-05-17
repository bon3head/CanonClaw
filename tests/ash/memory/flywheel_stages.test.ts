import { test, expect } from "bun:test";
import { FLYWHEEL_STAGES, DEFAULT_FLYWHEEL_CONFIG } from "@ash/memory/types";
import { runFlywheel } from "@ash/memory/flywheel";
import { mkMemory } from "../../_helpers/memory";

test("the flywheel defines nine ordered stages", () => {
  expect([...FLYWHEEL_STAGES]).toEqual([
    "cluster",
    "canonicalize",
    "strengthen",
    "decay",
    "prune",
    "promote",
    "refine",
    "id-gaps",
    "recompute-salience",
  ]);
});

test("runFlywheel executes all nine stages in order", () => {
  const result = runFlywheel([mkMemory({ id: "m1" })], [1, 0, 0, 0], DEFAULT_FLYWHEEL_CONFIG);
  expect(result.stagesRun).toEqual([...FLYWHEEL_STAGES]);
});
