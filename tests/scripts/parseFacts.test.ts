import { test, expect, describe } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseFacts } from "../../scripts/lib/parseFacts";

const FIXTURE = resolve(import.meta.dir, "fixtures/synthetic.facts");

function read(): string {
  return readFileSync(FIXTURE, "utf-8");
}

describe("parseFacts — Shape A", () => {
  test("extracts Shape A fact with id, command, and tags", () => {
    const facts = parseFacts(read(), FIXTURE);
    const f = facts.find((x) => x.id === "sa-1");
    expect(f).toBeDefined();
    expect(f!.shape).toBe("A");
    expect(f!.label).toBe("shape A fact with id and command");
    expect(f!.command).toBe("bun test tests/scripts/parseFacts.test.ts");
    expect(f!.tags).toEqual(["implemented", "safety", "bash-parser"]);
    expect(f!.section).toBe("Section A — Shape A with id");
    expect(f!.file).toBe(FIXTURE);
    expect(typeof f!.line).toBe("number");
    expect(f!.line).toBeGreaterThan(0);
  });

  test("extracts Shape A fact without id (id undefined)", () => {
    const facts = parseFacts(read(), FIXTURE);
    const f = facts.find((x) => x.label === "shape A fact without id");
    expect(f).toBeDefined();
    expect(f!.id).toBeUndefined();
    expect(f!.shape).toBe("A");
    expect(f!.tags).toEqual(["spec", "safety", "bash-parser"]);
  });

  test("extracts Shape A fact with no command (command undefined)", () => {
    const facts = parseFacts(read(), FIXTURE);
    const f = facts.find((x) => x.label === "shape A with no command (intentional, to test shape-lint)");
    expect(f).toBeDefined();
    expect(f!.shape).toBe("A");
    expect(f!.command).toBeUndefined();
    expect(f!.tags).toEqual(["implemented", "vault"]);
  });
});

describe("parseFacts — Shape B", () => {
  test("extracts Shape B prose facts and pulls @implemented into tags", () => {
    const facts = parseFacts(read(), FIXTURE);
    const f = facts.find((x) => x.label === "the system uses Ed25519 for signing");
    expect(f).toBeDefined();
    expect(f!.shape).toBe("B");
    expect(f!.tags).toContain("implemented");
    expect(f!.command).toBeUndefined();
    expect(f!.id).toBeUndefined();
  });

  test("extracts Shape B with @spec", () => {
    const facts = parseFacts(read(), FIXTURE);
    const f = facts.find((x) => x.label === "the system supports rotating signing keys");
    expect(f).toBeDefined();
    expect(f!.shape).toBe("B");
    expect(f!.tags).toContain("spec");
  });

  test("extracts Shape B with @draft", () => {
    const facts = parseFacts(read(), FIXTURE);
    const f = facts.find((x) => x.label === "this rough idea needs refinement");
    expect(f).toBeDefined();
    expect(f!.tags).toContain("draft");
  });

  test("extracts untagged Shape B prose (legacy definitional fact, no lifecycle suffix)", () => {
    const facts = parseFacts(read(), FIXTURE);
    const f = facts.find((x) => x.label === "LiteLLM runs on port 4000 as the unified model proxy");
    expect(f).toBeDefined();
    expect(f!.shape).toBe("B");
    expect(f!.tags).toEqual([]);
    expect(f!.command).toBeUndefined();
  });
});

describe("parseFacts — sections and lines", () => {
  test("assigns the right section to each fact", () => {
    const facts = parseFacts(read(), FIXTURE);
    const bySection = new Map<string, number>();
    for (const f of facts) bySection.set(f.section, (bySection.get(f.section) ?? 0) + 1);
    expect(bySection.get("Section A — Shape A with id")).toBe(1);
    expect(bySection.get("Section B — Shape A without id")).toBe(1);
    expect(bySection.get("Section C — Shape B prose")).toBe(4);
    expect(bySection.get("Section D — mixed")).toBe(2);
    expect(bySection.get("Section E — empty")).toBeUndefined();
  });

  test("Fact.line is 1-based and points at the leading `- ` line", () => {
    const facts = parseFacts(read(), FIXTURE);
    const lines = read().split(/\r?\n/);
    for (const f of facts) {
      const lineContent = lines[f.line - 1] ?? "";
      expect(lineContent.startsWith("- ")).toBe(true);
    }
  });
});

describe("parseFacts — CRLF tolerance", () => {
  test("parses identically with CRLF line endings", () => {
    const lf = read();
    const crlf = lf.replace(/\n/g, "\r\n");
    const a = parseFacts(lf, FIXTURE);
    const b = parseFacts(crlf, FIXTURE);
    expect(b.length).toBe(a.length);
    for (let i = 0; i < a.length; i++) {
      expect(b[i]!.label).toBe(a[i]!.label);
      expect(b[i]!.tags).toEqual(a[i]!.tags);
      expect(b[i]!.command).toBe(a[i]!.command);
      expect(b[i]!.line).toBe(a[i]!.line);
    }
  });
});

describe("parseFacts — empty input", () => {
  test("returns [] for empty content", () => {
    expect(parseFacts("", FIXTURE)).toEqual([]);
  });

  test("returns [] for whitespace-only content", () => {
    expect(parseFacts("\n\n  \n", FIXTURE)).toEqual([]);
  });
});

describe("parseFacts — tag deduplication and lowercasing", () => {
  test("deduplicates and lowercases tags", () => {
    const synthetic = `# Section X\n- label: dup\n  tags: [Implemented, IMPLEMENTED, safety]\n`;
    const [f] = parseFacts(synthetic, FIXTURE);
    expect(f).toBeDefined();
    expect(f!.tags).toEqual(["implemented", "safety"]);
  });
});

describe("parseFacts — real .facts smoke test", () => {
  test("parses the real .facts without throwing and finds known @implemented facts", () => {
    const realPath = resolve(import.meta.dir, "../../.facts");
    const content = readFileSync(realPath, "utf-8");
    const facts = parseFacts(content, realPath);
    expect(facts.length).toBeGreaterThan(100);
    // Known bash-parser fact (line 826 in current .facts)
    const bp = facts.find(
      (f) =>
        f.tags.includes("implemented") &&
        f.tags.includes("bash-parser") &&
        f.command === "bun test tests/ash/safety/bash-parser/corpus-integrity.test.ts",
    );
    expect(bp).toBeDefined();
    // Known bridge fact (line 866)
    const br = facts.find(
      (f) =>
        f.tags.includes("implemented") &&
        f.tags.includes("bridge") &&
        f.command === "bun test tests/ash/bridge/sidecar.test.ts",
    );
    expect(br).toBeDefined();
  });
});
