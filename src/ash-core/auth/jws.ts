/**
 * JWS compact serialization with EdDSA (Ed25519) — MASTER_SPEC §2.1.
 *
 * The inner, authority-bearing layer of a SUBAGENT_TOKEN. Ed25519 gives
 * deterministic signing, 64-byte signatures, and native side-channel
 * resistance — the provenance guarantee JWE-only tokens cannot provide.
 */
import { generateKeyPairSync, sign, verify, type KeyObject } from "node:crypto";
import { AuthError } from "./types";

export interface Ed25519KeyPair {
  publicKey: KeyObject;
  privateKey: KeyObject;
}

export function generateEd25519KeyPair(): Ed25519KeyPair {
  return generateKeyPairSync("ed25519");
}

const b64url = (b: Buffer): string => b.toString("base64url");
const fromB64url = (s: string): Buffer => Buffer.from(s, "base64url");

const JWS_HEADER = { alg: "EdDSA", typ: "JWT" } as const;

/** Sign a payload as a compact JWS (`header.payload.signature`). */
export function signJws(payload: object, privateKey: KeyObject): string {
  const h = b64url(Buffer.from(JSON.stringify(JWS_HEADER)));
  const p = b64url(Buffer.from(JSON.stringify(payload)));
  const signingInput = `${h}.${p}`;
  const sig = sign(null, Buffer.from(signingInput), privateKey);
  return `${signingInput}.${b64url(sig)}`;
}

/** Decode the JWS protected header without verifying. */
export function jwsHeader(compact: string): { alg: string; typ?: string } {
  const part = compact.split(".")[0];
  if (!part) throw new AuthError("malformed JWS: missing header");
  try {
    return JSON.parse(fromB64url(part).toString());
  } catch {
    throw new AuthError("malformed JWS header");
  }
}

/** Verify a compact JWS against an Ed25519 public key; returns the payload. */
export function verifyJws(compact: string, publicKey: KeyObject): unknown {
  const parts = compact.split(".");
  if (parts.length !== 3) throw new AuthError("malformed JWS: expected 3 segments");
  const [h, p, s] = parts;
  const signingInput = `${h}.${p}`;
  let ok = false;
  try {
    ok = verify(null, Buffer.from(signingInput), publicKey, fromB64url(s as string));
  } catch {
    throw new AuthError("JWS signature verification error");
  }
  if (!ok) throw new AuthError("JWS signature does not verify");
  try {
    return JSON.parse(fromB64url(p as string).toString());
  } catch {
    throw new AuthError("malformed JWS payload");
  }
}
