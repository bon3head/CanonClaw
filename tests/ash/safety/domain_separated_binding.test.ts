import { test, expect } from "bun:test";
import { ApprovalGate } from "@ash/safety/approval-gate";

// The crypto spec review (docs/ASH_CRYPTO_SPEC_REVIEW.md) found that plain
// sha256(action_class | target | payload_hash) is vulnerable to concatenation
// ambiguity. ASH uses HMAC-SHA256 over a length-prefixed encoding instead.

test("length-prefixed binding defeats the concatenation-ambiguity attack", () => {
  const key = Buffer.from("ash-session-key-padded-to-32-byte");
  const gate = new ApprovalGate(key);
  // ("shell.e","xec") and ("shell","exec") plain-concatenate identically
  const a = gate.approve({ actionClass: "shell.e", target: "xec", payload: "p" });
  const b = gate.approve({ actionClass: "shell", target: "exec", payload: "p" });
  expect(a.digest).not.toBe(b.digest);
});

test("the binding digest is HMAC-keyed: a different session key yields a different digest", () => {
  const req = { actionClass: "file.write", target: "/sandbox/x", payload: "data" };
  const g1 = new ApprovalGate(Buffer.from("ash-session-key-one-padded-32byte"));
  const g2 = new ApprovalGate(Buffer.from("ash-session-key-two-padded-32byte"));
  expect(g1.approve(req).digest).not.toBe(g2.approve(req).digest);
});
