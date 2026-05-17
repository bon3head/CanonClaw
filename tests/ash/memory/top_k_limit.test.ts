import { test, expect } from "bun:test";
import { TOP_K_LIMIT, DEFAULT_FLYWHEEL_CONFIG } from "@ash/memory/types";
import { retrieveLessons } from "@ash/memory/retrieval";
import { mkMemory } from "../../_helpers/memory";

test("lesson retrieval is capped at TOP_K_LIMIT=4 against noise-swarm contamination", () => {
  expect(TOP_K_LIMIT).toBe(4);

  const candidates = Array.from({ length: 10 }, (_, i) =>
    mkMemory({ id: `m${i}`, signature: [1, 0, 0, 0] }),
  );
  const lessons = retrieveLessons(candidates, [1, 0, 0, 0], DEFAULT_FLYWHEEL_CONFIG);
  expect(lessons.length).toBe(4);
});
