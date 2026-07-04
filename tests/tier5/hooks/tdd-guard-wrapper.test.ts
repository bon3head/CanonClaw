// FP-2 (docs/agent-docs/HOOK-FALSE-POSITIVE-REGISTER.md): the model-judge child
// process leaks prose onto the wrapper's stdout ahead of tdd-guard's one-line JSON
// decision, so the harness fails to parse the deny and swallows the reason.
// Contract under test: the wrapper emits ONLY the guard's JSON decision line.
import { expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const WRAPPER = resolve(process.cwd(), ".claude/hooks/tdd-guard-wrapper.sh");

test("wrapper emits only the guard's JSON decision line when the judge leaks prose onto stdout", () => {
  const dir = mkdtempSync(join(tmpdir(), "tdd-guard-mock-"));
  const mockEntry = join(dir, "mock-guard.js");
  writeFileSync(
    mockEntry,
    'console.log("There is leaked judge narration that is not JSON");\n' +
      'console.log(JSON.stringify({ decision: "block", reason: "mock-reason" }));\n',
  );
  const r = spawnSync("bash", [WRAPPER], {
    input: JSON.stringify({
      hook_event_name: "PreToolUse",
      tool_name: "Write",
      tool_input: { file_path: "src/foo.ts", content: "x" },
    }),
    encoding: "utf-8",
    env: { ...process.env, TDD_GUARD_ENTRY_OVERRIDE: mockEntry },
  });
  expect(r.status).toBe(0);
  expect(JSON.parse((r.stdout ?? "").trim())).toEqual({
    decision: "block",
    reason: "mock-reason",
  });
});

// Judge-crash robustness (2026-07-04, session repro): upstream validator.js:16
// fails closed with reason "Error during validation: ..." when the judge model
// replies in prose. That string is reserved for judge FAILURE (never a real TDD
// verdict), so the wrapper may retry exactly once; a real allow/deny verdict is
// never retried, and a second crash is surfaced as the deny (fail-closed).
test("wrapper retries once on a judge-crash verdict and surfaces the retry's real verdict", () => {
  const dir = mkdtempSync(join(tmpdir(), "tdd-guard-mock-"));
  const mockEntry = join(dir, "mock-guard.js");
  const callFile = join(dir, "calls.txt");
  writeFileSync(callFile, "");
  writeFileSync(
    mockEntry,
    'const { readFileSync, writeFileSync } = require("node:fs");\n' +
      `const callFile = ${JSON.stringify(callFile)};\n` +
      'const calls = readFileSync(callFile, "utf-8");\n' +
      'writeFileSync(callFile, calls + "x");\n' +
      "if (calls.length === 0) {\n" +
      '  console.log(JSON.stringify({ decision: "block", reason: \'Error during validation: JSON Parse error: Unexpected identifier "There"\' }));\n' +
      "} else {\n" +
      '  console.log(JSON.stringify({ decision: "block", reason: "real-judge-reason" }));\n' +
      "}\n",
  );
  const r = spawnSync("bash", [WRAPPER], {
    input: JSON.stringify({
      hook_event_name: "PreToolUse",
      tool_name: "Write",
      tool_input: { file_path: "src/foo.ts", content: "x" },
    }),
    encoding: "utf-8",
    env: { ...process.env, TDD_GUARD_ENTRY_OVERRIDE: mockEntry },
  });
  expect(r.status).toBe(0);
  expect(JSON.parse((r.stdout ?? "").trim())).toEqual({
    decision: "block",
    reason: "real-judge-reason",
  });
  expect(readFileSync(callFile, "utf-8")).toBe("xx");
});
