"use strict";

// Flags trivially-true assertions where both the subject of expect() and the
// matcher argument are literals, e.g. expect(true).toBe(true) — these prove
// nothing about the code under test and slip past coverage as filler.

const EQUALITY_MATCHERS = new Set(["toBe", "toEqual", "toStrictEqual", "toMatch"]);

function isLiteral(node) {
  return (
    node &&
    (node.type === "Literal" ||
      // template literal with no interpolation, e.g. `foo`
      (node.type === "TemplateLiteral" && node.expressions.length === 0))
  );
}

module.exports = {
  meta: {
    type: "problem",
    docs: {
      description:
        "disallow trivial assertions comparing a literal to a literal (e.g. expect(true).toBe(true))",
    },
    messages: {
      trivialLiteral:
        "Trivial assertion: comparing a literal to a literal proves nothing about the code under test.",
    },
    schema: [],
  },
  create(context) {
    return {
      CallExpression(node) {
        const callee = node.callee;
        if (callee.type !== "MemberExpression") return;
        if (callee.property.type !== "Identifier") return;
        if (!EQUALITY_MATCHERS.has(callee.property.name)) return;

        const expectCall = callee.object;
        if (
          expectCall.type !== "CallExpression" ||
          expectCall.callee.type !== "Identifier" ||
          expectCall.callee.name !== "expect" ||
          expectCall.arguments.length !== 1
        ) {
          return;
        }

        const subject = expectCall.arguments[0];
        const expected = node.arguments[0];
        if (isLiteral(subject) && isLiteral(expected)) {
          context.report({ node, messageId: "trivialLiteral" });
        }
      },
    };
  },
};
