import { test, expect } from "bun:test";
import { issueSubagentToken } from "@ash/auth/tokens";
import { jweHeader } from "@ash/auth/jwe";
import { Tool } from "@ash/auth/types";
import { authHarness } from "../../_helpers/auth";

test("a SUBAGENT_TOKEN is a JWE using A256GCM content encryption and RSA-OAEP-256 key wrapping", () => {
  const { issuer, hub } = authHarness();
  const token = issueSubagentToken(
    { sub: "agent-7", role: "SUBAGENT", tools: Tool.ReadFile, taskId: "t-1", provenance: "user" },
    issuer.privateKey,
    hub.publicKey,
  );
  const header = jweHeader(token);
  expect(header.alg).toBe("RSA-OAEP-256");
  expect(header.enc).toBe("A256GCM");
});

test("the IdentityAnchor verifies a well-formed token and returns its capabilities", () => {
  const { issuer, hub, anchor } = authHarness();
  const token = issueSubagentToken(
    { sub: "agent-7", role: "SUBAGENT", tools: Tool.ReadFile, taskId: "t-1", provenance: "user" },
    issuer.privateKey,
    hub.publicKey,
  );
  const caps = anchor.verify(token);
  expect(caps.sub).toBe("agent-7");
  expect(caps.role).toBe("SUBAGENT");
});
