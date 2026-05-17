import { test, expect } from "bun:test";
import { ApprovalGate } from "@ash/safety/approval-gate";
import { SafetyError } from "@ash/safety/types";

test("an approved capability ticket is one-time-use and cannot be replayed", () => {
  const gate = new ApprovalGate();
  const req = { actionClass: "file.read", target: "/sandbox/a", payload: "cat a" };
  const record = gate.approve(req);

  gate.dispatch(record, req); // first invocation consumes the ticket
  expect(() => gate.dispatch(record, req)).toThrow(SafetyError); // replay blocked
});
