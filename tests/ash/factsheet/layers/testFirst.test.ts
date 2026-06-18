// tests/ash/factsheet/layers/testFirst.test.ts
import { test, expect } from "bun:test";
import { testFirstLayer } from "@ash/factsheet/layers/testFirst";
import type { Diff, Fact, VerifyCtx } from "@ash/factsheet/types";

const fact: Fact = { id: "f", label: "x", lifecycle: "spec", tags: [] };
const ctx = {} as VerifyCtx;
const diff = (testAt?: number, implAt?: number): Diff => ({
  implHash: "i",
  testHash: "t",
  changedFiles: [],
  testCommittedAt: testAt,
  implCommittedAt: implAt,
});

test("test committed before impl passes layer B", async () => {
  expect((await testFirstLayer.verify(fact, diff(1, 2), ctx)).verdict).toBe("pass");
});

test("test committed at same ordinal as impl passes (same commit, red-then-green)", async () => {
  expect((await testFirstLayer.verify(fact, diff(5, 5), ctx)).verdict).toBe("pass");
});

test("impl committed before test fails layer B", async () => {
  const r = await testFirstLayer.verify(fact, diff(3, 1), ctx);
  expect(r.verdict).toBe("fail");
  expect(r.reason).toMatch(/impl preceded test/i);
});

test("unknown ordering => needs-human-review (never a silent pass)", async () => {
  expect((await testFirstLayer.verify(fact, diff(undefined, 2), ctx)).verdict).toBe(
    "needs-human-review",
  );
});

test("unknown impl ordinal (implCommittedAt undefined) => needs-human-review", async () => {
  expect((await testFirstLayer.verify(fact, diff(1, undefined), ctx)).verdict).toBe(
    "needs-human-review",
  );
});
