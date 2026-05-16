import { expect, test, describe } from "bun:test";
import { readFileSync, existsSync } from "node:fs";

const KB_PATH = "CLAUDE_CODE_KNOWLEDGE_BASE.md";

describe("Claude Code Knowledge Base Integrity (10-Loop Mandate)", () => {
  if (!existsSync(KB_PATH)) {
    test("Knowledge Base file exists", () => {
      expect(existsSync(KB_PATH)).toBe(true);
    });
    return;
  }

  const content = readFileSync(KB_PATH, "utf-8");

  test("contains at least 10 architectural research cycles", () => {
    const cycles = content.match(/## Cycle \d+:/g) || [];
    expect(cycles.length).toBeGreaterThanOrEqual(10);
  });

  test("verifies key architectural components", () => {
    const keySections = [
      "TUI Architecture",
      "Tool Runtime & Safety",
      "Query Engine & Agentic Loop",
      "Multi-Agent Coordination",
      "Context Management",
      "Platform Integration",
      "Plugin & Skill System",
      "Sandboxing & Isolation",
      "Startup & Initialization",
      "Telemetry & Feature Flags"
    ];
    keySections.forEach(section => {
      expect(content).toContain(section);
    });
  });
});
