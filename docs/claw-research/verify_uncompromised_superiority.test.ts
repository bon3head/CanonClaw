import { expect, test, describe } from "bun:test";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const COMPETITORS = [
  { 
    name: "Hermes", 
    path: "HERMES_KNOWLEDGE_BASE.md", 
    minSections: 50,
    minFlaws: 10,
    minSuperiorFixes: 10
  },
  { 
    name: "OpenClaw", 
    path: "OPENCLAW_KNOWLEDGE_BASE.md", 
    minSections: 50,
    minFlaws: 10,
    minSuperiorFixes: 10
  },
  { 
    name: "Claude Code", 
    path: "CLAUDE_CODE_KNOWLEDGE_BASE.md", 
    minSections: 50,
    minFlaws: 10,
    minSuperiorFixes: 10
  }
];

describe("Categorical Superiority Obligation (Antonio Stack Mandate)", () => {
  COMPETITORS.forEach(fw => {
    const exists = existsSync(fw.path);
    
    test(`${fw.name} Knowledge Base exists`, () => {
      expect(exists).toBe(true);
    });

    if (!exists) return;

    const content = readFileSync(fw.path, "utf-8");
    const sections = (content.match(/^## /gm) || []).length;
    const wordCount = content.split(/\s+/).length;
    const avgWords = sections > 0 ? wordCount / sections : 0;
    const flaws = (content.match(/Flaw:|Pain Point:/g) || []).length;
    const fixes = (content.match(/Antonio Stack Fix:|Superior Synthesis:/g) || []).length;

    test(`${fw.name} Research Depth: ${sections}/${fw.minSections} sections`, () => {
      console.log(`[MASTER CONTRACT] ${fw.name} Depth: ${sections}/${fw.minSections}`);
      expect(sections).toBeGreaterThanOrEqual(fw.minSections);
    });

    test(`${fw.name} Elaboration Quality: ${avgWords.toFixed(0)}/200 words per section`, () => {
      console.log(`[MASTER CONTRACT] ${fw.name} Elaboration: ${avgWords.toFixed(0)} avg words`);
      expect(avgWords).toBeGreaterThanOrEqual(200);
    });

    test(`${fw.name} Empirical Flaw Mapping: ${flaws}/${fw.minFlaws} identified`, () => {
      console.log(`[MASTER CONTRACT] ${fw.name} Flaws: ${flaws}/${fw.minFlaws}`);
      expect(flaws).toBeGreaterThanOrEqual(fw.minFlaws);
    });

    test(`${fw.name} Superior Synthesis Fixes: ${fixes}/${fw.minSuperiorFixes} proposed`, () => {
      console.log(`[MASTER CONTRACT] ${fw.name} Fixes: ${fixes}/${fw.minSuperiorFixes}`);
      expect(fixes).toBeGreaterThanOrEqual(fw.minSuperiorFixes);
    });
  });

  test("Independent Agent Categorical Verification", () => {
    // This file MUST be created by an external process/user to pass.
    // It represents the final audit gate of the Sovereign Edition contract.
    const verificationPath = ".independent_audit_verified";
    const verified = existsSync(verificationPath);
    
    if (!verified) {
        console.error("[CRITICAL] Independent Agent Verification NOT FOUND. Research MUST continue.");
    }
    expect(verified).toBe(true);
  });
});
