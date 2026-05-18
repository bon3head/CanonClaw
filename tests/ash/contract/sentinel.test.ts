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

// ===========================================================================
// FIX 1: CRLF coercion test
// ===========================================================================

describe("Sentinel CRLF handling (FIX 1)", () => {
  test("enforce() on a CRLF .facts file correctly reverts the invalid fact and parses the file cleanly", () => {
    // Build a .facts fixture with CRLF line endings.
    // One entry is valid (has a vault), one is invalid (no vault).
    const dir = mkdtempSync(join(tmpdir(), "sentinel-crlf-"));
    const vaultDir = join(dir, "vault");
    mkdirSync(vaultDir);

    // Build CRLF version of .facts manually
    const lfContent = [
      "- label: fact crlf-keep",
      "  id: crlf-keep",
      "  command: bun test",
      "  tags: [implemented]",
      "- label: fact crlf-revert",
      "  id: crlf-revert",
      "  command: bun test",
      "  tags: [implemented]",
    ].join("\r\n") + "\r\n";

    const factsPath = join(dir, ".facts");
    writeFileSync(factsPath, lfContent, "utf-8");

    // Write valid vault for crlf-keep only; crlf-revert has no vault
    writeFileSync(
      join(vaultDir, "crlf-keep.md"),
      buildValidVaultContent("crlf-keep", "crlf keep fact"),
      "utf-8",
    );

    const sentinel = new Sentinel(factsPath, vaultDir);
    const result = sentinel.enforce();

    // The invalid fact should be reverted
    expect(result.revertedFacts).toContain("crlf-revert");
    expect(result.revertedFacts).not.toContain("crlf-keep");
    expect(result.errors.length).toBe(1);
    expect(result.errors[0].factId).toBe("crlf-revert");

    // The file was written back. It should contain 'spec' for crlf-revert.
    const written = readFileSync(factsPath, "utf-8");
    expect(written).toContain("tags: [spec]");
    // The reverted fact's line should now say spec, not implemented
    expect(written).not.toMatch(/id: crlf-revert[\s\S]*?tags: \[implemented\]/);

    // The kept fact (crlf-keep) must still say implemented
    expect(written).toMatch(/id: crlf-keep[\s\S]*?tags: \[implemented\]/);
  });
});

// ===========================================================================
// FIX 2: Path traversal guard test
// ===========================================================================

describe("Sentinel path traversal guard (FIX 2)", () => {
  test("a fact whose id contains '..' appears in errors and revertedFacts without reading outside vaultDir", () => {
    const dir = mkdtempSync(join(tmpdir(), "sentinel-traversal-"));
    const vaultDir = join(dir, "vault");
    mkdirSync(vaultDir);

    // Write a .facts file with an id that contains '..'
    const factsContent = [
      "- label: evil fact",
      "  id: ../outside-vault",
      "  command: bun test",
      "  tags: [implemented]",
    ].join("\n") + "\n";

    const factsPath = join(dir, ".facts");
    writeFileSync(factsPath, factsContent, "utf-8");

    // Write a file OUTSIDE the vault dir that could be read if path traversal is allowed
    writeFileSync(join(dir, "outside-vault.md"), buildValidVaultContent("outside", "outside"), "utf-8");

    const sentinel = new Sentinel(factsPath, vaultDir);
    const result = sentinel.enforce();

    // The traversal fact should be in errors (illegal id)
    expect(result.errors.length).toBe(1);
    expect(result.errors[0].factId).toBe("../outside-vault");
    expect(result.errors[0].reason).toMatch(/illegal factId|path separator/i);

    // And it should appear in revertedFacts (fail-closed)
    expect(result.revertedFacts).toContain("../outside-vault");
  });

  test("a fact whose id contains '/' appears in errors and revertedFacts", () => {
    const dir = mkdtempSync(join(tmpdir(), "sentinel-traversal2-"));
    const vaultDir = join(dir, "vault");
    mkdirSync(vaultDir);

    const factsContent = [
      "- label: slash fact",
      "  id: sub/dir/fact",
      "  command: bun test",
      "  tags: [implemented]",
    ].join("\n") + "\n";

    const factsPath = join(dir, ".facts");
    writeFileSync(factsPath, factsContent, "utf-8");

    const sentinel = new Sentinel(factsPath, vaultDir);
    const result = sentinel.enforce();

    expect(result.errors.length).toBe(1);
    expect(result.errors[0].factId).toBe("sub/dir/fact");
    expect(result.errors[0].reason).toMatch(/illegal factId|path separator/i);
    expect(result.revertedFacts).toContain("sub/dir/fact");
  });

  test("a fact whose id contains backslash appears in errors and revertedFacts", () => {
    const dir = mkdtempSync(join(tmpdir(), "sentinel-traversal3-"));
    const vaultDir = join(dir, "vault");
    mkdirSync(vaultDir);

    const factsContent = [
      "- label: backslash fact",
      "  id: sub\\dir\\fact",
      "  command: bun test",
      "  tags: [implemented]",
    ].join("\n") + "\n";

    const factsPath = join(dir, ".facts");
    writeFileSync(factsPath, factsContent, "utf-8");

    const sentinel = new Sentinel(factsPath, vaultDir);
    const result = sentinel.enforce();

    expect(result.errors.length).toBe(1);
    expect(result.errors[0].factId).toBe("sub\\dir\\fact");
    expect(result.errors[0].reason).toMatch(/illegal factId|path separator/i);
    expect(result.revertedFacts).toContain("sub\\dir\\fact");
  });

  test("scan() also guards against path traversal (read-only path)", () => {
    const dir = mkdtempSync(join(tmpdir(), "sentinel-traversal-scan-"));
    const vaultDir = join(dir, "vault");
    mkdirSync(vaultDir);

    const factsContent = [
      "- label: evil scan fact",
      "  id: ../outside",
      "  command: bun test",
      "  tags: [implemented]",
    ].join("\n") + "\n";

    const factsPath = join(dir, ".facts");
    writeFileSync(factsPath, factsContent, "utf-8");
    writeFileSync(join(dir, "outside.md"), buildValidVaultContent("outside", "outside"), "utf-8");

    const sentinel = new Sentinel(factsPath, vaultDir);
    const result = sentinel.scan();

    expect(result.errors.length).toBe(1);
    expect(result.errors[0].reason).toMatch(/illegal factId|path separator/i);
    // scan() must NOT write the file
    const afterBytes = readFileSync(factsPath);
    const originalBytes = Buffer.from(factsContent, "utf-8");
    expect(Buffer.compare(afterBytes, originalBytes)).toBe(0);
  });
});

// ===========================================================================
// FIX 3: global replace regression test
// ===========================================================================

describe("Sentinel global implemented→spec replace (FIX 3)", () => {
  test("rewriteTagsLine replaces ALL occurrences of 'implemented' in a tags line", () => {
    // We test this by crafting a .facts fixture where the tags line has
    // 'implemented' appearing twice (unusual but defensive).
    const dir = mkdtempSync(join(tmpdir(), "sentinel-global-replace-"));
    const vaultDir = join(dir, "vault");
    mkdirSync(vaultDir);

    // Manually craft a .facts entry where the tags line mentions 'implemented' twice
    const factsContent = [
      "- label: double impl fact",
      "  id: double-impl",
      "  command: bun test",
      "  tags: [implemented, implemented-extra]",
      // ^ 'implemented' appears once as a standalone tag; 'implemented-extra' also contains it as a prefix
      // A more precise test: use a line where the word boundary would leave one behind
    ].join("\n") + "\n";

    // Actually test with TWO standalone 'implemented' tags — the non-global bug leaves one behind
    const factsContent2 = [
      "- label: double impl fact",
      "  id: double-impl",
      "  command: bun test",
      "  tags: [implemented, implemented]",
    ].join("\n") + "\n";

    const factsPath = join(dir, ".facts");
    writeFileSync(factsPath, factsContent2, "utf-8");

    const sentinel = new Sentinel(factsPath, vaultDir);
    const result = sentinel.enforce();

    expect(result.revertedFacts).toContain("double-impl");

    const written = readFileSync(factsPath, "utf-8");
    // After global replace, neither occurrence of 'implemented' (as a word) remains
    expect(written).toMatch(/tags: \[spec, spec\]/);
    expect(written).not.toMatch(/\bimplemented\b/);
  });
});
