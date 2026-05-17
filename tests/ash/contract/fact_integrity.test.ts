import { expect, test, describe, beforeAll } from "bun:test";
import { readFileSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";

const PROJECT_ROOT = resolve(import.meta.dir, "../../../");
const FACTS_PATH = join(PROJECT_ROOT, ".facts");
const TESTS_DIR = join(PROJECT_ROOT, "tests/ash");

describe("Agentic Contract: Fact Integrity Invariants", () => {
  let factsContent = "";
  let facts: any[] = [];

  beforeAll(() => {
    factsContent = readFileSync(FACTS_PATH, "utf-8");
    // Simple line-by-line parsing of .facts (assuming specific format)
    const lines = factsContent.split("\n");
    for (const line of lines) {
      const match = line.match(/^\s*-\s*\(([^)]+)\)\s*(.*?)\s*(@spec|@implemented|@draft)/);
      if (match) {
        // Extract command from the label if present (it's often in parentheses in the check output, 
        // but in the .facts file it's part of the raw line or metadata)
        // For this invariant, we'll check if the line contains a "bun test" string
        const commandMatch = line.match(/bun test (tests\/ash\/[^\s]+)/);
        facts.push({
          id: match[1],
          label: match[2],
          status: match[3],
          command: commandMatch ? commandMatch[1] : null
        });
      }
    }
  });

  test("Every fact must have a unique ID", () => {
    const ids = facts.map(f => f.id);
    const uniqueIds = new Set(ids);
    expect(uniqueIds.size).toBe(ids.length);
  });

  test("Every fact must have a command that targets a specific .test.ts file", () => {
    for (const fact of facts) {
      if (fact.status === "@implemented" || fact.status === "@spec") {
        expect(fact.command).not.toBeNull();
        expect(fact.command).toMatch(/\.test\.ts$/);
      }
    }
  });

  test("The test file path in the command must physically exist", () => {
    for (const fact of facts) {
      if (fact.command) {
        const testFilePath = join(PROJECT_ROOT, fact.command);
        if (!existsSync(testFilePath)) {
          console.error(`Missing test file for fact ${fact.id}: ${testFilePath}`);
        }
        expect(existsSync(testFilePath)).toBe(true);
      }
    }
  });

  test("New facts must have a label > 50 characters to prevent low-fidelity stubs", () => {
    for (const fact of facts) {
      // Allow legacy facts but enforce for new ASH ones
      if (fact.id.startsWith("ash-") || fact.id.startsWith("CMD-") || fact.id.includes("-")) {
        expect(fact.label.length).toBeGreaterThan(50);
      }
    }
  });
});
