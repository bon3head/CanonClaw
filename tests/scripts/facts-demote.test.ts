import { test, expect, describe, beforeEach, afterEach } from "bun:test";
import { spawnSync } from "node:child_process";
import { writeFileSync, readFileSync, mkdtempSync, rmSync, mkdirSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";

const SCRIPT = resolve(process.cwd(), "scripts/facts-demote.ts");

function runDemote(args: string[], cwd: string) {
  return spawnSync("bun", ["run", SCRIPT, ...args], { cwd, encoding: "utf-8" });
}

function setup(tmp: string, factsContent: string, stagingContent = "# Schema-version: 1\n") {
  writeFileSync(join(tmp, ".facts"), factsContent);
  writeFileSync(join(tmp, ".facts.staging"), stagingContent);
  mkdirSync(join(tmp, "docs/superpowers/specs"), { recursive: true });
  mkdirSync(join(tmp, "scripts"), { recursive: true });
  writeFileSync(join(tmp, "docs/superpowers/specs/x.md"), "# x");
  writeFileSync(join(tmp, "scripts/facts-sync-stub.ts"), `import { writeFileSync } from "node:fs";
writeFileSync("sync-ran", "yes");
`);
  writeFileSync(join(tmp, "package.json"), JSON.stringify({
    type: "module",
    scripts: { "facts:sync": "bun scripts/facts-sync-stub.ts" },
  }));
}

describe("facts-demote CLI", () => {
  let tmp: string;

  beforeEach(() => {
    tmp = mkdtempSync(join(tmpdir(), "tier5-demote-"));
  });

  afterEach(() => rmSync(tmp, { recursive: true, force: true }));

  test("moves an @implemented fact back to staging as @spec without evidence", () => {
    setup(tmp, `- label: "Demote me"
  id: demote-1
  command: "true"
  tags: [implemented, example]
  evidence:
    bundle_hash: abc
    green_evidence_sha: def
`);

    const result = runDemote(["demote-1", "--spec", "docs/superpowers/specs/x.md"], tmp);

    expect(result.status).toBe(0);
    const facts = readFileSync(join(tmp, ".facts"), "utf-8");
    expect(facts).not.toContain("demote-1");
    const staging = readFileSync(join(tmp, ".facts.staging"), "utf-8");
    expect(staging).toContain("id: demote-1");
    expect(staging).toContain("spec");
    expect(staging).not.toContain("evidence:");
    expect(staging).toContain("staged_in_commit: pending");
    expect(staging).toMatch(/staged_at: .*\d{4}-\d{2}-\d{2}T/);
    expect(existsSync(join(tmp, ".facts.tmp"))).toBe(false);
    expect(existsSync(join(tmp, ".facts.staging.tmp"))).toBe(false);
    expect(readFileSync(join(tmp, "sync-ran"), "utf-8")).toBe("yes");
  });

  test("errors on unknown id without mutation", () => {
    setup(tmp, "");

    const result = runDemote(["nonexistent", "--spec", "docs/superpowers/specs/x.md"], tmp);

    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("not found");
    expect(readFileSync(join(tmp, ".facts"), "utf-8")).toBe("");
  });

  test("rejects duplicate id already in staging", () => {
    setup(tmp, `- label: "Demote me"
  id: demote-1
  command: "true"
  tags: [implemented, example]
`, `# Schema-version: 1
- label: "Already staged"
  id: demote-1
  command: "true"
  tags: [spec, example]
  spec: docs/superpowers/specs/x.md
  staged_at: "2026-05-25T14:00:00Z"
  chronology:
    staged_in_commit: pending
`);

    const result = runDemote(["demote-1", "--spec", "docs/superpowers/specs/x.md"], tmp);

    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("duplicate");
  });
});
