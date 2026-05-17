import { test, expect } from "bun:test";
import { ClaimRegistry } from "@ash/claims/claim-registry";
import { ClaimError } from "@ash/claims/types";
import { mutableClock } from "../../_helpers/clock";

test("a subagent must hold an ExclusiveClaim to modify a file, git branch, or hub port", () => {
  const reg = new ClaimRegistry(mutableClock().now);
  const fileClaim = reg.claim("agent-A", { kind: "file", id: "/sandbox/x" });
  expect(fileClaim.holder).toBe("agent-A");

  expect(reg.claim("agent-A", { kind: "git_branch", id: "feature/x" })).toBeTruthy();
  expect(reg.claim("agent-A", { kind: "hub_port", id: "9099" })).toBeTruthy();
});

test("a second subagent cannot claim a resource already exclusively held", () => {
  const reg = new ClaimRegistry(mutableClock().now);
  reg.claim("agent-A", { kind: "file", id: "/sandbox/x" });
  expect(() => reg.claim("agent-B", { kind: "file", id: "/sandbox/x" })).toThrow(ClaimError);
});
