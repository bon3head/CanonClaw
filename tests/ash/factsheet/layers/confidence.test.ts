import { test, expect } from "bun:test";
import { confidenceLayer } from "@ash/factsheet/layers/confidence";
import type { Diff, Fact, VerifyCtx } from "@ash/factsheet/types";
const fact: Fact = { id: "f", label: "do x", lifecycle: "spec", tags: [] };
const diff: Diff = { implHash: "i", testHash: "t", changedFiles: [] };
const ctxS = (samples: string[]): VerifyCtx => ({ sampler: { sample: async () => samples } }) as unknown as VerifyCtx;

test("unanimous samples => pass (high confidence)", async () => {
  expect((await confidenceLayer.verify(fact, diff, ctxS(["a","a","a"]))).verdict).toBe("pass");
});
test("high disagreement => needs-human-review (abstain, never silent pass)", async () => {
  expect((await confidenceLayer.verify(fact, diff, ctxS(["a","b","c"]))).verdict).toBe("needs-human-review");
});
test("no sampler => needs-human-review (no confidence signal)", async () => {
  expect((await confidenceLayer.verify(fact, diff, {} as VerifyCtx)).verdict).toBe("needs-human-review");
});
