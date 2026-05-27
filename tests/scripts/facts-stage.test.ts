import { test, expect, describe, beforeEach, afterEach } from "bun:test";
import { spawnSync } from "node:child_process";
import { writeFileSync, readFileSync, mkdtempSync, rmSync, mkdirSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";

const SCRIPT = resolve(process.cwd(), "scripts/facts-stage.ts");

function runStage(args: string[], cwd: string) {
  return spawnSync("bun", ["run", SCRIPT, ...args], { cwd, encoding: "utf-8" });
}

describe("facts-stage CLI", () => {
  let tmp: string;

  beforeEach(() => {
    tmp = mkdtempSync(join(tmpdir(), "tier5-stage-"));
    writeFileSync(join(tmp, ".facts.staging"), "# Schema-version: 1\n");
    writeFileSync(join(tmp, ".facts"), "");
    mkdirSync(join(tmp, "docs/superpowers/specs"), { recursive: true });
    writeFileSync(join(tmp, "docs/superpowers/specs/test.md"), "# Test");
  });

  afterEach(() => rmSync(tmp, { recursive: true, force: true }));

  test("appends a valid staged fact with chronology using atomic rename", () => {
    const result = runStage([
      "--id", "test-1",
      "--label", "Test fact",
      "--command", "bun test tests/x.test.ts",
      "--tags", "spec,example",
      "--spec", "docs/superpowers/specs/test.md",
    ], tmp);

    expect(result.status).toBe(0);
    const staging = readFileSync(join(tmp, ".facts.staging"), "utf-8");
    expect(staging).toContain("id: test-1");
    expect(staging).toContain("Test fact");
    expect(staging).toContain("staged_in_commit: pending");
    expect(existsSync(join(tmp, ".facts.staging.tmp"))).toBe(false);
  });

  test("rejects 'implemented' in tags", () => {
    const result = runStage([
      "--id", "bad-1",
      "--label", "Bad",
      "--command", "noop",
      "--tags", "spec,implemented",
      "--spec", "docs/superpowers/specs/test.md",
    ], tmp);

    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("implemented");
  });

  test("rejects non-existent spec file", () => {
    const result = runStage([
      "--id", "bad-2",
      "--label", "Bad",
      "--command", "noop",
      "--tags", "spec,example",
      "--spec", "docs/superpowers/specs/does-not-exist.md",
    ], tmp);

    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("not found");
  });

  test("rejects duplicate id already in staging", () => {
    runStage(["--id", "dup-1", "--label", "first", "--command", "noop",
      "--tags", "spec,example", "--spec", "docs/superpowers/specs/test.md"], tmp);
    const result = runStage(["--id", "dup-1", "--label", "second", "--command", "noop",
      "--tags", "spec,example", "--spec", "docs/superpowers/specs/test.md"], tmp);

    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("duplicate");
  });

  test("rejects duplicate id already in .facts", () => {
    writeFileSync(join(tmp, ".facts"), `- label: "Existing"
  id: existing-1
  command: "true"
  tags: [implemented]
`);

    const result = runStage(["--id", "existing-1", "--label", "second", "--command", "noop",
      "--tags", "spec,example", "--spec", "docs/superpowers/specs/test.md"], tmp);

    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("duplicate");
  });
});
