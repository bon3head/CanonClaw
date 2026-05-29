import { test, expect, describe, afterEach } from "bun:test";
import { spawnSync } from "node:child_process";
import { writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

// Integration test: invoke the real runner from the project root (so eslint,
// @typescript-eslint/parser, and the custom rules under scripts/eslint-rules/
// resolve) against a throwaway .test.ts fixture passed as the target arg.
function runLint(file: string) {
  return spawnSync("bun", ["run", "scripts/test-quality-lint.ts", file], {
    encoding: "utf-8",
  });
}

describe("test-quality-lint", () => {
  let dir: string;
  afterEach(() => {
    if (dir) rmSync(dir, { recursive: true, force: true });
  });

  test("flags a trivial-literal assertion", () => {
    dir = mkdtempSync(join(tmpdir(), "tier5-tql-"));
    const f = join(dir, "trivial.test.ts");
    writeFileSync(
      f,
      `import { test, expect } from "bun:test";\ntest("trivial", () => { expect(true).toBe(true); });\n`,
    );
    const r = runLint(f);
    expect(r.status).not.toBe(0);
    expect(r.stdout + r.stderr).toContain("no-trivial-literal-expect");
  });

  test("flags a test() with no expect() call", () => {
    dir = mkdtempSync(join(tmpdir(), "tier5-tql-"));
    const f = join(dir, "noexpect.test.ts");
    writeFileSync(
      f,
      `import { test } from "bun:test";\ntest("empty", () => { const x = 1; });\n`,
    );
    const r = runLint(f);
    expect(r.status).not.toBe(0);
    expect(r.stdout + r.stderr).toContain("require-expect-in-bun-test");
  });

  test("passes a clean test file (no false positives)", () => {
    dir = mkdtempSync(join(tmpdir(), "tier5-tql-"));
    const f = join(dir, "clean.test.ts");
    writeFileSync(
      f,
      `import { test, expect } from "bun:test";\ntest("clean", () => {\n  const result: number = 1 + 1;\n  expect(result).toBe(2);\n});\n`,
    );
    const r = runLint(f);
    expect(r.status).toBe(0);
  });
});
