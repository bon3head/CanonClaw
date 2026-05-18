/**
 * Loom contract crypto — Ed25519 signing/verification over evidence digests.
 * Uses node:crypto one-shot EdDSA (same primitive as src/ash-core/auth/jws.ts).
 */
import { sign, verify, timingSafeEqual, type KeyObject } from 'node:crypto';

/** Sign a hex evidence digest with the Loom Ed25519 private key. Returns hex. */
export function signDigest(digestHex: string, privateKey: KeyObject): string {
  // Fail-closed: explicitly reject empty, odd-length, or non-hex input before
  // Buffer.from silently truncates it and produces a wrong signature without error.
  // The empty-string check is explicit (not accidentally covered by regex `+`).
  if (digestHex.length === 0 || !/^[0-9a-f]+$/i.test(digestHex) || digestHex.length % 2 !== 0) {
    throw new TypeError(
      `signDigest: digestHex must be even-length hex string, ` +
      `got length=${digestHex.length}, prefix="${digestHex.slice(0, 32)}"`,
    );
  }
  const sig = sign(null, Buffer.from(digestHex, 'hex'), privateKey);
  return sig.toString('hex');
}

/**
 * Verify a hex signature over a hex digest against an Ed25519 public key.
 *
 * Asymmetry note: signDigest THROWS on bad digestHex (write-path, fail-closed).
 * verifyDigest returns FALSE on bad digestHex (predicate, must never throw).
 * Both paths reject invalid input explicitly — the difference is the error mode.
 */
export function verifyDigest(
  digestHex: string,
  signatureHex: string,
  publicKey: KeyObject,
): boolean {
  // Explicitly reject empty, odd-length, or non-hex digestHex rather than letting
  // Buffer.from silently truncate it into an accidentally-wrong byte sequence.
  if (digestHex.length === 0 || !/^[0-9a-f]+$/i.test(digestHex) || digestHex.length % 2 !== 0) {
    return false;
  }
  let sigBuf: Buffer;
  let digestBuf: Buffer;
  try {
    sigBuf = Buffer.from(signatureHex, 'hex');
    digestBuf = Buffer.from(digestHex, 'hex');
  } catch {
    return false;
  }
  if (sigBuf.length !== 64) return false; // Ed25519 signatures are exactly 64 bytes
  try {
    return verify(null, digestBuf, publicKey, sigBuf);
  } catch {
    return false;
  }
}

/** Constant-time string comparison; false (no throw) on length mismatch. */
export function constantTimeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a, 'utf-8');
  const bb = Buffer.from(b, 'utf-8');
  if (ab.length !== bb.length) return false;
  return timingSafeEqual(ab, bb);
}
