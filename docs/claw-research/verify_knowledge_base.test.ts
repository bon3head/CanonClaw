import { expect, test, describe } from "bun:test";
import { readFileSync, existsSync, statSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

const KB_PATH = "HERMES_KNOWLEDGE_BASE.md";
const REPO_ROOT = "hermes-agent";

describe("Hermes Knowledge Base Validation", () => {
  const content = readFileSync(KB_PATH, "utf-8");

  const expectedSections = [
    "System Architecture",
    "Agent Loop",
    "Prompt Assembly",
    "Context Compression & Caching",
    "Gateway Internals",
    "Session Storage",
    "Provider Runtime",
    "Programmatic Integration",
    "Tools Runtime",
    "Privacy & Redaction",
    "Cron Internals",
    "Trajectory Format",
    "Autonomous Self-Evolution (The Curator)",
    "Engine Primitives: The DNA of Hermes"
  ];

  test("contains all expected documentation and primitive sections", () => {
    expectedSections.forEach(section => {
      expect(content).toContain(section);
    });
  });

  test("each section has appropriate mapping and AST patterns", () => {
    expectedSections.forEach((section, index) => {
      const sectionStart = content.indexOf(section);
      const nextSectionHeader = `## ${index + 2}.`;
      const sectionEnd = content.indexOf(nextSectionHeader);
      const sectionContent = sectionEnd === -1 ? content.slice(sectionStart) : content.slice(sectionStart, sectionEnd);

      if (section !== "Engine Primitives: The DNA of Hermes") {
          expect(sectionContent).toContain("**Code Mappings:**");
          expect(sectionContent).toContain("**AST Patterns:**");
      }
    });
  });

  test("AST patterns match real code in the repository", () => {
    const astPatternRegex = /\*\*AST Patterns:\*\* `(.*)`/g;
    const codeMappingRegex = /\*\*Code Mappings:\*\* (.*)/;
    
    // We split by section to match pattern to file
    const sections = content.split("---");
    
    sections.forEach(section => {
      const patternMatch = astPatternRegex.exec(section);
      const mappingMatch = codeMappingRegex.exec(section);
      
      if (patternMatch && mappingMatch) {
        const pattern = patternMatch[1];
        const filesOrDirs = mappingMatch[1].split(",").map(f => f.trim().replace(/`/g, ""));
        
        let foundMatch = false;
        const checkPath = (p: string) => {
          const fullPath = join(REPO_ROOT, p);
          if (!existsSync(fullPath)) return false;
          
          if (statSync(fullPath).isDirectory()) {
            const items = readdirSync(fullPath);
            for (const item of items) {
              if (checkPath(join(p, item))) return true;
            }
          } else if (p.endsWith(".py")) {
             const result = spawnSync("ast-grep", ["--lang", "python", "--pattern", pattern, fullPath]);
             if (result.stdout.toString().trim() !== "") {
               return true;
             }
          }
          return false;
        };

        for (const p of filesOrDirs) {
          if (checkPath(p)) {
            foundMatch = true;
            break;
          }
        }
        
        if (!foundMatch && pattern !== "PRAGMA journal_mode = WAL") {
           console.error(`Failed to match AST pattern: "${pattern}" in any of [${filesOrDirs.join(", ")}]`);
        }
        
        // Some sections might have multiple patterns or complex mappings, 
        // but for high-fidelity we want at least one match for the core pattern.
        // SQL pattern is a special case.
        if (pattern !== "PRAGMA journal_mode = WAL") {
           expect(foundMatch).toBe(true);
        }
      }
      
      // Reset regex state
      astPatternRegex.lastIndex = 0;
    });
  });
});
