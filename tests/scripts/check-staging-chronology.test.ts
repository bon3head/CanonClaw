import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { execSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

// Run the REAL script with cwd = a throwaway git repo: relative imports
// (./lib/factsStaging -> yaml) resolve from the script's repo location, while
// process.cwd() (and the git commands the script shells out to) operate on the
// tmp fixture repo. This isolates chronology checks from the live CanonClaw repo.
const SCRIPT = resolve(process.cwd(), "scripts/check-staging-chronology.ts");

function run(tmp: string) {
  return spawnSync("bun", ["run", SCRIPT], { cwd: tmp, encoding: "utf-8" });
}

function git(cwd: string, args: string): string {
  return execSync(`git ${args}`, { cwd, encoding: "utf-8" }).trim();
}

function initRepo(dir: string): void {
  git(dir, "init -q");
  git(dir, "config user.email t@t.test");
  git(dir, "config user.name tester");
  git(dir, "config commit.gpgsign false");
}

function staging(stagedSha: string): string {
  return `# Schema-version: 1
- label: "Chrono"
  id: chrono-1
  command: "bun test tests/x.test.ts"
  tags: [spec, example]
  spec: docs/superpowers/specs/x.md
  staged_at: "2026-05-25T14:00:00Z"
  chronology:
    staged_in_commit: ${stagedSha}
`;
}

describe("check-staging-chronology", () => {
  let tmp: string;
  beforeEach(() => {
    tmp = mkdtempSync(join(tmpdir(), "tier5-chron-"));
  });
  afterEach(() => rmSync(tmp, { recursive: true, force: true }));

  test("passes when there is no staging file", () => {
    const r = run(tmp);
    expect(r.status).toBe(0);
  });

  test("flags retroactive backfill (staged commit not an ancestor of the test-add commit)", () => {
    initRepo(tmp);
    mkdirSync(join(tmp, "tests"));
    writeFileSync(join(tmp, "tests/x.test.ts"), "// test");
    git(tmp, "add tests/x.test.ts");
    git(tmp, 'commit -q -m "add test"'); // C1 — the test-add commit
    writeFileSync(join(tmp, "other.txt"), "x");
    git(tmp, "add other.txt");
    git(tmp, 'commit -q -m "later work"'); // C2 — a descendant of C1
    const c2 = git(tmp, "rev-parse HEAD");
    // Fact claims it was staged in C2, but the test was already added in C1.
    writeFileSync(join(tmp, ".facts.staging"), staging(c2));
    const r = run(tmp);
    expect(r.status).not.toBe(0);
    expect(r.stdout + r.stderr).toContain("chronology");
  });

  test("emits a GitHub Actions ::error annotation under CI", () => {
    initRepo(tmp);
    mkdirSync(join(tmp, "tests"));
    writeFileSync(join(tmp, "tests/x.test.ts"), "// test");
    git(tmp, "add tests/x.test.ts");
    git(tmp, 'commit -q -m "add test"');
    writeFileSync(join(tmp, "other.txt"), "x");
    git(tmp, "add other.txt");
    git(tmp, 'commit -q -m "later work"');
    const c2 = git(tmp, "rev-parse HEAD");
    writeFileSync(join(tmp, ".facts.staging"), staging(c2));
    const r = spawnSync("bun", ["run", SCRIPT], {
      cwd: tmp,
      encoding: "utf-8",
      env: { ...process.env, GITHUB_ACTIONS: "true" },
    });
    expect(r.status).not.toBe(0);
    expect(r.stdout).toContain("::error file=.facts.staging");
  });

  test("still catches retroactive backfill when the test lives in a nested tests/ dir", () => {
    initRepo(tmp);
    mkdirSync(join(tmp, "tools/widget/tests"), { recursive: true });
    writeFileSync(join(tmp, "tools/widget/tests/x.test.ts"), "// test");
    git(tmp, "add tools/widget/tests/x.test.ts");
    git(tmp, 'commit -q -m "add test"'); // C1 — the test-add commit
    writeFileSync(join(tmp, "other.txt"), "x");
    git(tmp, "add other.txt");
    git(tmp, 'commit -q -m "later work"'); // C2 — a descendant of C1
    const c2 = git(tmp, "rev-parse HEAD");
    // The same retroactive backfill as above. Matching only the `tests/x.test.ts` tail makes
    // `git log` search a path that was never committed, so the gate finds no test-add commit
    // and waves the lying fact straight through.
    writeFileSync(
      join(tmp, ".facts.staging"),
      staging(c2).replace("bun test tests/x.test.ts", "bun test tools/widget/tests/x.test.ts"),
    );

    const r = run(tmp);

    expect(r.status).not.toBe(0);
    expect(r.stdout + r.stderr).toContain("chronology");
  });

  test("passes when staged commit is an ancestor of the test-add commit", () => {
    initRepo(tmp);
    writeFileSync(join(tmp, "seed.txt"), "x");
    git(tmp, "add seed.txt");
    git(tmp, 'commit -q -m "stage the fact"'); // C1 — the staging commit
    const c1 = git(tmp, "rev-parse HEAD");
    mkdirSync(join(tmp, "tests"));
    writeFileSync(join(tmp, "tests/x.test.ts"), "// test");
    git(tmp, "add tests/x.test.ts");
    git(tmp, 'commit -q -m "add test"'); // C2 — test added after staging (correct order)
    writeFileSync(join(tmp, ".facts.staging"), staging(c1));
    const r = run(tmp);
    expect(r.status).toBe(0);
  });
});
