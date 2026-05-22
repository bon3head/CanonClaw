import { test, expect } from "bun:test";
import { ApprovalGate } from "@ash/safety/approval-gate";
import { SafetyError } from "@ash/safety/types";

function shell(payload: string) {
  return { actionClass: "shell.exec", target: "host", payload };
}

// ---- Flag-OFF preserves pre-gate behavior ----

test("flag-off: a dangerous eval command IS approved (existing behavior preserved)", () => {
  const gate = new ApprovalGate(undefined, { enableBashGate: false });
  expect(() => gate.approve(shell('eval "rm -rf /"'))).not.toThrow();
});

test("flag-off: jq system() IS approved", () => {
  const gate = new ApprovalGate(undefined, { enableBashGate: false });
  expect(() => gate.approve(shell('jq \'.[] | system("id")\''))).not.toThrow();
});

test("flag-off: heredoc rejection is still active (heredoc gate is independent)", () => {
  const gate = new ApprovalGate(undefined, { enableBashGate: false });
  expect(() => gate.approve(shell("cat <<EOF\nx\nEOF"))).toThrow(SafetyError);
});

// ---- Flag-ON rejects dangerous commands with surfaced reason ----

test("flag-on: eval is rejected at approve with the semantic reason surfaced", () => {
  const gate = new ApprovalGate(undefined, { enableBashGate: true });
  try {
    gate.approve(shell('eval "rm -rf /"'));
    throw new Error("approve should have thrown");
  } catch (err) {
    expect(err).toBeInstanceOf(SafetyError);
    expect((err as Error).message).toMatch(/bash-gate/);
    expect((err as Error).message).toMatch(/evaluates arguments as shell code/);
  }
});

test("flag-on: jq system() is rejected at approve", () => {
  const gate = new ApprovalGate(undefined, { enableBashGate: true });
  expect(() =>
    gate.approve(shell('jq \'.[] | system("id")\'')),
  ).toThrow(/bash-gate.*system/);
});

test("flag-on: /proc/self/environ read is rejected", () => {
  const gate = new ApprovalGate(undefined, { enableBashGate: true });
  expect(() => gate.approve(shell("cat /proc/self/environ"))).toThrow(/proc/);
});

test("flag-on: zsh dangerous builtin (zmodload) is rejected", () => {
  const gate = new ApprovalGate(undefined, { enableBashGate: true });
  expect(() =>
    gate.approve(shell("zmodload zsh/system")),
  ).toThrow(/Zsh builtin/);
});

test("flag-on: a safe echo is approved", () => {
  const gate = new ApprovalGate(undefined, { enableBashGate: true });
  expect(() => gate.approve(shell("echo hello world"))).not.toThrow();
});

test("flag-on: a safe pipeline is approved", () => {
  const gate = new ApprovalGate(undefined, { enableBashGate: true });
  expect(() => gate.approve(shell("cat file | grep x | wc -l"))).not.toThrow();
});

test("flag-on: a dangerous pipeline (cat | eval) is rejected", () => {
  const gate = new ApprovalGate(undefined, { enableBashGate: true });
  expect(() =>
    gate.approve(shell('echo cmd | eval "$(cat)"')),
  ).toThrow(/bash-gate/);
});

// ---- Defense-in-depth at dispatch ----

test("flag-on: dispatch also re-runs the bash-gate (defense-in-depth)", () => {
  // Approve a benign payload, then attempt to dispatch a dangerous one.
  // dispatch-time bash-gate fires BEFORE the binding-digest check, so the
  // operator sees the semantic reason rather than a generic binding error.
  const gate = new ApprovalGate(undefined, { enableBashGate: true });
  const record = gate.approve(shell("echo hi"));
  expect(() =>
    gate.dispatch(record, shell('eval "rm -rf /"')),
  ).toThrow(/bash-gate/);
});

// ---- Default = read env var ----

test("default constructor reads ASH_BASH_GATE env var (off when unset)", () => {
  const prior = process.env.ASH_BASH_GATE;
  delete process.env.ASH_BASH_GATE;
  try {
    const gate = new ApprovalGate();
    expect(() => gate.approve(shell('eval "rm -rf /"'))).not.toThrow();
  } finally {
    if (prior !== undefined) process.env.ASH_BASH_GATE = prior;
  }
});

test("default constructor reads ASH_BASH_GATE env var (on when 'on')", () => {
  const prior = process.env.ASH_BASH_GATE;
  process.env.ASH_BASH_GATE = "on";
  try {
    const gate = new ApprovalGate();
    expect(() => gate.approve(shell('eval "rm -rf /"'))).toThrow(/bash-gate/);
  } finally {
    if (prior !== undefined) process.env.ASH_BASH_GATE = prior;
    else delete process.env.ASH_BASH_GATE;
  }
});

test("default constructor: ASH_BASH_GATE values other than 'on' leave the gate OFF", () => {
  const prior = process.env.ASH_BASH_GATE;
  for (const v of ["off", "true", "1", "yes", "enabled", ""]) {
    process.env.ASH_BASH_GATE = v;
    try {
      const gate = new ApprovalGate();
      expect(() => gate.approve(shell('eval "rm -rf /"'))).not.toThrow();
    } finally {
      if (prior !== undefined) process.env.ASH_BASH_GATE = prior;
      else delete process.env.ASH_BASH_GATE;
    }
  }
});

test("flag-on: non-shell action class skips the bash gate entirely", () => {
  const gate = new ApprovalGate(undefined, { enableBashGate: true });
  // file.write payload contains text that LOOKS dangerous but it's a file
  // body, not a shell command. Should be approved (gate only fires on
  // actionClass.startsWith("shell")).
  expect(() =>
    gate.approve({
      actionClass: "file.write",
      target: "/tmp/x",
      payload: 'eval "rm -rf /"',
    }),
  ).not.toThrow();
});
