import { createVerify } from "node:crypto";

export function verifyEvidenceToken(factId: string, token: string, publicKey: string): boolean {
  try {
    const verifier = createVerify("sha256");
    verifier.update(factId);
    return verifier.verify(publicKey, token, "hex");
  } catch {
    return false;
  }
}
