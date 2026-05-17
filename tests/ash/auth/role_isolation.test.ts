import { test, expect } from "bun:test";
import { issueSubagentToken } from "@ash/auth/tokens";
import { generateEd25519KeyPair } from "@ash/auth/jws";
import { Tool, AuthError } from "@ash/auth/types";
import { authHarness } from "../../_helpers/auth";

test("capabilities are cryptographically derived from the verified signature — no isOwner flag", () => {
  const { issuer, hub, anchor } = authHarness();
  const token = issueSubagentToken(
    { sub: "owner", role: "OWNER", tools: Tool.ShellExec, taskId: "t-1", provenance: "user" },
    issuer.privateKey,
    hub.publicKey,
  );
  const caps = anchor.deriveCapabilities(token);

  expect(caps.role).toBe("OWNER");
  // capability is the verified claim set itself — there is no boolean flag
  expect(Object.prototype.hasOwnProperty.call(caps, "isOwner")).toBe(false);
});

test("OWNER capabilities are unreachable without a signature from a trusted signer", () => {
  const { hub, anchor } = authHarness();
  // an untrusted key claiming role OWNER — the signature will not be in the JWKS
  const rogue = generateEd25519KeyPair();
  const forged = issueSubagentToken(
    { sub: "rogue", role: "OWNER", tools: Tool.ShellExec, taskId: "t-1", provenance: "user" },
    rogue.privateKey,
    hub.publicKey,
  );
  expect(() => anchor.deriveCapabilities(forged)).toThrow(AuthError);
});
