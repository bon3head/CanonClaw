import { test, expect, describe } from "bun:test";
import { parseStaging, serializeStaging, validateEntry, type StagedFact } from "../../scripts/lib/factsStaging";

describe("parseStaging", () => {
  test("parses an empty staging file (header-only)", () => {
    const content = `# Header comment\n# Schema-version: 1\n`;
    const result = parseStaging(content);
    expect(result.schemaVersion).toBe(1);
    expect(result.entries).toEqual([]);
  });

  test("parses a single staged fact", () => {
    const content = `# Schema-version: 1
- label: "Test fact"
  id: test-1
  command: "bun test tests/example.test.ts"
  tags: [spec, example]
  spec: docs/superpowers/specs/2026-05-25-example.md
  staged_at: "2026-05-25T14:00:00Z"
  chronology:
    staged_in_commit: pending
`;
    const result = parseStaging(content);
    expect(result.entries.length).toBe(1);
    expect(result.entries[0].id).toBe("test-1");
    expect(result.entries[0].tags).toEqual(["spec", "example"]);
  });

  test("rejects comma-string tags", () => {
    const content = `# Schema-version: 1
- label: "Bad fact"
  id: bad-1
  command: "noop"
  tags: "spec, example"
  spec: docs/superpowers/specs/x.md
  staged_at: "2026-05-25T14:00:00Z"
`;
    expect(() => parseStaging(content)).toThrow(/tags must be a YAML array/);
  });
});

describe("validateEntry", () => {
  const validEntry: StagedFact = {
    label: "Valid",
    id: "valid-id",
    command: "bun test tests/x.test.ts",
    tags: ["spec", "cluster"],
    spec: "docs/superpowers/specs/x.md",
    staged_at: "2026-05-25T14:00:00Z",
    chronology: { staged_in_commit: "pending" },
  };

  test("accepts a valid entry", () => {
    expect(() => validateEntry(validEntry)).not.toThrow();
  });

  test("rejects entry with 'implemented' tag", () => {
    expect(() => validateEntry({ ...validEntry, tags: ["implemented", "cluster"] }))
      .toThrow(/must not contain 'implemented'/);
  });

  test("rejects entry without 'spec' tag", () => {
    expect(() => validateEntry({ ...validEntry, tags: ["cluster"] }))
      .toThrow(/must contain 'spec'/);
  });

  test("rejects entry without spec back-reference", () => {
    const { spec, ...rest } = validEntry;
    expect(() => validateEntry(rest as StagedFact)).toThrow(/spec back-reference required/);
  });

  test("rejects non-ISO-8601 staged_at", () => {
    expect(() => validateEntry({ ...validEntry, staged_at: "yesterday" }))
      .toThrow(/staged_at must be ISO 8601/);
  });
});

describe("serializeStaging", () => {
  test("preserves the header and round-trips a single entry with chronology", () => {
    const original = `# Schema-version: 1
- label: "Round trip"
  id: rt-1
  command: "bun test tests/x.test.ts"
  tags: [spec, cluster]
  spec: docs/superpowers/specs/x.md
  staged_at: "2026-05-25T14:00:00Z"
  chronology:
    staged_in_commit: pending
`;
    const parsed = parseStaging(original);
    const serialized = serializeStaging(parsed);
    const reparsed = parseStaging(serialized);
    expect(serialized).toStartWith("# Schema-version: 1");
    expect(reparsed.entries).toEqual(parsed.entries);
    expect(reparsed.entries[0].chronology?.staged_in_commit).toBe("pending");
  });
});
