import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

// Run the REAL script with cwd = a throwaway dir: relative imports (./lib/
// factsStaging, which pulls in `yaml`) resolve from the script's own location
// in the repo node_modules, while process.cwd() reads the tmp fixtures. This
// avoids copying node_modules into the sandbox.
const SCRIPT = resolve(process.cwd(), "scripts/spec-staging-lint.ts");

const valid = `# Schema-version: 1
- label: "Valid"
  id: valid-1
  command: "bun test tests/x.test.ts"
  tags: [spec, example]
  spec: docs/superpowers/specs/x.md
  staged_at: "2026-05-25T14:00:00Z"
  chronology:
    staged_in_commit: pending
`;

function setup(tmp: string, stagingContent: string, includeSpec = true) {
  writeFileSync(join(tmp, ".facts.staging"), stagingContent);
  writeFileSync(join(tmp, ".facts"), "");
  // Rule 5 checks the command's referenced test file exists.
  mkdirSync(join(tmp, "tests"), { recursive: true });
  writeFileSync(join(tmp, "tests/x.test.ts"), "// fixture");
  if (includeSpec) {
    mkdirSync(join(tmp, "docs/superpowers/specs"), { recursive: true });
    writeFileSync(join(tmp, "docs/superpowers/specs/x.md"), "# x");
  }
}

function run(tmp: string) {
  return spawnSync("bun", ["run", SCRIPT], { cwd: tmp, encoding: "utf-8" });
}

describe("spec-staging-lint", () => {
  let tmp: string;
  beforeEach(() => {
    tmp = mkdtempSync(join(tmpdir(), "tier5-ssl-"));
  });
  afterEach(() => rmSync(tmp, { recursive: true, force: true }));

  test("passes a valid staging file", () => {
    setup(tmp, valid);
    const r = run(tmp);
    expect(r.status).toBe(0);
  });

  test("flags an 'implemented' tag on a staged fact", () => {
    setup(tmp, valid.replace("[spec, example]", "[spec, implemented]"));
    const r = run(tmp);
    expect(r.status).not.toBe(0);
    expect(r.stdout + r.stderr).toContain("implemented");
  });

  test("flags a missing spec back-reference", () => {
    setup(tmp, valid.replace(/  spec: .*\n/, ""));
    const r = run(tmp);
    expect(r.status).not.toBe(0);
    expect(r.stdout + r.stderr).toMatch(/spec/);
  });

  test("flags a non-existent spec file", () => {
    setup(tmp, valid, false);
    const r = run(tmp);
    expect(r.status).not.toBe(0);
    expect(r.stdout + r.stderr).toContain("not found");
  });

  test("flags a command referencing a non-existent test file", () => {
    setup(tmp, valid.replace("tests/x.test.ts", "tests/missing.test.ts"));
    const r = run(tmp);
    expect(r.status).not.toBe(0);
    expect(r.stdout + r.stderr).toContain("tests/missing.test.ts");
  });

  test("flags a missing nested test file (never settles for a same-named file at the root)", () => {
    // setup() writes tests/x.test.ts. This fact points at tools/widget/tests/x.test.ts, which
    // does NOT exist — matching only the `tests/x.test.ts` tail finds the root file and waves
    // the fact straight through the gate.
    setup(tmp, valid.replace("tests/x.test.ts", "tools/widget/tests/x.test.ts"));

    const r = run(tmp);

    expect(r.status).not.toBe(0);
    expect(r.stdout + r.stderr).toContain("tools/widget/tests/x.test.ts");
  });

  test("flags a staged fact missing the 'spec' tag", () => {
    setup(tmp, valid.replace("[spec, example]", "[example]"));
    const r = run(tmp);
    expect(r.status).not.toBe(0);
    expect(r.stdout + r.stderr).toContain("missing 'spec' tag");
  });

  test("warns (non-failing) when chronology.staged_in_commit is still 'pending'", () => {
    setup(tmp, valid); // valid fixture has staged_in_commit: pending
    const r = run(tmp);
    expect(r.status).toBe(0); // a warning must not fail the gate
    expect(r.stdout + r.stderr).toContain("pending");
  });

  test("emits GitHub Actions ::error annotations under CI", () => {
    setup(tmp, valid.replace("[spec, example]", "[spec, implemented]"));
    const r = spawnSync("bun", ["run", SCRIPT], {
      cwd: tmp,
      encoding: "utf-8",
      env: { ...process.env, GITHUB_ACTIONS: "true" },
    });
    expect(r.status).not.toBe(0);
    expect(r.stdout).toContain("::error file=.facts.staging");
  });

  test("flags a duplicate id within staging", () => {
    const second = `- label: "Dup"
  id: valid-1
  command: "bun test tests/x.test.ts"
  tags: [spec, example]
  spec: docs/superpowers/specs/x.md
  staged_at: "2026-05-25T14:00:00Z"
  chronology:
    staged_in_commit: pending
`;
    setup(tmp, valid + second);
    const r = run(tmp);
    expect(r.status).not.toBe(0);
    expect(r.stdout + r.stderr).toContain("duplicate");
  });
});
