import { test, expect, describe, beforeEach, afterEach } from "bun:test";
import { spawnSync } from "node:child_process";
import { writeFileSync, existsSync, unlinkSync, readFileSync, mkdtempSync, rmSync } from "node:fs";
import { resolve, join } from "node:path";
import { tmpdir } from "node:os";

const HOOK = resolve(process.cwd(), ".claude/hooks/commit-msg-hotfix-audit.sh");

describe("commit-msg-hotfix-audit", () => {
  let tmpDir: string;
  let msgFile: string;

  beforeEach(() => {
    tmpDir = mkdtempSync(join(tmpdir(), "tier5-cmh-"));
    msgFile = join(tmpDir, "COMMIT_EDITMSG");
  });

  afterEach(() => {
    rmSync(tmpDir, { recursive: true, force: true });
  });

  test("ignores commit messages without [skip-tdd]", () => {
    writeFileSync(msgFile, "feat: normal commit");
    const before = existsSync("HOTFIX_LOG.md") ? readFileSync("HOTFIX_LOG.md", "utf-8") : "";
    spawnSync("bash", [HOOK, msgFile]);
    const after = existsSync("HOTFIX_LOG.md") ? readFileSync("HOTFIX_LOG.md", "utf-8") : "";
    expect(after).toBe(before); // unchanged
  });

  test("appends entry for [skip-tdd] commit message", () => {
    writeFileSync(msgFile, "[skip-tdd] hotfix: critical bug\n\nRationale: production incident #42");
    const before = existsSync("HOTFIX_LOG.md") ? readFileSync("HOTFIX_LOG.md", "utf-8") : "";
    spawnSync("bash", [HOOK, msgFile]);
    const after = readFileSync("HOTFIX_LOG.md", "utf-8");
    expect(after.length).toBeGreaterThan(before.length);
    expect(after).toContain("[skip-tdd]");
    expect(after).toContain("production incident #42");
  });

  test("marks Rationale as MISSING when not provided", () => {
    writeFileSync(msgFile, "[skip-tdd] hotfix: critical bug");
    const before = existsSync("HOTFIX_LOG.md") ? readFileSync("HOTFIX_LOG.md", "utf-8") : "";
    spawnSync("bash", [HOOK, msgFile]);
    const after = readFileSync("HOTFIX_LOG.md", "utf-8");
    expect(after.length).toBeGreaterThan(before.length);
    expect(after).toContain("MISSING");
  });
});
