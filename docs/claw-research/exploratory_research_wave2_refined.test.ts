import { expect, test, describe } from "bun:test";
import { readFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const REPO_ROOT = "hermes-agent";

// Fixed helper to search all python files for a pattern
function searchInDir(dir: string, patterns: string[]): string[] {
  const matches: string[] = [];
  const fullDirPath = join(REPO_ROOT, dir);
  if (!existsSync(fullDirPath)) return [];
  if (!statSync(fullDirPath).isDirectory()) return [];
  
  const files = readdirSync(fullDirPath);
  files.forEach(file => {
    const filePath = join(fullDirPath, file);
    const relativeFilePath = join(dir, file);
    const stats = statSync(filePath);
    
    if (stats.isDirectory()) {
        matches.push(...searchInDir(relativeFilePath, patterns));
    } else if (file.endsWith(".py")) {
      const content = readFileSync(filePath, "utf-8");
      if (patterns.some(p => content.includes(p))) {
        matches.push(relativeFilePath);
      }
    }
  });
  return matches;
}

describe("Hermes Deep Architectural Discovery (Wave 2 Refined)", () => {

  test("Session Branching: Logic for cloning history exists", () => {
    const patterns = ["branch", "fork", "deep_copy", "clone_session"];
    const matches = searchInDir("agent", patterns).concat(searchInDir("hermes_cli", patterns));
    console.log("Branching Logic Matches:", matches);
    expect(matches.length).toBeGreaterThan(0);
    // Specifically check for history cloning in kanban or memory
    const criticalMatches = matches.filter(m => m.includes("kanban") || m.includes("memory"));
    expect(criticalMatches.length).toBeGreaterThan(0);
  });

  test("Privacy Mandate: Redaction and PII masking logic exists", () => {
    const patterns = ["redact", "mask", "PII", "sensitive"];
    const matches = searchInDir("agent", patterns);
    console.log("Privacy Logic Matches:", matches);
    expect(matches.length).toBeGreaterThan(0);
    expect(matches).toContain("agent/redact.py");
  });

  test("Local Sovereignty: Absence of forced telemetry / cloud analytics", () => {
    // Narrowing search to see what the "Potential Telemetry" hits were
    const patterns = ["segment.com", "mixpanel", "posthog", "analytics.track"];
    const matches = searchInDir("agent", patterns).concat(searchInDir("gateway", patterns));
    
    if (matches.length > 0) {
        console.warn("Potential Telemetry Detected in:", matches);
    }
    // High-fidelity requirement: no real tracking
    expect(matches.length).toBe(0); 
  });

  test("AST Tool Registration: How tools are extracted from python functions", () => {
    // Specifically check model_tools.py
    const fullPath = join(REPO_ROOT, "model_tools.py");
    expect(existsSync(fullPath)).toBe(true);
    const content = readFileSync(fullPath, "utf-8");
    expect(content).toContain("ast.parse");
    expect(content).toContain("docstring");
    expect(content).toContain("FunctionDef");
  });

  test("Curator Internals: Understanding what curator.py does", () => {
    // Curator was flagged for potential telemetry keywords (maybe 'telemetry' or 'analytics' was a false positive)
    const fullPath = join(REPO_ROOT, "agent/curator.py");
    expect(existsSync(fullPath)).toBe(true);
    const content = readFileSync(fullPath, "utf-8");
    // Check if it's actually just a model evaluation or training data curator
    expect(content).toContain("curate");
    expect(content).toContain("trajectory");
  });
});
