import { test, expect } from "bun:test";
import { issueSubagentToken, unwrapToInnerJws } from "@ash/auth/tokens";
import { jwsHeader, verifyJws } from "@ash/auth/jws";
import { Tool, AuthError } from "@ash/auth/types";
import { authHarness } from "../../_helpers/auth";

test("the SUBAGENT_TOKEN is signed-then-encrypted: an Ed25519 JWS wrapped inside the JWE", () => {
  const { issuer, hub } = authHarness();
  const token = issueSubagentToken(
    { sub: "a", role: "SUBAGENT", tools: Tool.ReadFile, taskId: "t", provenance: "user" },
    issuer.privateKey,
    hub.publicKey,
  );
  // peel the JWE confidentiality layer → the inner authority-bearing JWS
  const innerJws = unwrapToInnerJws(token, hub.privateKey);
  expect(jwsHeader(innerJws).alg).toBe("EdDSA");
  // the inner JWS verifies against the issuer's Ed25519 public key
  expect(() => verifyJws(innerJws, issuer.publicKey)).not.toThrow();
});

test("an inner JWS with a broken Ed25519 signature is rejected", () => {
  const { issuer, hub } = authHarness();
  const token = issueSubagentToken(
    { sub: "a", role: "SUBAGENT", tools: Tool.ReadFile, taskId: "t", provenance: "user" },
    issuer.privateKey,
    hub.publicKey,
  );
  const innerJws = unwrapToInnerJws(token, hub.privateKey);
  const [h, p] = innerJws.split(".");
  const brokenSig = Buffer.alloc(64, 0).toString("base64url");
  expect(() => verifyJws(`${h}.${p}.${brokenSig}`, issuer.publicKey)).toThrow(AuthError);
});
