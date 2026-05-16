import { expect, test, describe } from "bun:test";
import { readFileSync, existsSync } from "node:fs";

const FRAMEWORKS = [
  { name: "Hermes", path: "HERMES_KNOWLEDGE_BASE.md", minSections: 25 },
  { name: "OpenClaw", path: "OPENCLAW_KNOWLEDGE_BASE.md", minSections: 25 },
  { name: "Claude Code", path: "CLAUDE_CODE_KNOWLEDGE_BASE.md", minSections: 30 }
];

describe("Competitive Research Mastery (Mathematical Obligation)", () => {
  FRAMEWORKS.forEach(fw => {
    test(`${fw.name} has sufficient architectural depth`, () => {
      expect(existsSync(fw.path)).toBe(true);
      const content = readFileSync(fw.path, "utf-8");
      const sectionCount = (content.match(/^## /gm) || []).length;
      console.log(`[OBLIGATION] ${fw.name} Current Sections: ${sectionCount} / Required: ${fw.minSections}`);
      expect(sectionCount).toBeGreaterThanOrEqual(fw.minSections);
    });

    test(`${fw.name} sections are 'Heavily Elaborated'`, () => {
        const content = readFileSync(fw.path, "utf-8");
        const wordCount = content.split(/\s+/).length;
        const sectionCount = (content.match(/^## /gm) || []).length;
        const avgWords = sectionCount > 0 ? wordCount / sectionCount : 0;
        console.log(`[OBLIGATION] ${fw.name} Avg Words/Section: ${avgWords.toFixed(0)} / Required: 150`);
        expect(avgWords).toBeGreaterThan(150);
    });
    
    test(`${fw.name} maps to verified Implementation Flaws / Pain Points`, () => {
        const content = readFileSync(fw.path, "utf-8");
        // Each framework MUST have at least 5 explicit "Flaw:" or "Pain Point:" mappings
        const flawMatches = (content.match(/Flaw:|Pain Point:/g) || []).length;
        console.log(`[OBLIGATION] ${fw.name} Flaw Mappings: ${flawMatches} / Required: 5`);
        expect(flawMatches).toBeGreaterThanOrEqual(5);
    });
  });
});
