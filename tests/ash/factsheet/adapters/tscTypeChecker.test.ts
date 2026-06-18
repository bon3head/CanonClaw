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

// --- Fix 1 (I1): fail-closed sentinel for non-zero exit with no parseable diagnostics ---

test("tsc exits non-zero with no parseable diagnostics => single TSC_NONZERO_UNPARSED sentinel", () => {
  // fakeRun returns code:2, stdout with no parseable diag lines, stderr empty
  const tc = makeTscTypeChecker((_cmd: string) => ({
    code: 2,
    stdout: "FATAL ERROR: heap allocation failed",
    stderr: "",
  }));
  const diags = tc.check(files);
  expect(diags).toHaveLength(1);
  expect(diags[0].code).toBe("TSC_NONZERO_UNPARSED");
  expect(diags[0].missingSymbol).toBe(false);
  expect(diags[0].message).toMatch(/tsc exited 2/);
});

test("clean tsc exit 0 with no stdout => no sentinel, no diags", () => {
  // sentinel must NOT fire on code===0
  const tc = makeTscTypeChecker((_cmd: string) => ({ code: 0, stdout: "", stderr: "" }));
  expect(tc.check(files)).toEqual([]);
});

test("non-zero exit with parseable diagnostics => real diags only, NO sentinel", () => {
  // sentinel must NOT fire when diags were successfully parsed
  const tc = makeTscTypeChecker((_cmd: string) => ({
    code: 2,
    stdout: "src/a.ts(7,1): error TS2304: Cannot find name 'frobnicate'.",
    stderr: "",
  }));
  const diags = tc.check(files);
  expect(diags).toHaveLength(1);
  expect(diags[0].code).toBe("TS2304");
});

// --- Fix 2 (M1): greedy path regex handles parenthesised path segments ---

test("parses diagnostic line whose path contains parenthesised segments (greedy regex fix)", () => {
  const tc = makeTscTypeChecker((_cmd: string) => ({
    code: 2,
    stdout: "C:\\Program Files (x86)\\src\\a.ts(7,1): error TS2304: Cannot find name 'frobnicate'.",
    stderr: "",
  }));
  const diags = tc.check(files);
  expect(diags).toHaveLength(1);
  expect(diags[0].code).toBe("TS2304");
  expect(diags[0].missingSymbol).toBe(true);
  expect(diags[0].message).toMatch(/frobnicate/);
});

// --- Fix 3 (M2): stderr path — already implemented, pure coverage ---

test("stderr-only diagnostic line is parsed correctly", () => {
  const tc = makeTscTypeChecker((_cmd: string) => ({
    code: 2,
    stdout: "",
    stderr: "src/a.ts(1,1): error TS2304: Cannot find name 'x'.",
  }));
  const diags = tc.check(files);
  expect(diags).toHaveLength(1);
  expect(diags[0].code).toBe("TS2304");
  expect(diags[0].missingSymbol).toBe(true);
});
