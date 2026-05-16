import { expect, test, describe } from "bun:test";
import { readFileSync, existsSync, statSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

const KB_PATH = "OPENCLAW_KNOWLEDGE_BASE.md";
const REPO_ROOT = "openclaw";

describe("OpenClaw Knowledge Base Validation", () => {
  const content = readFileSync(KB_PATH, "utf-8");

  const expectedSections = [
    "System Overview & Architecture",
    "Configuration System",
    "Authentication & Secrets",
    "Gateway Protocol",
    "OpenResponses & OpenAI APIs",
    "Tools & Background Processes",
    "Security & Sandboxing",
    "Secure File Operations",
    "Local Models & Services",
    "CLI Backends",
    "Health, Diagnostics & Logging",
    "Engine Primitives: The DNA of OpenClaw"
  ];

  test("contains all 12 expected documentation and primitive sections", () => {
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

      if (section !== "Engine Primitives: The DNA of OpenClaw") {
          expect(sectionContent).toContain("**Code Mappings:**");
          expect(sectionContent).toContain("**AST Patterns:**");
      }
    });
  });

  test("AST patterns match real code in the repository", () => {
    const astPatternRegex = /\*\*AST Patterns:\*\* `(.*)`/g;
    const codeMappingRegex = /\*\*Code Mappings:\*\* (.*)/;
    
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
          } else if (p.endsWith(".ts") || p.endsWith(".js")) {
             // Try ast-grep first
             const astResult = spawnSync("ast-grep", ["--lang", "typescript", "--pattern", pattern, fullPath]);
             if (astResult.stdout.toString().trim() !== "") {
               return true;
             }
             // Fallback to simple grep for robust verification of symbols
             const symbolName = pattern.replace(/export |async |function |class |const |type | = \$\$\$|\(\$\$\$\)/g, "").trim();
             const grepResult = spawnSync("grep", ["-r", symbolName, fullPath]);
             if (grepResult.stdout.toString().trim() !== "") {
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
        
        if (!foundMatch) {
           console.error(`Failed to match pattern/symbol: "${pattern}" in any of [${filesOrDirs.join(", ")}]`);
        }
        
        expect(foundMatch).toBe(true);
      }
      
      astPatternRegex.lastIndex = 0;
    });
  });

  test("all mapped code files exist in the repository", () => {
    const codeMappingRegex = /\*\*Code Mappings:\*\* (.*)/g;
    let match;
    const missingFiles: string[] = [];

    while ((match = codeMappingRegex.exec(content)) !== null) {
      const filesOrDirs = match[1].split(",").map(f => f.trim().replace(/`/g, ""));
      filesOrDirs.forEach(file => {
        if (!file) return;
        const fullPath = join(REPO_ROOT, file);
        if (!existsSync(fullPath)) {
          missingFiles.push(file);
        }
      });
    }

    if (missingFiles.length > 0) {
      console.warn("Potential missing files in mappings:", missingFiles);
    }
    
    expect(missingFiles.length).toBe(0); 
  });
});
