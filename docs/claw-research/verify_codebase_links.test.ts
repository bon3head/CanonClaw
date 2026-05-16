import { expect, test, describe } from "bun:test";
import { readFileSync, existsSync } from "node:fs";

describe("Codebase Link Validation", () => {
  const specPath = "../MASTER_SPEC.md";
  const researchPath = "../MASTER_SPEC_RESEARCH.md";

  test("MASTER_SPEC.md exists", () => {
    expect(existsSync(specPath)).toBe(true);
  });

  test("MASTER_SPEC_RESEARCH.md exists", () => {
    expect(existsSync(researchPath)).toBe(true);
  });

  test("Spec references specific Hermes codebase files", () => {
    const specContent = readFileSync(specPath, "utf-8");
    const researchContent = readFileSync(researchPath, "utf-8");
    const combined = specContent + researchContent;
    
    // e.g., delegate_tool.py or tools/delegate_tool.py
    expect(combined).toMatch(/hermes-agent.*delegate_tool\.py/i);
  });

  test("Spec references specific OpenClaw codebase files", () => {
    const specContent = readFileSync(specPath, "utf-8");
    const researchContent = readFileSync(researchPath, "utf-8");
    const combined = specContent + researchContent;
    
    // e.g., src/gateway/server.impl.ts or src/config/io.ts
    expect(combined).toMatch(/openclaw.*src\/gateway\/server\.impl\.ts/i);
  });

  test("Spec references specific Claude codebase files", () => {
    const specContent = readFileSync(specPath, "utf-8");
    const researchContent = readFileSync(researchPath, "utf-8");
    const combined = specContent + researchContent;
    
    // e.g., core/runtime/event_loop.ts
    expect(combined).toMatch(/claude-code.*core\/runtime\/event_loop\.ts/i);
  });
});
