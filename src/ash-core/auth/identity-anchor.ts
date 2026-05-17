/**
 * IdentityAnchor (MASTER_SPEC §2.1).
 *
 * Verifies SUBAGENT_TOKENs and derives a capability set from the verified
 * Ed25519 signature. Capability is the signed claim set itself — there is no
 * `isOwner` boolean to spoof. A tampered claim breaks the signature; an
 * untrusted issuer is absent from the JWKS. Both fail closed.
 */
import type { KeyObject } from "node:crypto";
import { AuthError, type Capabilities } from "./types";
import { decryptJwe } from "./jwe";
import { verifyJws } from "./jws";
import { assertClaims } from "./tokens";

export interface AnchorJwks {
  /** The Hub's own RSA private key, for unwrapping the JWE layer. */
  decryptionKey: KeyObject;
  /** Ed25519 public keys of trusted issuers — the local JWKS. */
  trustedSigners: KeyObject[];
}

export class IdentityAnchor {
  private readonly jwks: AnchorJwks;

  constructor(jwks: AnchorJwks) {
    if (jwks.trustedSigners.length === 0) {
      throw new AuthError("IdentityAnchor requires at least one trusted signer");
    }
    this.jwks = jwks;
  }

  /**
   * Verify a token end-to-end: decrypt the JWE, verify the inner Ed25519 JWS
   * against the local JWKS. Returns a frozen capability set; throws AuthError
   * on a bad JWE, tampered claims, or an untrusted signer.
   */
  verify(token: string): Capabilities {
    const innerJws = decryptJwe(token, this.jwks.decryptionKey);
    for (const signer of this.jwks.trustedSigners) {
      try {
        const claims = assertClaims(verifyJws(innerJws, signer));
        return Object.freeze({
          sub: claims.sub,
          role: claims.role,
          tools: claims.tools,
          taskId: claims.taskId,
          provenance: claims.provenance,
        });
      } catch {
        // signature did not verify against this signer — try the next
      }
    }
    throw new AuthError("no trusted signer in the JWKS verifies this token");
  }

  /** Capabilities derive from the verified signature — alias of `verify`. */
  deriveCapabilities(token: string): Capabilities {
    return this.verify(token);
  }
}
