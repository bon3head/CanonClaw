import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { parse as parseYaml } from "yaml";
import { type EvidenceRecord, hashEvidenceRecord } from "../../scripts/lib/evidenceBundle";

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

  // B2 item 1: the FIRST-EVER `.facts.evidence` record has no real predecessor, so its
  // prev_hash chains to a fixed genesis seed instead (ash-evidence-genesis-v1).
  test("first-ever evidence record chains to the genesis hash", () => {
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
    const genesisHash = createHash("sha256")
      .update("ash-evidence-genesis-v1", "utf-8")
      .digest("hex");
    const sidecar = parseYaml(readFileSync(join(tmp, ".facts.evidence"), "utf-8")) as {
      evidence: Record<string, { prev_hash?: string }>;
    };
    expect(sidecar.evidence["pass-1"].prev_hash).toBe(genesisHash);
  });

  // B2 items 1+2: every SUBSEQUENT record chains prev_hash to sha256 of the predecessor's
  // canonical stored form (exactly as persisted, including the predecessor's own prev_hash) —
  // not the genesis seed. Two sequential promotes into the SAME ledger prove the link.
  test("second evidence record's prev_hash chains to the first record's stored hash", () => {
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
- label: "Pass Two"
  id: pass-2
  command: "bun test tests/pass.test.ts"
  tags: [spec, example]
  spec: docs/superpowers/specs/x.md
  staged_at: "2026-05-25T14:01:00Z"
  chronology:
    staged_in_commit: pending
`,
    );

    expect(runPromote("pass-1", tmp).status).toBe(0);
    expect(runPromote("pass-2", tmp).status).toBe(0);

    const sidecar = parseYaml(readFileSync(join(tmp, ".facts.evidence"), "utf-8")) as {
      evidence: Record<string, EvidenceRecord>;
    };
    const first = sidecar.evidence["pass-1"];
    const second = sidecar.evidence["pass-2"];
    expect(second.prev_hash).toBe(hashEvidenceRecord(first));
    expect(second.prev_hash).not.toBe(first.prev_hash);
  });

  // A1-2/A2-4: fact ids that LOOK numeric ("0", "12") must not silently reorder the chain.
  // Object.keys() enumerates integer-index-like string keys in ascending numeric order per
  // ECMA-262, regardless of true promotion order — this test proves promotion order wins.
  test("numeric-looking ids preserve TRUE promotion order in the chain", () => {
    setup(
      tmp,
      `- label: "A"
  id: "12"
  command: "bun test tests/pass.test.ts"
  tags: [spec, example]
  spec: docs/superpowers/specs/x.md
  staged_at: "2026-05-25T14:00:00Z"
  chronology:
    staged_in_commit: pending
- label: "B"
  id: "0"
  command: "bun test tests/pass.test.ts"
  tags: [spec, example]
  spec: docs/superpowers/specs/x.md
  staged_at: "2026-05-25T14:01:00Z"
  chronology:
    staged_in_commit: pending
- label: "C"
  id: "5"
  command: "bun test tests/pass.test.ts"
  tags: [spec, example]
  spec: docs/superpowers/specs/x.md
  staged_at: "2026-05-25T14:02:00Z"
  chronology:
    staged_in_commit: pending
`,
    );

    expect(runPromote("12", tmp).status).toBe(0);
    expect(runPromote("0", tmp).status).toBe(0);
    expect(runPromote("5", tmp).status).toBe(0);

    const sidecar = parseYaml(readFileSync(join(tmp, ".facts.evidence"), "utf-8")) as {
      evidence: Record<string, EvidenceRecord>;
    };
    const genesisHash = createHash("sha256")
      .update("ash-evidence-genesis-v1", "utf-8")
      .digest("hex");
    expect(sidecar.evidence["12"].prev_hash).toBe(genesisHash);
    expect(sidecar.evidence["0"].prev_hash).toBe(hashEvidenceRecord(sidecar.evidence["12"]));
    expect(sidecar.evidence["5"].prev_hash).toBe(hashEvidenceRecord(sidecar.evidence["0"]));
  });

  // A1-1: crash-recovery re-promote of an id that ALREADY has a sidecar record (from a
  // prior attempt that crashed before .facts/staging landed) must not chain onto its own
  // stale record — only real OTHER records are eligible predecessors.
  test("re-promoting an id already in the evidence ledger does not chain onto its own stale record", () => {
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
    const genesisHash = createHash("sha256")
      .update("ash-evidence-genesis-v1", "utf-8")
      .digest("hex");
    writeFileSync(
      join(tmp, ".facts.evidence"),
      `schema-version: 1
evidence:
  pass-1:
    bundle_hash: stale-bundle-hash
    promoted_at: "2026-05-25T13:59:00.000Z"
    promoted_by: local-promote
    test_file_shas: [oldsha]
    red_evidence_sha: local-promote
    green_evidence_sha: oldgreen
    prev_hash: "${genesisHash}"
`,
    );

    const result = runPromote("pass-1", tmp);

    expect(result.status).toBe(0);
    const sidecar = parseYaml(readFileSync(join(tmp, ".facts.evidence"), "utf-8")) as {
      evidence: Record<string, EvidenceRecord>;
    };
    // No OTHER record exists — must fall back to genesis, not self-reference the stale one.
    expect(sidecar.evidence["pass-1"].prev_hash).toBe(genesisHash);
  });

  // A1-1 full scenario: another fact ("other-1") was promoted BETWEEN the crash and the
  // retry, chaining onto pass-1's stale record. Retrying pass-1 must chain onto other-1
  // (the true current tip), not onto its own pre-crash self.
  test("re-promoting an id chains onto the true latest OTHER record when one was promoted in between", () => {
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
    const genesisHash = createHash("sha256")
      .update("ash-evidence-genesis-v1", "utf-8")
      .digest("hex");
    const staleRecord = {
      bundle_hash: "stale-bundle-hash",
      promoted_at: "2026-05-25T13:59:00.000Z",
      promoted_by: "local-promote",
      test_file_shas: ["oldsha"],
      red_evidence_sha: "local-promote",
      green_evidence_sha: "oldgreen",
      prev_hash: genesisHash,
    };
    const staleHash = hashEvidenceRecord(staleRecord);
    writeFileSync(
      join(tmp, ".facts.evidence"),
      `schema-version: 1
evidence:
  pass-1:
    bundle_hash: ${staleRecord.bundle_hash}
    promoted_at: "${staleRecord.promoted_at}"
    promoted_by: ${staleRecord.promoted_by}
    test_file_shas: [oldsha]
    red_evidence_sha: ${staleRecord.red_evidence_sha}
    green_evidence_sha: ${staleRecord.green_evidence_sha}
    prev_hash: "${genesisHash}"
  other-1:
    bundle_hash: other-bundle-hash
    promoted_at: "2026-05-25T14:00:30.000Z"
    promoted_by: local-promote
    test_file_shas: [othersha]
    red_evidence_sha: local-promote
    green_evidence_sha: othergreen
    prev_hash: "${staleHash}"
`,
    );

    const result = runPromote("pass-1", tmp);

    expect(result.status).toBe(0);
    const sidecar = parseYaml(readFileSync(join(tmp, ".facts.evidence"), "utf-8")) as {
      evidence: Record<string, EvidenceRecord>;
    };
    // other-1 is untouched by this promote, so hashing it back gives the same value it
    // was written with — the retried pass-1 must chain onto THAT, not onto its own self.
    expect(sidecar.evidence["pass-1"].prev_hash).toBe(
      hashEvidenceRecord(sidecar.evidence["other-1"]),
    );
  });

  // A2-7: a malformed `.facts.evidence` sidecar must route through fail() ("ERROR: ..." on
  // stderr, clean process.exit(1)) instead of letting a raw YAML-parser stack trace escape.
  test("malformed .facts.evidence routes through fail(), not a raw stack trace", () => {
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
    writeFileSync(join(tmp, ".facts.evidence"), "evidence: {\n  bad");

    const result = runPromote("pass-1", tmp);

    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("ERROR:");
    expect(result.stderr).not.toContain("at Object");
    expect(readFileSync(join(tmp, ".facts"), "utf-8")).toBe("");
  });

  test("errors on unknown id without mutation", () => {
    setup(tmp, "");

    const result = runPromote("nonexistent", tmp);

    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("not found");
    expect(readFileSync(join(tmp, ".facts"), "utf-8")).toBe("");
  });
});
