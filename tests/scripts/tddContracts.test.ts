import { test, expect } from "bun:test";
import {
  PreCheckInputSchema,
  VerdictSchema,
  parsePreCheckInput,
  toPermissionDecision,
  PermissionDecisionSchema,
} from "../../scripts/lib/tddContracts";
import { oneNewTestOnly, stubOnlyAllowed } from "../../scripts/lib/tddRules";

test("PreCheckInputSchema accepts a valid payload and rejects an invalid lang", () => {
  const valid = { oldContent: "a", newContent: "b", lang: "ts", isTestFile: true };
  expect(PreCheckInputSchema.safeParse(valid).success).toBe(true);
  expect(PreCheckInputSchema.safeParse({ ...valid, lang: "python" }).success).toBe(false);
});

test("PreCheckInputSchema rejects a missing/mistyped field", () => {
  expect(PreCheckInputSchema.safeParse({ oldContent: "a", newContent: "b", lang: "ts" }).success).toBe(false); // no isTestFile
  expect(PreCheckInputSchema.safeParse({ oldContent: "a", newContent: "b", lang: "ts", isTestFile: "yes" }).success).toBe(
    false,
  );
});

test("parsePreCheckInput throws on a malformed payload (forces compliance)", () => {
  expect(() => parsePreCheckInput({ lang: "ts" })).toThrow();
  expect(parsePreCheckInput({ oldContent: "", newContent: "x", lang: "js", isTestFile: false }).lang).toBe("js");
});

test("toPermissionDecision maps Verdict -> Claude Code permissionDecision {allow,deny,ask}", () => {
  // Verified against the real Claude Code source: src/schemas/hooks.ts permissionBehavior
  // = z.enum(['allow','deny','ask']); PreToolUse hookSpecificOutput.permissionDecision.
  expect(toPermissionDecision("block")).toBe("deny");
  expect(toPermissionDecision("allow")).toBe("allow");
  expect(toPermissionDecision("needs-human-review")).toBe("ask");
  // every output is a valid Claude Code permissionDecision
  for (const d of ["block", "allow", "needs-human-review"] as const) {
    expect(PermissionDecisionSchema.safeParse(toPermissionDecision(d)).success).toBe(true);
  }
});

test("VerdictSchema validates REAL verdicts from tddRules (contract matches producer — no drift)", () => {
  expect(VerdictSchema.safeParse(oneNewTestOnly(2, 4)).success).toBe(true); // block
  expect(VerdictSchema.safeParse(oneNewTestOnly(2, 3)).success).toBe(true); // allow
  expect(VerdictSchema.safeParse(stubOnlyAllowed(false)).success).toBe(true); // needs-human-review
  expect(VerdictSchema.safeParse({ decision: "explode", reason: "x" }).success).toBe(false); // invalid decision
});
