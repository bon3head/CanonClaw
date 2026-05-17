/** Auth test harness: a fresh trusted issuer + Hub keypair + IdentityAnchor. */
import { generateEd25519KeyPair } from "@ash/auth/jws";
import { generateRsaKeyPair } from "@ash/auth/jwe";
import { IdentityAnchor } from "@ash/auth/identity-anchor";

export function authHarness() {
  const issuer = generateEd25519KeyPair(); // trusted owner/issuer signing key
  const hub = generateRsaKeyPair(); // the Hub's own JWE decryption keypair
  const anchor = new IdentityAnchor({
    decryptionKey: hub.privateKey,
    trustedSigners: [issuer.publicKey],
  });
  return { issuer, hub, anchor };
}
