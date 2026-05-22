import { test, expect } from "bun:test";
import { parseShellCommand } from "@ash/safety/bash-parser/parse-result";
import { extractSimpleCommands } from "@ash/safety/bash-parser/security-extract";

/** Helper: parse then extract; fails test if parsing failed. */
function extract(cmd: string) {
  const r = parseShellCommand(cmd, Infinity);
  if (!r.ok) throw new Error(`parse failed: ${cmd}`);
  return extractSimpleCommands(cmd, r.ast);
}

test("extracts argv for a simple command", () => {
  const res = extract("echo hello");
  expect(res.kind).toBe("simple");
  if (res.kind === "simple") {
    expect(res.commands.length).toBeGreaterThan(0);
    expect(res.commands[0]!.argv).toEqual(["echo", "hello"]);
  }
});

test("extracts each command of a pipeline", () => {
  const res = extract("cat f | grep x | wc -l");
  expect(res.kind).toBe("simple");
  if (res.kind === "simple") {
    expect(res.commands.length).toBeGreaterThanOrEqual(3);
    expect(res.commands.map((c) => c.argv[0])).toContain("cat");
    expect(res.commands.map((c) => c.argv[0])).toContain("grep");
    expect(res.commands.map((c) => c.argv[0])).toContain("wc");
  }
});

test("extracts leading env assignments and redirects", () => {
  const res = extract("FOO=bar cmd arg > out.txt");
  expect(res.kind).toBe("simple");
  if (res.kind === "simple") {
    const c = res.commands[0]!;
    expect(c.envVars.some((ev) => ev.name === "FOO" && ev.value === "bar")).toBe(
      true
    );
    expect(c.redirects.some((r) => r.op === ">" && r.target === "out.txt")).toBe(
      true
    );
  }
});

test("classifies control-character input as too-complex (fail-closed)", () => {
  const res = extract("echo \x07evil");
  expect(res.kind).toBe("too-complex");
});

test("empty command yields an empty simple-command list", () => {
  const res = extract("   ");
  expect(res.kind).toBe("simple");
  if (res.kind === "simple") expect(res.commands).toEqual([]);
});

test("command with escaped whitespace classified as too-complex", () => {
  // Backslash-escaped whitespace is a tree-sitter/bash differential
  const res = extract("echo a\\ b");
  expect(res.kind).toBe("too-complex");
  expect(res.reason).toContain("backslash");
});
