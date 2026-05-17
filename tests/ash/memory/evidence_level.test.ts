import { test, expect } from "bun:test";
import { DEFAULT_FLYWHEEL_CONFIG } from "@ash/memory/types";
import { runFlywheel } from "@ash/memory/flywheel";
import { mkMemory } from "../../_helpers/memory";

test("every memory carries an evidence-verification level", () => {
  expect(["unverified", "corroborated", "verified"]).toContain(mkMemory({ id: "x" }).evidence);
});

test("an unverified high-score memory (a hallucination) is never promoted to semantic truth", () => {
  const hallucination = mkMemory({
    id: "h",
    tier: "episodic",
    evidence: "unverified",
    recency: 1,
    engagement: 1,
    usage: 1,
    signature: [1, 0, 0, 0],
  });
  const result = runFlywheel([hallucination], [1, 0, 0, 0], DEFAULT_FLYWHEEL_CONFIG);
  expect(result.memories.find((m) => m.id === "h")?.tier).not.toBe("semantic");
});
