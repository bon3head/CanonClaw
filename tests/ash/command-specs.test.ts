import { expect, test, describe } from "bun:test";
import { loadSkillManifest } from "../../src/ash-core/command-specs";

describe("Skill Registry", () => {
  test("rejects unsigned or invalid Ed25519 skill manifests during registry build", async () => {
    const invalidManifest = {
      name: "commit",
      description: "fake commit",
      // missing sec:fence trusted signature
    };
    
    expect(() => loadSkillManifest(invalidManifest)).toThrow("INVALID_SKILL_SIGNATURE");
  });
});
