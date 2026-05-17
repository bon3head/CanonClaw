import { test, expect } from "bun:test";
import { issueSubagentToken, openSubagentToken } from "@ash/auth/tokens";
import { Tool } from "@ash/auth/types";
import { authHarness } from "../../_helpers/auth";

test("a token carries an InputProvenance claim distinguishing user from inter_session", () => {
  const { issuer, hub } = authHarness();
  const base = { sub: "a", role: "SUBAGENT" as const, tools: Tool.ReadFile, taskId: "t" };

  const userToken = issueSubagentToken(
    { ...base, provenance: "user" },
    issuer.privateKey,
    hub.publicKey,
  );
  const interToken = issueSubagentToken(
    { ...base, provenance: "inter_session" },
    issuer.privateKey,
    hub.publicKey,
  );

  expect(openSubagentToken(userToken, hub.privateKey, issuer.publicKey).provenance).toBe("user");
  expect(openSubagentToken(interToken, hub.privateKey, issuer.publicKey).provenance).toBe(
    "inter_session",
  );
});
