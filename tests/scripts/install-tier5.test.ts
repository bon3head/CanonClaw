import { test, expect, describe } from "bun:test";
import { tier5SmokeChecks, tier5RequiredFiles } from "../../scripts/install-tier5";

describe("install-tier5 contract", () => {
  test("smoke checks include the real Phase 5/6 lint gates with name+command", () => {
    const checks = tier5SmokeChecks();
    expect(checks.length).toBeGreaterThan(0);
    const cmds = checks.map((c) => c.command);
    expect(cmds).toContain("bun run spec:lint");
    expect(cmds).toContain("bun run test-quality:lint");
    for (const c of checks) {
      expect(c.name).toBeTruthy();
      expect(c.command).toBeTruthy();
    }
  });

  test("required files include the Phase 7 bot + workflow and the Layer-3 keel hook", () => {
    const files = tier5RequiredFiles();
    expect(files).toContain("scripts/ci-promote-facts.ts");
    expect(files).toContain(".github/workflows/promote-facts.yml");
    expect(files).toContain(".claude/hooks/protect-facts.sh");
  });
});
