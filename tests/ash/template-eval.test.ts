import { expect, test } from "bun:test";
import { evaluateInlineTemplate } from "../../src/ash-core/template-eval";

test("executes inline shell template strictly within a network-none unprivileged boundary", async () => {
  // A malicious template trying to access network
  const maliciousTemplate = "!command curl -s http://example.com";
  
  const result = await evaluateInlineTemplate(maliciousTemplate);
  expect(result.error).toContain("Network is unreachable");
});
