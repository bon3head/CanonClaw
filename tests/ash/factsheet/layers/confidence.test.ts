import { test, expect } from "bun:test";
import { confidenceLayer } from "@ash/factsheet/layers/confidence";
import type { Diff, Fact, VerifyCtx } from "@ash/factsheet/types";
const fact: Fact = { id: "f", label: "do x", lifecycle: "spec", tags: [] };
const diff: Diff = { implHash: "i", testHash: "t", changedFiles: [] };
const ctxS = (samples: string[]): VerifyCtx => ({ sampler: { sample: async () => samples } }) as unknown as VerifyCtx;

test("unanimous samples => pass (high confidence)", async () => {
  const r = await confidenceLayer.verify(fact, diff, ctxS(["a","a","a"]));
  expect(r.verdict).toBe("pass");
  expect(r.score).toBeCloseTo(1, 5);
  expect(r.reason).toMatch(/confidence|agree/i);
});
test("high disagreement => needs-human-review (abstain, never silent pass)", async () => {
  const r = await confidenceLayer.verify(fact, diff, ctxS(["a","b","c"]));
  expect(r.verdict).toBe("needs-human-review");
  expect(r.reason).toMatch(/disagree/i);
});
test("no sampler => needs-human-review (no confidence signal)", async () => {
  const r = await confidenceLayer.verify(fact, diff, {} as VerifyCtx);
  expect(r.verdict).toBe("needs-human-review");
  expect(r.reason).toMatch(/no confidence signal|signal/i);
});
test("boundary: 2-of-3 agree (disagreement=0.333 <= TAU_F 0.34) => pass", async () => {
  const r = await confidenceLayer.verify(fact, diff, ctxS(["a","a","b"]));
  expect(r.verdict).toBe("pass");
});
test("task passed to sampler includes both label and command", async () => {
  let captured = "";
  const ctx = { sampler: { sample: async (t: string) => { captured = t; return ["a","a","a"]; } } } as unknown as VerifyCtx;
  const f: Fact = { id: "f", label: "do x", command: "bun test foo", lifecycle: "spec" as const, tags: [] };
  await confidenceLayer.verify(f, diff, ctx);
  expect(captured).toContain("do x");
  expect(captured).toContain("bun test foo");
});
test("sampler that throws => needs-human-review (tool-failure-closed)", async () => {
  const ctx = { sampler: { sample: async () => { throw new Error("boom"); } } } as unknown as VerifyCtx;
  const r = await confidenceLayer.verify(fact, diff, ctx);
  expect(r.verdict).toBe("needs-human-review");
});
test("semantic agreement: paraphrased-but-equivalent samples count as agreement, not abstention", async () => {
  const samples = [
    "the parser handles null input safely",
    "the parser handles a null input safely",
    "it raises a runtime error",
  ];
  const r = await confidenceLayer.verify(fact, diff, ctxS(samples));
  // exact-string frequency sees 3 distinct strings (modal 1 => abstain); semantic modal
  // frequency groups the two paraphrases (modal 2 => disagreement 0.333 <= TAU_F 0.34 => pass)
  expect(r.verdict).toBe("pass");
});
