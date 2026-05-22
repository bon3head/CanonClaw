import { test, expect } from "bun:test";
import { parseShellCommand } from "@ash/safety/bash-parser/parse-result";
import { extractSimpleCommands } from "@ash/safety/bash-parser/security-extract";
import { checkSemantics } from "@ash/safety/bash-parser/check-semantics";
import type { SimpleCommand } from "@ash/safety/bash-parser/security-extract";

/** End-to-end helper: parse, extract, then run semantic check. */
function checkCmd(cmd: string) {
  const r = parseShellCommand(cmd, Infinity);
  if (!r.ok) throw new Error(`parse failed: ${cmd}`);
  const ex = extractSimpleCommands(cmd, r.ast);
  if (ex.kind !== "simple") {
    throw new Error(`extract did not return simple (${ex.kind}): ${cmd}`);
  }
  return checkSemantics(ex.commands);
}

/** Build a SimpleCommand fixture quickly for unit-only cases. */
function cmd(argv: string[], envVars: SimpleCommand["envVars"] = [], redirects: SimpleCommand["redirects"] = []): SimpleCommand {
  return { argv, envVars, redirects, text: argv.join(" ") };
}

// ---- Baseline ----

test("empty command list passes", () => {
  expect(checkSemantics([])).toEqual({ ok: true });
});

test("plain command passes", () => {
  expect(checkCmd("echo hello world")).toEqual({ ok: true });
});

// ---- Wrapper stripping ----

test("strips nohup/time and checks the wrapped command", () => {
  expect(checkCmd("nohup time eval 'rm -rf /'").ok).toBe(false);
});

test("timeout with numeric duration strips and re-checks", () => {
  expect(checkCmd("timeout 5 echo hi")).toEqual({ ok: true });
});

test("timeout with unknown long flag fails closed", () => {
  const r = checkCmd("timeout --foo eval hi");
  expect(r.ok).toBe(false);
  if (!r.ok) expect(r.reason).toMatch(/timeout.*flag/);
});

test("stdbuf -o0 strips, then checks wrapped command", () => {
  expect(checkCmd("stdbuf -o0 echo hi")).toEqual({ ok: true });
});

test("stdbuf with bogus flag fails closed (not fall-through to name='stdbuf')", () => {
  const r = checkCmd("stdbuf --bogus eval hi");
  expect(r.ok).toBe(false);
});

test("nice with arithmetic expansion in priority fails closed", () => {
  const r = checkCmd("nice $((0-5)) jq 'system(\"id\")'");
  expect(r.ok).toBe(false);
});

test("env VAR=val passes; env -S fails closed", () => {
  expect(checkCmd("env FOO=bar echo hi")).toEqual({ ok: true });
  const r = checkCmd('env -S "echo hi"');
  expect(r.ok).toBe(false);
});

// ---- Builtins ----

test("ZSH_DANGEROUS_BUILTINS: zmodload is rejected", () => {
  const r = checkSemantics([cmd(["zmodload", "zsh/system"])]);
  expect(r.ok).toBe(false);
  if (!r.ok) expect(r.reason).toMatch(/Zsh builtin/);
});

test("EVAL_LIKE_BUILTINS: eval is rejected", () => {
  const r = checkSemantics([cmd(["eval", "rm -rf /"])]);
  expect(r.ok).toBe(false);
  if (!r.ok) expect(r.reason).toMatch(/evaluates arguments as shell code/);
});

test("command -v is allowed past the EVAL_LIKE gate", () => {
  expect(checkSemantics([cmd(["command", "-v", "ls"])])).toEqual({ ok: true });
});

// ---- SUBSCRIPT_EVAL_FLAGS ----

test("SUBSCRIPT_EVAL_FLAGS: test -v with array subscript is rejected", () => {
  const r = checkSemantics([cmd(["test", "-v", "a[$(id)]"])]);
  expect(r.ok).toBe(false);
  if (!r.ok) expect(r.reason).toMatch(/subscript/);
});

test("SUBSCRIPT_EVAL_FLAGS: fused -vNAME with subscript is rejected", () => {
  const r = checkSemantics([cmd(["printf", "-va[$(id)]", "x"])]);
  expect(r.ok).toBe(false);
});

// ---- TEST_ARITH_CMP_OPS ----

test("[[ ... -eq ... ]] arithmetic compare with subscript is rejected", () => {
  const r = checkSemantics([cmd(["[[", "a[$(id)]", "-eq", "0", "]]"])]);
  expect(r.ok).toBe(false);
  if (!r.ok) expect(r.reason).toMatch(/arithmetic/);
});

// ---- BARE_SUBSCRIPT_NAME_BUILTINS ----

test("read with positional NAME containing [ is rejected", () => {
  const r = checkSemantics([cmd(["read", "a[$(id)]"])]);
  expect(r.ok).toBe(false);
  if (!r.ok) expect(r.reason).toMatch(/positional NAME/);
});

test("read -p '[foo] ' var is allowed (READ_DATA_FLAGS skip)", () => {
  expect(checkSemantics([cmd(["read", "-p", "[foo] ", "var"])])).toEqual({ ok: true });
});

// ---- SHELL_KEYWORDS as argv[0] ----

test("argv[0] = 'do' (shell keyword) is rejected", () => {
  const r = checkSemantics([cmd(["do", "echo"])]);
  expect(r.ok).toBe(false);
  if (!r.ok) expect(r.reason).toMatch(/Shell keyword/);
});

// ---- CMDSUB / VAR placeholders ----

test("CMDSUB placeholder in argv[0] is rejected", () => {
  const r = checkSemantics([cmd(["__CMDSUB_OUTPUT__"])]);
  expect(r.ok).toBe(false);
  if (!r.ok) expect(r.reason).toMatch(/runtime-determined/);
});

// ---- empty argv[0] ----

test("empty argv[0] is rejected", () => {
  const r = checkSemantics([cmd(["", "arg"])]);
  expect(r.ok).toBe(false);
  if (!r.ok) expect(r.reason).toMatch(/Empty command name/);
});

// ---- fragment argv[0] ----

test("argv[0] starting with - is rejected as fragment", () => {
  const r = checkSemantics([cmd(["-flag", "x"])]);
  expect(r.ok).toBe(false);
  if (!r.ok) expect(r.reason).toMatch(/fragment/);
});

// ---- NEWLINE_HASH_RE ----

test("newline-hash in argv is rejected", () => {
  const r = checkSemantics([cmd(["cat", "foo\n# hidden"])]);
  expect(r.ok).toBe(false);
  if (!r.ok) expect(r.reason).toMatch(/hide arguments/);
});

test("newline-hash in env var value is rejected", () => {
  const r = checkSemantics([
    cmd(["echo", "x"], [{ name: "X", value: "v\n# bad" }]),
  ]);
  expect(r.ok).toBe(false);
});

test("newline-hash in redirect target is rejected", () => {
  const r = checkSemantics([
    cmd(["cat"], [], [{ op: ">", target: "out\n# bad" }]),
  ]);
  expect(r.ok).toBe(false);
});

// ---- PROC_ENVIRON_RE ----

test("/proc/*/environ in argv is rejected", () => {
  const r = checkSemantics([cmd(["cat", "/proc/self/environ"])]);
  expect(r.ok).toBe(false);
  if (!r.ok) expect(r.reason).toMatch(/proc/);
});

test("/proc/*/environ in redirect target is rejected", () => {
  const r = checkSemantics([
    cmd(["cat"], [], [{ op: "<", target: "/proc/self/environ" }]),
  ]);
  expect(r.ok).toBe(false);
});

test("/proc/../self/environ (path traversal) is rejected", () => {
  const r = checkSemantics([cmd(["cat", "/proc/1/../1/environ"])]);
  expect(r.ok).toBe(false);
});

// ---- jq ----

test("jq with system() in any arg is rejected", () => {
  const r = checkSemantics([cmd(["jq", ".[] | system(\"id\")"])]);
  expect(r.ok).toBe(false);
  if (!r.ok) expect(r.reason).toMatch(/system/);
});

test("jq with --rawfile is rejected", () => {
  const r = checkSemantics([cmd(["jq", "--rawfile", "name", "secrets"])]);
  expect(r.ok).toBe(false);
});

test("jq with -f is rejected", () => {
  const r = checkSemantics([cmd(["jq", "-f", "script.jq"])]);
  expect(r.ok).toBe(false);
});

test("plain jq is allowed", () => {
  expect(checkSemantics([cmd(["jq", ".name"])])).toEqual({ ok: true });
});

// ---- Multiple commands: first failure short-circuits ----

test("first failing command in a list is the one reported", () => {
  const r = checkSemantics([
    cmd(["echo", "ok"]),
    cmd(["eval", "rm -rf /"]),
    cmd(["echo", "never"]),
  ]);
  expect(r.ok).toBe(false);
  if (!r.ok) expect(r.reason).toMatch(/eval/);
});
