// tests/ash/factsheet/adapters/tscTypeChecker.test.ts
import { test, expect } from "bun:test";
import { makeTscTypeChecker } from "@ash/factsheet/adapters/tscTypeChecker";
import type { ChangedFile } from "@ash/factsheet/types";

const files: ChangedFile[] = [{ path: "src/a.ts", lang: "ts" }];

// Real tsc stderr/stdout line format: "src/a.ts(7,1): error TS2304: Cannot find name 'frobnicate'."
const fakeRun = (stdout: string) => () => ({ code: stdout ? 2 : 0, stdout, stderr: "" });

test("parses a TS2304 line into a missing-symbol diagnostic", () => {
  const tc = makeTscTypeChecker(fakeRun("src/a.ts(7,1): error TS2304: Cannot find name 'frobnicate'."));
  const diags = tc.check(files);
  expect(diags).toHaveLength(1);
  expect(diags[0]).toMatchObject({ file: "src/a.ts", line: 7, code: "TS2304", missingSymbol: true });
  expect(diags[0].message).toMatch(/frobnicate/);
});

test("a TS2322 type-mismatch is reported but NOT a missing symbol", () => {
  const tc = makeTscTypeChecker(fakeRun("src/a.ts(3,5): error TS2322: Type 'string' is not assignable to type 'number'."));
  const diags = tc.check(files);
  expect(diags[0]).toMatchObject({ code: "TS2322", missingSymbol: false });
});

test("clean tsc output (exit 0) => no diagnostics", () => {
  const tc = makeTscTypeChecker(fakeRun(""));
  expect(tc.check(files)).toEqual([]);
});

test("only TS files are passed to tsc (non-ts changed files are ignored here)", () => {
  let received = "";
  const tc = makeTscTypeChecker((cmd: string) => {
    received = cmd;
    return { code: 0, stdout: "", stderr: "" };
  });
  tc.check([{ path: "src/a.ts", lang: "ts" }, { path: "main.go", lang: "go" }]);
  expect(received).toContain("src/a.ts");
  expect(received).not.toContain("main.go");
});
