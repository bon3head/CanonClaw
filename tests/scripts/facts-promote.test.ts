import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const SCRIPT = resolve(process.cwd(), "scripts/facts-promote.ts");

function runPromote(id: string, cwd: string) {
  return spawnSync("bun", ["run", SCRIPT, id], { cwd, encoding: "utf-8" });
}

function setup(tmp: string, stagingEntries: string) {
  writeFileSync(join(tmp, ".facts.staging"), `# Schema-version: 1\n${stagingEntries}`);
  writeFileSync(join(tmp, ".facts"), "");
  mkdirSync(join(tmp, "tests"), { recursive: true });
  mkdirSync(join(tmp, "scripts"), { recursive: true });
  writeFileSync(
    join(tmp, "tests/pass.test.ts"),
    `import { test, expect } from "bun:test";
test("passes", () => expect(1).toBe(1));
`,
  );
  writeFileSync(
    join(tmp, "tests/fail.test.ts"),
    `import { test, expect } from "bun:test";
test("fails", () => expect(1).toBe(2));
`,
  );
  writeFileSync(
    join(tmp, "scripts/facts-sync-stub.ts"),
    `import { writeFileSync } from "node:fs";
writeFileSync("sync-ran", "yes");
`,
  );
  writeFileSync(
    join(tmp, "package.json"),
    JSON.stringify({
      type: "module",
      scripts: { "facts:sync": "bun scripts/facts-sync-stub.ts" },
    }),
  );
}

describe("facts-promote CLI", () => {
  let tmp: string;

  beforeEach(() => {
    tmp = mkdtempSync(join(tmpdir(), "tier5-promote-"));
  });

  afterEach(() => rmSync(tmp, { recursive: true, force: true }));

  test("promotes a passing staged fact with evidence and runs facts:sync", () => {
    setup(
      tmp,
      `- label: "Pass"
  id: pass-1
  command: "bun test tests/pass.test.ts"
  tags: [spec, example]
  spec: docs/superpowers/specs/x.md
  staged_at: "2026-05-25T14:00:00Z"
  chronology:
    staged_in_commit: pending
`,
    );

    const result = runPromote("pass-1", tmp);

    expect(result.status).toBe(0);
    const facts = readFileSync(join(tmp, ".facts"), "utf-8");
    expect(facts).toContain("id: pass-1");
    expect(facts).toMatch(/tags: \[\s*implemented/);
    // Evidence lives in the sidecar, never inline (D2 writers; upstream-clean 4-key entries).
    expect(facts).not.toContain("evidence:");
    const sidecar = readFileSync(join(tmp, ".facts.evidence"), "utf-8");
    expect(sidecar).toContain("pass-1:");
    expect(sidecar).toContain("local-promote");
    expect(sidecar).toContain("bundle_hash:");
    expect(sidecar).toContain("green_evidence_sha:");
    const staging = readFileSync(join(tmp, ".facts.staging"), "utf-8");
    expect(staging).not.toContain("pass-1");
    expect(existsSync(join(tmp, ".facts.tmp"))).toBe(false);
    expect(existsSync(join(tmp, ".facts.staging.tmp"))).toBe(false);
    expect(existsSync(join(tmp, ".facts.evidence.tmp"))).toBe(false);
    expect(readFileSync(join(tmp, "sync-ran"), "utf-8")).toBe("yes");
  });

  test("refuses to promote a failing fact and leaves ledgers unchanged", () => {
    const entry = `- label: "Fail"
  id: fail-1
  command: "bun test tests/fail.test.ts"
  tags: [spec, example]
  spec: docs/superpowers/specs/x.md
  staged_at: "2026-05-25T14:00:00Z"
  chronology:
    staged_in_commit: pending
`;
    setup(tmp, entry);

    const result = runPromote("fail-1", tmp);

    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("command failed");
    expect(readFileSync(join(tmp, ".facts"), "utf-8")).not.toContain("fail-1");
    expect(readFileSync(join(tmp, ".facts.staging"), "utf-8")).toContain("fail-1");
    expect(existsSync(join(tmp, "sync-ran"))).toBe(false);
  });

  test("hashes the test file the command actually ran, not a same-named file at the repo root", () => {
    setup(tmp, "");
    // A tool ships its own tests under tools/<name>/tests/, and a DIFFERENT file of the same
    // basename exists at the repo root (setup() writes tests/pass.test.ts).
    mkdirSync(join(tmp, "tools/widget/tests"), { recursive: true });
    const nested = `import { test, expect } from "bun:test";
test("nested passes", () => expect(2).toBe(2));
`;
    writeFileSync(join(tmp, "tools/widget/tests/pass.test.ts"), nested);
    writeFileSync(
      join(tmp, ".facts.staging"),
      `# Schema-version: 1
- label: "Nested"
  id: nested-1
  command: "bun test tools/widget/tests/pass.test.ts"
  tags: [spec, example]
  spec: docs/superpowers/specs/x.md
  staged_at: "2026-05-25T14:00:00Z"
  chronology:
    staged_in_commit: pending
`,
    );

    const result = runPromote("nested-1", tmp);

    expect(result.status).toBe(0);

    // Tamper evidence must cover the file the gate ran. Hashing the root file instead
    // means the sha would still verify after the nested test is gutted.
    const nestedSha = createHash("sha256").update(nested, "utf-8").digest("hex");
    const rootSha = createHash("sha256")
      .update(readFileSync(join(tmp, "tests/pass.test.ts"), "utf-8"), "utf-8")
      .digest("hex");

    const sidecar = readFileSync(join(tmp, ".facts.evidence"), "utf-8");
    expect(sidecar).toContain(nestedSha);
    expect(sidecar).not.toContain(rootSha);
  });

  test("errors on unknown id without mutation", () => {
    setup(tmp, "");

    const result = runPromote("nonexistent", tmp);

    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("not found");
    expect(readFileSync(join(tmp, ".facts"), "utf-8")).toBe("");
  });
});
