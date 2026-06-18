// src/ash-core/factsheet/layers/testFirst.ts
/** Layer B — test-first: the covering test must not be committed after the impl. */
import type { LayerVerifier } from "../types";

export const testFirstLayer: LayerVerifier = {
  layer: "B",
  required: true,
  async verify(_fact, diff) {
    const { testCommittedAt: t, implCommittedAt: i } = diff;
    if (t === undefined || i === undefined) {
      return { layer: "B", verdict: "needs-human-review", reason: "commit ordering unknown" };
    }
    if (t <= i) {
      return { layer: "B", verdict: "pass", reason: "test committed at or before impl" };
    }
    return { layer: "B", verdict: "fail", reason: "impl preceded test (TDD order violated)" };
  },
};
