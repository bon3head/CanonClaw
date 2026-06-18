// tests/ash/factsheet/layers/executionGrounding.test.ts
import { test, expect } from "bun:test";
import { executionGroundingLayer } from "@ash/factsheet/layers/executionGrounding";
import type { Diff, Fact, VerifyCtx } from "@ash/factsheet/types";

const diff: Diff = { implHash: "i", testHash: "t", changedFiles: [] };
const fact = (command?: string): Fact => ({ id: "f", label: "x", lifecycle: "spec", tags: [], command });
const ctxRun = (code: number, stderr = ""): VerifyCtx =>
  ({ cmd: { run: () => ({ code, stdout: "", stderr }) } }) as unknown as VerifyCtx;

test("command exits 0 => pass", async () => {
  expect((await executionGroundingLayer.verify(fact("bun test x"), diff, ctxRun(0))).verdict).toBe("pass");
});

test("command exits non-zero => fail with stderr in reason", async () => {
  const r = await executionGroundingLayer.verify(fact("bun test x"), diff, ctxRun(1, "boom"));
  expect(r.verdict).toBe("fail");
  expect(r.reason).toMatch(/boom/);
  expect(r.evidence).toBe("boom");
});

test("command-less (manual) fact => needs-human-review", async () => {
  expect((await executionGroundingLayer.verify(fact(undefined), diff, ctxRun(0))).verdict).toBe(
    "needs-human-review",
  );
});
