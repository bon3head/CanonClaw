import { describe, it } from "bun:test";
import { RuleTester } from "eslint";

const ruleNoTrivial = require("../../scripts/eslint-rules/no-trivial-literal-expect.cjs");
const ruleRequireExpect = require("../../scripts/eslint-rules/require-expect-in-bun-test.cjs");

// ESLint's RuleTester drives test cases through global describe()/it(). bun:test
// forbids calling describe() inside test(), so we wire RuleTester's static hooks
// to bun's describe/it and invoke tester.run() at module top level — RuleTester
// then registers one real bun test per case.
RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.itOnly = it.only;

const tester = new RuleTester({
  languageOptions: { parserOptions: { ecmaVersion: 2022, sourceType: "module" } },
});

tester.run("no-trivial-literal-expect", ruleNoTrivial, {
  valid: [
    // toMatch is a substring/regex assertion, not an equality tautology.
    `expect("foobar").toMatch("foo");`,
    // Unequal literals: a (failing) assertion, not a trivial tautology.
    `expect(true).toBe(false);`,
    // Non-literal operands: a real assertion against runtime values.
    `expect(a).toBe(b);`,
  ],
  invalid: [
    {
      code: `expect(true).toBe(true);`,
      errors: [{ messageId: "trivialLiteral" }],
    },
    {
      code: `expect('foo').toEqual('foo');`,
      errors: [{ messageId: "trivialLiteral" }],
    },
    {
      code: `expect(1).toStrictEqual(1);`,
      errors: [{ messageId: "trivialLiteral" }],
    },
  ],
});

tester.run("require-expect-in-bun-test", ruleRequireExpect, {
  valid: [
    // bun:test test() whose body contains an expect() call — a real assertion.
    `import { test, expect } from "bun:test"; test("t", () => { expect(1).toBe(2); });`,
    // No bun:test import → rule is inert; a bare test()/it() must not be flagged.
    `test("t", () => { const x = 1; });`,
  ],
  invalid: [
    {
      // bun:test test() with no expect() in its body.
      code: `import { test } from "bun:test"; test("empty", () => { const x = 1; });`,
      errors: [{ messageId: "noExpect" }],
    },
    {
      // it() variant with an empty body — same defect via the it() alias.
      code: `import { it } from "bun:test"; it("empty it", () => {});`,
      errors: [{ messageId: "noExpect" }],
    },
  ],
});
