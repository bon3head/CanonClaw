import { test, expect } from "bun:test";
import { issueSubagentToken } from "@ash/auth/tokens";
import { encryptJwe } from "@ash/auth/jwe";
import { unwrapToInnerJws } from "@ash/auth/tokens";
import { Tool, AuthError } from "@ash/auth/types";
import { authHarness } from "../../_helpers/auth";

test("a post-issuance mutation of token permissions fails verification against the JWKS", () => {
  const { issuer, hub, anchor } = authHarness();
  const token = issueSubagentToken(
    { sub: "agent-9", role: "SUBAGENT", tools: Tool.ReadFile, taskId: "t-1", provenance: "user" },
    issuer.privateKey,
    hub.publicKey,
  );

  // an attacker decrypts to the inner JWS, escalates `tools` in the payload,
  // and re-wraps it WITHOUT a fresh signature — the Ed25519 sig no longer matches.
  const innerJws = unwrapToInnerJws(token, hub.privateKey);
  const [h, p, s] = innerJws.split(".");
  const claims = JSON.parse(Buffer.from(p!, "base64url").toString());
  claims.tools = Tool.ReadFile | Tool.WriteFile | Tool.ShellExec; // privilege escalation
  const forgedPayload = Buffer.from(JSON.stringify(claims)).toString("base64url");
  const tamperedJws = `${h}.${forgedPayload}.${s}`;
  const tamperedToken = encryptJwe(tamperedJws, hub.publicKey);

  expect(() => anchor.verify(tamperedToken)).toThrow(AuthError);
});
