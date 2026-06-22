import { test, expect } from "bun:test";
import { countTestDefinitions, SgUnavailableError } from "../../scripts/lib/tddTestCounter";

test("counts a single test() definition as 1", () => {
  expect(countTestDefinitions("test('a', () => {})", "ts")).toBe(1);
});

test("counts two test definitions (test + it) as 2", () => {
  expect(countTestDefinitions("test('a', () => {})\nit('b', () => {})", "ts")).toBe(2);
});

test("zero tests -> 0", () => {
  expect(countTestDefinitions("const x = 1\nfunction f() { return 2 }", "ts")).toBe(0);
});

test("describe block alone is not a test -> 0", () => {
  expect(countTestDefinitions("describe('group', () => {})", "ts")).toBe(0);
});

test("parameterized test.each counts as ONE", () => {
  expect(countTestDefinitions("test.each([1,2,3])('case %i', (n) => {})", "ts")).toBe(1);
});

test("a commented-out test is excluded (AST, not text) -> 0", () => {
  expect(countTestDefinitions("// test('x', () => {})\nconst y = 1", "ts")).toBe(0);
});

test("counts test.skip/.only/.todo variants", () => {
  expect(countTestDefinitions("test.skip('a',()=>{})\nit.only('b',()=>{})\ntest.todo('c')", "ts")).toBe(3);
});

test("throws SgUnavailableError when the ast-grep binary is absent", () => {
  expect(() => countTestDefinitions("test('a', () => {})", "ts", "/nonexistent/ast-grep-xyz")).toThrow(
    SgUnavailableError,
  );
});
