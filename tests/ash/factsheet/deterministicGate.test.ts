// tests/ash/factsheet/deterministicGate.test.ts
import { test, expect } from "bun:test";
import { runDeterministicGate, DETERMINISTIC_LAYERS } from "@ash/factsheet/deterministicGate";
import type { Diff, Fact, VerifyCtx } from "@ash/factsheet/types";

const okCtx: VerifyCtx = {
  now: () => 1,
  fs: { exists: () => true },
  cmd: { run: () => ({ code: 0, stdout: "", stderr: "" }) },
  typeChecker: { check: () => [] },
};

const fact: Fact = {
  id: "f",
  label: "x",
  lifecycle: "spec",
  tags: [],
  specRef: "openspec/specs/factsheet/spec.md#c1",
  command: "bun test x",
};
const goodDiff: Diff = {
  implHash: "i",
  testHash: "t",
  changedFiles: [{ path: "src/a.ts", lang: "ts" }],
  testCommittedAt: 1,
  implCommittedAt: 1,
};

test("the four deterministic layers run in order A,B,C,D", () => {
  expect(DETERMINISTIC_LAYERS.map((l) => l.layer)).toEqual(["A", "B", "C", "D"]);
});

test("a fully-grounded fact passes the deterministic gate", async () => {
  const rec = await runDeterministicGate(fact, goodDiff, okCtx);
  expect(rec.overall).toBe("pass");
});

test("a hallucinated symbol fails the gate end-to-end (DOD-1 regression)", async () => {
  const halluCtx: VerifyCtx = {
    ...okCtx,
    typeChecker: {
      check: () => [
        { file: "src/a.ts", line: 9, code: "TS2304", message: "Cannot find name 'wibble'.", missingSymbol: true },
      ],
    },
  };
  const rec = await runDeterministicGate(fact, goodDiff, halluCtx);
  expect(rec.overall).toBe("fail");
  expect(rec.results.find((r) => r.layer === "D")?.reason).toMatch(/wibble/);
});
