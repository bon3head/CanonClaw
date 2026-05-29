import { test, expect, describe, beforeEach, afterEach } from "bun:test";
import { spawnSync } from "node:child_process";
import { writeFileSync, mkdtempSync, rmSync, mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";

// Run the REAL script with cwd = a throwaway dir: `yaml` resolves from the
// script's repo location, while .contextlintrc.yml + docs/superpowers/specs/
// are read from the tmp fixture.
const SCRIPT = resolve(process.cwd(), "scripts/run-contextlint.ts");

const config = `rules:
  required-sections:
    enabled: true
    severity: error
    sections: ["Intent", "Scope"]
  no-placeholders:
    enabled: true
    severity: error
    patterns: ["\\\\bTODO\\\\b"]
excludePaths:
  - docs/superpowers/specs/templates/**
`;

function setup(tmp: string, specName: string, specBody: string) {
  writeFileSync(join(tmp, ".contextlintrc.yml"), config);
  mkdirSync(join(tmp, "docs/superpowers/specs"), { recursive: true });
  writeFileSync(join(tmp, "docs/superpowers/specs", specName), specBody);
}

function run(tmp: string) {
  return spawnSync("bun", ["run", SCRIPT], { cwd: tmp, encoding: "utf-8" });
}

describe("run-contextlint", () => {
  let tmp: string;
  beforeEach(() => {
    tmp = mkdtempSync(join(tmpdir(), "tier5-ctx-"));
  });
  afterEach(() => rmSync(tmp, { recursive: true, force: true }));

  test("passes a complete SPEC", () => {
    setup(
      tmp,
      "good.md",
      "# Good Spec\n\n## Intent\nReal intent.\n\n## Scope\nReal scope.\n",
    );
    const r = run(tmp);
    expect(r.status).toBe(0);
  });

  test("flags a SPEC missing a required section", () => {
    setup(tmp, "missing.md", "# Bad Spec\n\n## Intent\nOnly intent here.\n");
    const r = run(tmp);
    expect(r.status).not.toBe(0);
    expect(r.stdout + r.stderr).toContain("Scope");
  });

  test("flags a placeholder marker (TODO) in a SPEC", () => {
    setup(
      tmp,
      "placeholder.md",
      "# Spec\n\n## Intent\nTODO write the intent.\n\n## Scope\nReal scope.\n",
    );
    const r = run(tmp);
    expect(r.status).not.toBe(0);
    expect(r.stdout + r.stderr).toContain("TODO");
  });

  test("emits GitHub Actions ::error annotations under CI", () => {
    setup(tmp, "missing.md", "# Bad Spec\n\n## Intent\nOnly intent here.\n");
    const r = spawnSync("bun", ["run", SCRIPT], {
      cwd: tmp,
      encoding: "utf-8",
      env: { ...process.env, GITHUB_ACTIONS: "true" },
    });
    expect(r.status).not.toBe(0);
    expect(r.stdout).toContain("::error file=");
  });

  test("skips files under an excludePaths glob (templates)", () => {
    writeFileSync(join(tmp, ".contextlintrc.yml"), config);
    mkdirSync(join(tmp, "docs/superpowers/specs/templates"), { recursive: true });
    // A template with no required sections and a TODO — must NOT be flagged.
    writeFileSync(
      join(tmp, "docs/superpowers/specs/templates/TEMPLATE.md"),
      "# Template\n\nTODO fill in.\n",
    );
    const r = run(tmp);
    expect(r.status).toBe(0);
  });
});
