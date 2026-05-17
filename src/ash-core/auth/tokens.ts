/**
 * SUBAGENT_TOKEN issuance and opening (MASTER_SPEC §2.1).
 *
 * A token is a NESTED artifact: claims are signed as an Ed25519 JWS (the
 * authority layer), then that JWS is encrypted into a JWE (the confidentiality
 * layer). Signed-then-encrypted.
 */
import { randomBytes, type KeyObject } from "node:crypto";
import { AuthError, type ProvenanceKind, type Role, type TokenClaims } from "./types";
import { signJws, verifyJws } from "./jws";
import { decryptJwe, encryptJwe } from "./jwe";

export interface IssueParams {
  sub: string;
  role: Role;
  tools: number;
  taskId: string;
  provenance: ProvenanceKind;
}

/** Issue a nested SUBAGENT_TOKEN: sign the claims, then wrap them in a JWE. */
export function issueSubagentToken(
  params: IssueParams,
  signingKey: KeyObject,
  recipientRsaPublic: KeyObject,
): string {
  const claims: TokenClaims = {
    ...params,
    iat: Date.now(),
    jti: randomBytes(12).toString("hex"),
  };
  const innerJws = signJws(claims, signingKey);
  return encryptJwe(innerJws, recipientRsaPublic);
}

/** Peel the JWE confidentiality layer, returning the inner authority-bearing JWS. */
export function unwrapToInnerJws(token: string, recipientRsaPrivate: KeyObject): string {
  return decryptJwe(token, recipientRsaPrivate);
}

/** Open a token: decrypt, verify the inner JWS against a trusted signer. */
export function openSubagentToken(
  token: string,
  recipientRsaPrivate: KeyObject,
  trustedSigner: KeyObject,
): TokenClaims {
  const innerJws = unwrapToInnerJws(token, recipientRsaPrivate);
  return assertClaims(verifyJws(innerJws, trustedSigner));
}

/** Validate that an opaque verified payload has the full TokenClaims shape. */
export function assertClaims(value: unknown): TokenClaims {
  if (typeof value !== "object" || value === null) {
    throw new AuthError("token payload is not a claims object");
  }
  const c = value as Record<string, unknown>;
  const okRole = c.role === "OWNER" || c.role === "OPERATOR" || c.role === "SUBAGENT";
  const okProv = c.provenance === "user" || c.provenance === "inter_session";
  if (
    typeof c.sub !== "string" ||
    !okRole ||
    typeof c.tools !== "number" ||
    typeof c.taskId !== "string" ||
    !okProv ||
    typeof c.iat !== "number" ||
    typeof c.jti !== "string"
  ) {
    throw new AuthError("token claims failed schema validation");
  }
  return value as TokenClaims;
}
