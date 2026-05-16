import { expect, test, describe } from "bun:test";
import { readFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const REPO_ROOT = "hermes-agent";

// Helper to search all python files for a pattern
function searchInDir(dir: string, patterns: string[]): string[] {
  const matches: string[] = [];
  const fullDirPath = join(REPO_ROOT, dir);
  if (!existsSync(fullDirPath)) return [];
  
  const files = readdirSync(fullDirPath);
  files.forEach(file => {
    const filePath = join(fullDirPath, file);
    if (file.endsWith(".py")) {
      const content = readFileSync(filePath, "utf-8");
      if (patterns.some(p => content.includes(p))) {
        matches.push(join(dir, file));
      }
    } else if (statSync(filePath).isDirectory()) {
        // Recursive search for subdirs
        matches.push(...searchInDir(join(dir, file), patterns));
    }
  });
  return matches;
}

describe("Hermes Deep Architectural Discovery (Wave 2)", () => {

  test("Session Branching: Logic for cloning history exists", () => {
    // HYPOTHESIS: Features like /branch or /fork require deep history copies.
    // Files to check: agent/session.py (if exists), run_agent.py, acp_adapter/session.py.
    const patterns = ["branch", "fork", "deep_copy", "clone_session"];
    const matches = searchInDir("agent", patterns).concat(searchInDir("hermes_cli", patterns));
    
    console.log("Branching Logic Matches:", matches);
    expect(matches.length).toBeGreaterThan(0);
  });

  test("Privacy Mandate: Redaction and PII masking logic exists", () => {
    // HYPOTHESIS: hermes-agent has a 'redaction ON by default' policy in v0.13.0.
    // Files to check: agent/redact.py, agent/plugin_llm.py.
    const patterns = ["redact", "mask", "PII", "sensitive"];
    const matches = searchInDir("agent", patterns);
    
    console.log("Privacy Logic Matches:", matches);
    expect(matches.length).toBeGreaterThan(0);
  });

  test("Local Sovereignty: Absence of forced telemetry / cloud analytics", () => {
    // HYPOTHESIS: Following the Antonio Stack, there should be no Segment, Mixpanel, or custom telemetry.
    // We search for forbidden patterns. This test passes if we find MINIMAL or NO matches in core logic.
    const patterns = ["segment.com", "mixpanel", "posthog", "telemetry", "analytics.track"];
    const matches = searchInDir("agent", patterns).concat(searchInDir("gateway", patterns));
    
    // We expect this to be empty or only contain comments/docs if the agent is truly local-first.
    if (matches.length > 0) {
        console.warn("Potential Telemetry Detected:", matches);
    }
    expect(matches.length).toBeLessThan(5); // Allowing for some docs/comments
  });

  test("Dynamic Skill Processing: Logic for parsing/validating skill content", () => {
    // HYPOTHESIS: agent/skill_preprocessing.py or agent/skill_utils.py handles this.
    const patterns = ["preprocess", "validate_skill", "compile_skill"];
    const matches = searchInDir("agent", patterns);
    
    console.log("Skill Processing Matches:", matches);
    expect(matches.length).toBeGreaterThan(0);
  });

  test("AST Tool Registration: How tools are extracted from python functions", () => {
    // HYPOTHESIS: model_tools.py or tools/registry.py uses AST to build the JSON schema.
    const patterns = ["ast.parse", "docstring", "get_type_hints", "FunctionDef"];
    const matches = searchInDir("", patterns); // Root files like model_tools.py
    
    console.log("AST Tool Logic Matches:", matches);
    expect(matches.length).toBeGreaterThan(0);
  });
});
