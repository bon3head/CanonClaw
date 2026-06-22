import { test, expect } from "bun:test";
import { tddPreCheck } from "../../scripts/lib/tddPreCheck";

const base = { lang: "ts" as const, isTestFile: true };

test("blocks when an edit adds more than one new test to a test file", () => {
  const v = tddPreCheck({
    ...base,
    oldContent: "test('a', () => {})",
    newContent: "test('a', () => {})\ntest('b', () => {})\ntest('c', () => {})",
  });
  expect(v.decision).toBe("block");
});

test("allows adding exactly one new test", () => {
  const v = tddPreCheck({
    ...base,
    oldContent: "test('a', () => {})",
    newContent: "test('a', () => {})\ntest('b', () => {})",
  });
  expect(v.decision).toBe("allow");
});

test("non-test files pass through (one-new-test rule does not apply)", () => {
  const v = tddPreCheck({
    lang: "ts",
    isTestFile: false,
    oldContent: "export const a = 1",
    newContent: "test('x',()=>{})\ntest('y',()=>{})\ntest('z',()=>{})", // would block if it were a test file
  });
  expect(v.decision).toBe("allow");
});

test("fail-closed: ast-grep unavailable -> block with actionable message", () => {
  const v = tddPreCheck(
    { ...base, oldContent: "test('a',()=>{})", newContent: "test('a',()=>{})\ntest('b',()=>{})\ntest('c',()=>{})" },
    "/nonexistent/ast-grep-xyz",
  );
  expect(v.decision).toBe("block");
  expect(v.reason).toMatch(/ast-grep|install|unavailable/i);
});
