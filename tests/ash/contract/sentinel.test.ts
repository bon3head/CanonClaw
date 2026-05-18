/**
 * sentinel.test.ts — RED-then-GREEN TDD suite for Sentinel
 *
 * Tests use mkdtempSync for isolated temp fixtures. The real repo-root
 * .facts file is NEVER touched by these tests.
 */
import { expect, test, describe, beforeEach } from "bun:test";
import { mkdtempSync, writeFileSync, readFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Sentinel } from "../../../src/ash-core/contract/sentinel";

// ---------------------------------------------------------------------------
// Vault fixture builder — hand-composed ≥1024-byte valid vault string.
// Matches the schema expected by parseVaultFile in vault-parser.ts.
// ---------------------------------------------------------------------------
function buildValidVaultContent(id: string, label: string): string {
  const padding = "x".repeat(200);
  return [
    "---",
    `id: ${id}`,
    "status: implemented",
    "last_verified: 2026-05-18T00:00:00Z",
    "verification_token: aaabbbccc000111222333444555666777888999aaaaabbbbccccddddeeeeffff",
    "---",
    `# Fact ${id}: ${label}`,
    "",
    "## Mandate",
    `This is the mandate section for ${id}. ${padding}`,
    "",
    "## Pillar 1: TDD Proof",
    "```text",
    `bun test result for ${id}: 1 pass, 0 fail. ${padding}`,
    "```",
    "",
    "## Pillar 2: Adversarial Audit",
    `No adversarial findings for ${id}. ${padding}`,
    "",
    "## Pillar 3: Verification History",
    `Verified on 2026-05-18 by reviewer. Token: aaabbbccc. ${padding}`,
    "",
  ].join("\n");
}

// ---------------------------------------------------------------------------
// .facts fixture builder — creates minimal .facts content with entries that
// have id fields (vault-trackable) and entries without id fields (plain lines).
// ---------------------------------------------------------------------------
function buildFactsContent(entries: Array<{
  label: string;
  id: string;
  tags: string[];
}>): string {
  return entries.map(e =>
    [
      `- label: ${e.label}`,
      `  id: ${e.id}`,
      `  command: bun test tests/ash/${e.id}.test.ts`,
      `  tags: [${e.tags.join(", ")}]`,
    ].join("\n")
  ).join("\n") + "\n";
}

// ---------------------------------------------------------------------------
// Fixture setup helper
// ---------------------------------------------------------------------------
function makeFixture(entries: Array<{
  label: string;
  id: string;
  tags: string[];
  validVault?: boolean;  // true = write a valid vault file; false/absent = no vault file
  invalidVault?: boolean; // true = write a tiny (invalid) vault file
}>): { factsPath: string; vaultDir: string } {
  const dir = mkdtempSync(join(tmpdir(), "sentinel-test-"));
  const vaultDir = join(dir, "vault");
  mkdirSync(vaultDir);

  const factsContent = buildFactsContent(entries);
  const factsPath = join(dir, ".facts");
  writeFileSync(factsPath, factsContent, "utf-8");

  for (const e of entries) {
    if (e.validVault) {
      const content = buildValidVaultContent(e.id, e.label);
      writeFileSync(join(vaultDir, `${e.id}.md`), content, "utf-8");
    } else if (e.invalidVault) {
      // < 1024 bytes — will fail parseVaultFile
      writeFileSync(join(vaultDir, `${e.id}.md`), "too short", "utf-8");
    }
    // else: no vault file written
  }

  return { factsPath, vaultDir };
}

// ===========================================================================
// TESTS
// ===========================================================================

describe("Sentinel.scan()", () => {
  test("returns correct totalFacts, implementedFacts, validatedFacts for a mixed fixture", () => {
    const { factsPath, vaultDir } = makeFixture([
      { label: "fact alpha", id: "alpha", tags: ["spec"] },
      { label: "fact beta",  id: "beta",  tags: ["implemented"], validVault: true },
      { label: "fact gamma", id: "gamma", tags: ["implemented"] }, // missing vault
      { label: "fact delta", id: "delta", tags: ["implemented"], invalidVault: true },
    ]);

    const sentinel = new Sentinel(factsPath, vaultDir);
    const result = sentinel.scan();

    expect(result.totalFacts).toBe(4);
    expect(result.implementedFacts).toBe(3);    // beta, gamma, delta
    expect(result.validatedFacts).toBe(1);       // only beta
    expect(result.revertedFacts).toEqual(["gamma", "delta"]);
    expect(result.errors.length).toBe(2);
    expect(result.errors.map(e => e.factId).sort()).toEqual(["delta", "gamma"]);
  });

  test("scan() does NOT modify the .facts file", () => {
    const { factsPath, vaultDir } = makeFixture([
      { label: "fact one",   id: "one",   tags: ["implemented"] },
      { label: "fact two",   id: "two",   tags: ["spec"] },
    ]);

    const beforeBytes = readFileSync(factsPath);
    const sentinel = new Sentinel(factsPath, vaultDir);
    sentinel.scan();
    const afterBytes = readFileSync(factsPath);

    expect(Buffer.compare(beforeBytes, afterBytes)).toBe(0);
  });

  test("scan() returns empty results for a facts file with no implemented entries", () => {
    const { factsPath, vaultDir } = makeFixture([
      { label: "fact a", id: "a", tags: ["spec"] },
      { label: "fact b", id: "b", tags: ["gate", "spec"] },
    ]);

    const sentinel = new Sentinel(factsPath, vaultDir);
    const result = sentinel.scan();

    expect(result.totalFacts).toBe(2);
    expect(result.implementedFacts).toBe(0);
    expect(result.validatedFacts).toBe(0);
    expect(result.revertedFacts).toEqual([]);
    expect(result.errors).toEqual([]);
  });

  test("scan() counts multi-tag implemented entries correctly", () => {
    const { factsPath, vaultDir } = makeFixture([
      { label: "fact m1", id: "m1", tags: ["implemented", "e2e", "stability"], validVault: true },
      { label: "fact m2", id: "m2", tags: ["gate", "spec"] },
    ]);

    const sentinel = new Sentinel(factsPath, vaultDir);
    const result = sentinel.scan();

    expect(result.totalFacts).toBe(2);
    expect(result.implementedFacts).toBe(1);
    expect(result.validatedFacts).toBe(1);
    expect(result.revertedFacts).toEqual([]);
  });
});

describe("Sentinel.enforce()", () => {
  test("reverts an implemented fact with a MISSING vault file to spec", () => {
    const { factsPath, vaultDir } = makeFixture([
      { label: "fact foo", id: "foo", tags: ["implemented"] }, // no vault
    ]);

    const sentinel = new Sentinel(factsPath, vaultDir);
    const result = sentinel.enforce();

    expect(result.revertedFacts).toContain("foo");

    const newContent = readFileSync(factsPath, "utf-8");
    // The tags line for foo must now say spec, not implemented
    expect(newContent).toContain("tags: [spec]");
    expect(newContent).not.toContain("tags: [implemented]");
  });

  test("reverts an implemented fact whose vault file FAILS parseVaultFile (< 1024 bytes)", () => {
    const { factsPath, vaultDir } = makeFixture([
      { label: "fact bar", id: "bar", tags: ["implemented"], invalidVault: true },
    ]);

    const sentinel = new Sentinel(factsPath, vaultDir);
    const result = sentinel.enforce();

    expect(result.revertedFacts).toContain("bar");
    const newContent = readFileSync(factsPath, "utf-8");
    expect(newContent).toContain("tags: [spec]");
    expect(newContent).not.toContain("tags: [implemented]");
  });

  test("does NOT touch an implemented fact that has a valid vault file", () => {
    const { factsPath, vaultDir } = makeFixture([
      { label: "fact good", id: "good", tags: ["implemented"], validVault: true },
    ]);

    const originalContent = readFileSync(factsPath, "utf-8");
    const sentinel = new Sentinel(factsPath, vaultDir);
    const result = sentinel.enforce();

    expect(result.revertedFacts).toEqual([]);
    expect(result.validatedFacts).toBe(1);
    const newContent = readFileSync(factsPath, "utf-8");
    expect(newContent).toBe(originalContent);
  });

  test("does NOT touch facts already at spec status", () => {
    const { factsPath, vaultDir } = makeFixture([
      { label: "fact already-spec", id: "aspec", tags: ["spec"] },
    ]);

    const originalContent = readFileSync(factsPath, "utf-8");
    const sentinel = new Sentinel(factsPath, vaultDir);
    const result = sentinel.enforce();

    expect(result.revertedFacts).toEqual([]);
    const newContent = readFileSync(factsPath, "utf-8");
    expect(newContent).toBe(originalContent);
  });

  test("preserves non-reverted entries and only changes the tags line of reverted facts", () => {
    const { factsPath, vaultDir } = makeFixture([
      { label: "fact keep",   id: "keep",   tags: ["implemented"], validVault: true },
      { label: "fact revert", id: "revert", tags: ["implemented"] }, // missing vault
      { label: "fact spec",   id: "specone", tags: ["spec"] },
    ]);

    const sentinel = new Sentinel(factsPath, vaultDir);
    const result = sentinel.enforce();

    expect(result.revertedFacts).toEqual(["revert"]);
    const newContent = readFileSync(factsPath, "utf-8");

    // 'keep' entry still has implemented
    expect(newContent).toMatch(/id: keep[\s\S]*?tags: \[implemented\]/);
    // 'revert' entry now has spec
    expect(newContent).toMatch(/id: revert[\s\S]*?tags: \[spec\]/);
    // 'specone' entry still has spec
    expect(newContent).toMatch(/id: specone[\s\S]*?tags: \[spec\]/);
  });

  test("preserve multi-tag order: only 'implemented' is replaced with 'spec' in multi-tag entries", () => {
    const { factsPath, vaultDir } = makeFixture([
      { label: "fact multi", id: "multi", tags: ["implemented", "e2e", "stability"] }, // no vault
    ]);

    const sentinel = new Sentinel(factsPath, vaultDir);
    const result = sentinel.enforce();

    expect(result.revertedFacts).toContain("multi");
    const newContent = readFileSync(factsPath, "utf-8");
    // implemented replaced with spec, other tags preserved
    expect(newContent).toContain("tags: [spec, e2e, stability]");
    expect(newContent).not.toContain("tags: [implemented, e2e, stability]");
  });

  test("enforce() is idempotent — running it twice reverts nothing the second time", () => {
    const { factsPath, vaultDir } = makeFixture([
      { label: "fact idm", id: "idm", tags: ["implemented"] }, // missing vault
    ]);

    const sentinel1 = new Sentinel(factsPath, vaultDir);
    const result1 = sentinel1.enforce();
    expect(result1.revertedFacts).toContain("idm");

    const contentAfterFirst = readFileSync(factsPath, "utf-8");

    const sentinel2 = new Sentinel(factsPath, vaultDir);
    const result2 = sentinel2.enforce();
    expect(result2.revertedFacts).toEqual([]);

    const contentAfterSecond = readFileSync(factsPath, "utf-8");
    expect(contentAfterSecond).toBe(contentAfterFirst);
  });

  test("errors list is populated with reason for each invalid implemented fact", () => {
    const { factsPath, vaultDir } = makeFixture([
      { label: "fact err1", id: "err1", tags: ["implemented"] },              // missing vault
      { label: "fact err2", id: "err2", tags: ["implemented"], invalidVault: true }, // bad vault
    ]);

    const sentinel = new Sentinel(factsPath, vaultDir);
    const result = sentinel.enforce();

    expect(result.errors.length).toBe(2);
    const ids = result.errors.map(e => e.factId).sort();
    expect(ids).toEqual(["err1", "err2"]);
    for (const err of result.errors) {
      expect(typeof err.reason).toBe("string");
      expect(err.reason.length).toBeGreaterThan(0);
    }
  });
});
