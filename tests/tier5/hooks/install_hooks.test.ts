import { test, expect, describe, beforeAll } from "bun:test";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const REPO_ROOT = process.cwd();
const INSTALLER = resolve(REPO_ROOT, "scripts/install_hooks.ts");
const COMMIT_MSG_HOOK = resolve(REPO_ROOT, ".git/hooks/commit-msg");

describe("install_hooks.ts", () => {
  beforeAll(() => {
    const result = spawnSync("bun", ["run", INSTALLER], { encoding: "utf-8" });
    if (result.status !== 0) {
      throw new Error(
        `install_hooks.ts exited ${result.status}\nstdout:\n${result.stdout}\nstderr:\n${result.stderr}`,
      );
    }
  });

  test("installs .git/hooks/commit-msg that delegates to commit-msg-hotfix-audit.sh", () => {
    expect(existsSync(COMMIT_MSG_HOOK)).toBe(true);
    const body = readFileSync(COMMIT_MSG_HOOK, "utf-8");
    expect(body).toContain("commit-msg-hotfix-audit.sh");
  });
});
