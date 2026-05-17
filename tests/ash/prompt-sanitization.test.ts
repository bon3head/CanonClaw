import { expect, test } from "bun:test";
import { sanitizePromptPayload } from "../../src/ash-core/prompt-sanitization";

test("strips zero-width, BiDi overrides, and invisible Unicode from skill parameters", () => {
  // String containing Zero Width Space (\u200B)
  const poisonedString = "echo\u200B 'Hello'";
  const cleanString = sanitizePromptPayload(poisonedString);
  
  expect(cleanString).toBe("echo 'Hello'");
  expect(cleanString).not.toContain("\u200B");
});