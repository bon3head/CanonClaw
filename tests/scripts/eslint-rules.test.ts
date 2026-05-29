import { describe, it } from "bun:test";
import { RuleTester } from "eslint";

const ruleNoTrivial = require("../../scripts/eslint-rules/no-trivial-literal-expect.cjs");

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
