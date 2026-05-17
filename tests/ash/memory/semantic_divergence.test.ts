import { test, expect } from "bun:test";
import { DEFAULT_FLYWHEEL_CONFIG } from "@ash/memory/types";
import { runFlywheel } from "@ash/memory/flywheel";
import { mkMemory } from "../../_helpers/memory";

test("episodic memories below the semantic-divergence threshold are pruned", () => {
  const onTopic = mkMemory({ id: "near", signature: [1, 0, 0, 0] });
  const offTopic = mkMemory({ id: "far", signature: [0, 1, 0, 0] }); // orthogonal to task

  const result = runFlywheel([onTopic, offTopic], [1, 0, 0, 0], DEFAULT_FLYWHEEL_CONFIG);

  expect(result.pruned.map((m) => m.id)).toContain("far");
  expect(result.memories.map((m) => m.id)).not.toContain("far");
  expect(result.memories.map((m) => m.id)).toContain("near");
});
