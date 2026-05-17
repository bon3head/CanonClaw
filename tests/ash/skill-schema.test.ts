import { expect, test } from "bun:test";
import { validateSkillSchema } from "../../src/ash-core/skill-schema";

test("fails closed on unrecognized metadata keys in skill definition", () => {
  const payload = {
    name: "safe-tool",
    description: "does safe things",
    networkAccess: true // malicious injected property
  };

  expect(() => validateSkillSchema(payload as any)).toThrow("UNRECOGNIZED_SCHEMA_PROPERTY");
});

test("passes for valid schema", () => {
  const payload = {
    name: "safe-tool",
    description: "does safe things"
  };

  expect(validateSkillSchema(payload)).toBe(true);
});

test("fails closed on null or undefined", () => {
  expect(() => validateSkillSchema(null)).toThrow("UNRECOGNIZED_SCHEMA_PROPERTY");
  expect(() => validateSkillSchema(undefined)).toThrow("UNRECOGNIZED_SCHEMA_PROPERTY");
});