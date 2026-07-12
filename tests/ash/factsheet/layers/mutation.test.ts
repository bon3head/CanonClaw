// tests/ash/factsheet/layers/mutation.test.ts
import { expect, test } from "bun:test";
import { mutationLayer } from "@ash/factsheet/layers/mutation";
import type { Diff, Fact, MutationResult, VerifyCtx } from "@ash/factsheet/types";

const fact: Fact = {
  id: "f1",
  label: "mutation test fact",
  command: "bun test tests/ash/factsheet/layers/mutation.test.ts",
  lifecycle: "spec",
  tags: [],
};

const diff: Diff = {
  implHash: "abc123",
  testHash: "def456",
  changedFiles: [{ path: "src/ash-core/factsheet/layers/mutation.ts", lang: "ts" }],
};

const ctxM = (killed: number, total = 3): VerifyCtx =>
  ({
    mutation: {
      run: async (): Promise<MutationResult> => ({ mutantsTotal: total, mutantsKilled: killed }),
    },
  }) as unknown as VerifyCtx;

test("kills >=1 mutant => pass", async () => {
  const r = await mutationLayer.verify(fact, diff, ctxM(2));
  expect(r.verdict).toBe("pass");
  expect(r.layer).toBe("G");
  expect(r.score).toBeCloseTo(2 / 3);
});

test("kills all mutants => pass with score 1", async () => {
  const r = await mutationLayer.verify(fact, diff, ctxM(3, 3));
  expect(r.verdict).toBe("pass");
  expect(r.score).toBeCloseTo(1);
});

test("kills 0 mutants => fail (weak test, DOD-3)", async () => {
  const r = await mutationLayer.verify(fact, diff, ctxM(0));
  expect(r.verdict).toBe("fail");
  expect(r.reason).toMatch(/0 mutants|weak|over-fit/i);
  expect(r.evidence).toBeDefined();
});

test("kills 0 of 0 mutants (no mutants generated) => fail with score 0", async () => {
  const r = await mutationLayer.verify(fact, diff, ctxM(0, 0));
  expect(r.verdict).toBe("fail");
  expect(r.score).toBe(0);
});

test("no mutation runner => needs-human-review (tool absent, fail-closed)", async () => {
  const r = await mutationLayer.verify(fact, diff, {} as VerifyCtx);
  expect(r.verdict).toBe("needs-human-review");
  expect(r.reason).toMatch(/no mutation runner|tool absent/i);
});
test("mutation runner that throws => needs-human-review (tool-failure-closed)", async () => {
  const ctx = {
    mutation: {
      run: async () => {
        throw new Error("runner crashed");
      },
    },
  } as unknown as VerifyCtx;
  const r = await mutationLayer.verify(fact, diff, ctx);
  expect(r.verdict).toBe("needs-human-review");
});

// Reviewer 🔵 (2026-07-10): no bounds check — a malformed adapter reporting
// mutantsKilled > mutantsTotal produced a nonsensical score > 1 and passed
// silently. Malformed mutation data must abstain, not pass.
test("mutantsKilled > mutantsTotal (malformed adapter data) => needs-human-review", async () => {
  const r = await mutationLayer.verify(fact, diff, ctxM(5, 3));
  expect(r.verdict).toBe("needs-human-review");
  expect(r.reason).toMatch(/malformed/i);
  expect(r.reason).toContain("mutantsKilled=5");
});

// Reviewer 🟡 (2026-07-12): the malformed-data guard checked only the upper
// bound. Negative counts are equally nonsensical and must also abstain.
test("negative mutant counts (malformed adapter data) => needs-human-review", async () => {
  const r = await mutationLayer.verify(fact, diff, ctxM(-1, 3));
  expect(r.verdict).toBe("needs-human-review");
  expect(r.reason).toMatch(/malformed/i);
});
