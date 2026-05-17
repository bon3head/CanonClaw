import { test, expect } from "bun:test";
import { ApprovalGate } from "@ash/safety/approval-gate";

test("HITL approval computes a binding digest over action_class, target and payload_hash", () => {
  const gate = new ApprovalGate();
  const rec = gate.approve({ actionClass: "file.write", target: "/sandbox/a", payload: "hello" });
  expect(rec.digest).toBeTruthy();
  // deterministic for the same request on the same session key
  const again = gate.approve({ actionClass: "file.write", target: "/sandbox/a", payload: "hello" });
  expect(again.digest).toBe(rec.digest);
});

test("the binding digest changes when the payload changes", () => {
  const gate = new ApprovalGate();
  const a = gate.approve({ actionClass: "file.write", target: "/sandbox/a", payload: "hello" });
  const b = gate.approve({ actionClass: "file.write", target: "/sandbox/a", payload: "goodbye" });
  expect(a.digest).not.toBe(b.digest);
});
