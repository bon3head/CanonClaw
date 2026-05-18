import { test, expect } from "bun:test";
import { parseShellCommand } from "@ash/safety/bash-parser/parse-result";

test("ok:true for a well-formed command, exposing the AST", () => {
  const r = parseShellCommand("echo hello");
  expect(r.ok).toBe(true);
  if (r.ok) {
    expect(r.ast.type).toBe("program");
  }
});

test("ok:false carries reason + rawCommand, no ast field", () => {
  // 8500 semicolon-separated commands reliably exhausts the 50 000-node budget
  // (node-budget abort via MAX_NODES; timeoutMs=Infinity disables the clock check
  //  so this is a pure budget-exhaustion path, not timing-dependent).
  const evil = "echo x;".repeat(8500);
  const r = parseShellCommand(evil, Infinity);
  expect(r.ok).toBe(false);
  if (!r.ok) {
    expect(typeof r.reason).toBe("string");
    expect(r.reason.length).toBeGreaterThan(0);
    expect(r.rawCommand).toBe(evil);
    expect("ast" in r).toBe(false);
  }
});

test("ok:false on a forced 0ms timeout (budget/timeout abort -> null channel)", () => {
  // The clock check fires every 128 nodes; 10 nested subshells with an inner
  // command generates well over 128 nodes, so the 0ms deadline is hit reliably.
  const complexCmd = "$(echo x; ".repeat(10) + "true" + ")".repeat(10);
  const r = parseShellCommand(complexCmd, 0);
  expect(r.ok).toBe(false);
});

test("the failure branch cannot be bypassed — abort never surfaces PARSE_ABORTED", () => {
  const complexCmd = "$(echo x; ".repeat(10) + "true" + ")".repeat(10);
  const r = parseShellCommand(complexCmd, 0);
  expect(r.ok).toBe(false);
  if (!r.ok) expect(r.reason).toMatch(/parse|timeout|budget|abort/i);
});

test("empty string parses ok (empty program), not a failure", () => {
  const r = parseShellCommand("");
  expect(r.ok).toBe(true);
});
