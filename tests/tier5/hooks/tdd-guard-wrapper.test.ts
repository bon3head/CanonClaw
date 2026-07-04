// FP-2 (docs/agent-docs/HOOK-FALSE-POSITIVE-REGISTER.md): the model-judge child
// process leaks prose onto the wrapper's stdout ahead of tdd-guard's one-line JSON
// decision, so the harness fails to parse the deny and swallows the reason.
// Contract under test: the wrapper emits ONLY the guard's JSON decision line.
import { expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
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
