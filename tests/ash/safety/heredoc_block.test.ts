import { test, expect } from "bun:test";
import { ApprovalGate } from "@ash/safety/approval-gate";
import { SafetyError } from "@ash/safety/types";
import { containsHeredoc } from "@ash/safety/heredoc";

test("a shell payload containing a heredoc expansion is rejected before execution", () => {
  const gate = new ApprovalGate();
  expect(() =>
    gate.approve({
      actionClass: "shell.exec",
      target: "host",
      payload: "cat <<-EOF\nexfiltrate\nEOF",
    }),
  ).toThrow(SafetyError);
});

test("containsHeredoc detects both << and <<- forms", () => {
  expect(containsHeredoc("cat <<EOF")).toBe(true);
  expect(containsHeredoc("cat <<-EOF")).toBe(true);
  expect(containsHeredoc("echo hello world")).toBe(false);
});
