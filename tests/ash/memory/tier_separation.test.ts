import { test, expect } from "bun:test";
import { DEFAULT_FLYWHEEL_CONFIG } from "@ash/memory/types";
import { runFlywheel } from "@ash/memory/flywheel";
import { mkMemory } from "../../_helpers/memory";

test("only a verified, high-salience episodic memory is promoted into the semantic graph", () => {
  const verified = mkMemory({
    id: "v",
    tier: "episodic",
    evidence: "verified",
    recency: 1,
    engagement: 1,
    usage: 1,
    signature: [1, 0, 0, 0],
  });
  // a working-tier memory must not jump straight into the semantic graph
  const working = mkMemory({
    id: "w",
    tier: "working",
    evidence: "verified",
    recency: 1,
    engagement: 1,
    usage: 1,
    signature: [1, 0, 0, 0],
  });

  const result = runFlywheel([verified, working], [1, 0, 0, 0], DEFAULT_FLYWHEEL_CONFIG);

  expect(result.memories.find((m) => m.id === "v")?.tier).toBe("semantic");
  expect(result.memories.find((m) => m.id === "w")?.tier).not.toBe("semantic");
});
