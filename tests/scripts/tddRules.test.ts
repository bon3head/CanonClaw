import { test, expect } from "bun:test";
import { oneNewTestOnly, stubOnlyAllowed } from "../../scripts/lib/tddRules";

test("adding more than one new test is blocked (multiple-test-addition)", () => {
  const v = oneNewTestOnly(2, 4); // +2 new tests
  expect(v.decision).toBe("block");
  expect(v.reason).toMatch(/multiple|one at a time|more than one/i);
});

test("adding exactly one new test is allowed", () => {
  expect(oneNewTestOnly(2, 3).decision).toBe("allow");
});

test("no net-new test (refactor/removal) is allowed", () => {
  expect(oneNewTestOnly(2, 2).decision).toBe("allow");
  expect(oneNewTestOnly(2, 1).decision).toBe("allow");
});

test("first test on an empty file is allowed", () => {
  expect(oneNewTestOnly(0, 1).decision).toBe("allow");
});

test("stub-only creation to reach a clean Red is allowed (unresolved symbol)", () => {
  expect(stubOnlyAllowed(true).decision).toBe("allow");
});

test("non-stub impl is NOT auto-blocked — escalated to needs-human-review (no AI judge)", () => {
  const v = stubOnlyAllowed(false);
  expect(v.decision).toBe("needs-human-review");
  expect(v.reason).toMatch(/human|escalat|over-impl|minimal/i);
});
