import { test, expect } from "bun:test";
import { ApprovalGate } from "@ash/safety/approval-gate";
import { SafetyError } from "@ash/safety/types";

test("tool dispatch is blocked when the final payload differs from the approved one", () => {
  const gate = new ApprovalGate();
  const record = gate.approve({ actionClass: "shell.exec", target: "host", payload: "ls /sandbox" });
  expect(() =>
    gate.dispatch(record, { actionClass: "shell.exec", target: "host", payload: "rm -rf /" }),
  ).toThrow(SafetyError);
});

test("dispatch succeeds when the final payload matches the approved one", () => {
  const gate = new ApprovalGate();
  const req = { actionClass: "shell.exec", target: "host", payload: "ls /sandbox" };
  const record = gate.approve(req);
  expect(() => gate.dispatch(record, req)).not.toThrow();
});
