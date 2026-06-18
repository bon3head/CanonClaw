// tests/ash/factsheet/layers/symbolVerify.test.ts
import { test, expect } from "bun:test";
import { symbolVerifyLayer } from "@ash/factsheet/layers/symbolVerify";
import type { ChangedFile, Diff, Fact, TypeDiag, VerifyCtx } from "@ash/factsheet/types";

const fact: Fact = { id: "f", label: "x", lifecycle: "spec", tags: [] };
const files: ChangedFile[] = [{ path: "src/a.ts", lang: "ts" }];
const diff: Diff = { implHash: "i", testHash: "t", changedFiles: files };
const ctxDiags = (diags: TypeDiag[]): VerifyCtx =>
  ({ typeChecker: { check: () => diags } }) as unknown as VerifyCtx;

test("no diagnostics => pass", async () => {
  expect((await symbolVerifyLayer.verify(fact, diff, ctxDiags([]))).verdict).toBe("pass");
});

test("a missing-symbol diagnostic => fail naming the symbol (hallucinated identifier caught)", async () => {
  const r = await symbolVerifyLayer.verify(
    fact,
    diff,
    ctxDiags([
      { file: "src/a.ts", line: 7, code: "TS2304", message: "Cannot find name 'frobnicate'.", missingSymbol: true },
    ]),
  );
  expect(r.verdict).toBe("fail");
  expect(r.reason).toMatch(/frobnicate/);
  expect(r.evidence).toMatch(/frobnicate/);
});

test("a non-missing-symbol diagnostic => needs-human-review with evidence", async () => {
  const r = await symbolVerifyLayer.verify(
    fact,
    diff,
    ctxDiags([{ file: "src/a.ts", line: 3, code: "TS2322", message: "Type mismatch.", missingSymbol: false }]),
  );
  expect(r.verdict).toBe("needs-human-review");
  expect(r.evidence).toBeDefined();
  expect(r.evidence).toMatch(/Type mismatch/);
});
