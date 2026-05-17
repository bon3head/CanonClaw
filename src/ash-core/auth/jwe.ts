/**
 * JWE compact serialization — RSA-OAEP-256 key wrap + A256GCM (MASTER_SPEC §2.1).
 *
 * The outer confidentiality layer of a SUBAGENT_TOKEN. It prevents local
 * leakage of identity tokens and system prompts; it does NOT, by itself,
 * provide provenance — that is the inner Ed25519 JWS's job.
 */
import {
  constants,
  createCipheriv,
  createDecipheriv,
  generateKeyPairSync,
  privateDecrypt,
  publicEncrypt,
  randomBytes,
  type KeyObject,
} from "node:crypto";
import { AuthError } from "./types";

export interface RsaKeyPair {
  publicKey: KeyObject;
  privateKey: KeyObject;
}

export function generateRsaKeyPair(): RsaKeyPair {
  return generateKeyPairSync("rsa", { modulusLength: 2048 });
}

const b64url = (b: Buffer): string => b.toString("base64url");
const fromB64url = (s: string): Buffer => Buffer.from(s, "base64url");

const JWE_HEADER = { alg: "RSA-OAEP-256", enc: "A256GCM" } as const;
const OAEP = { padding: constants.RSA_PKCS1_OAEP_PADDING, oaepHash: "sha256" } as const;

/** Encrypt a plaintext string into a compact JWE (5 segments). */
export function encryptJwe(plaintext: string, recipientPublic: KeyObject): string {
  const protectedHeader = b64url(Buffer.from(JSON.stringify(JWE_HEADER)));
  const cek = randomBytes(32); // A256GCM content-encryption key
  const encryptedKey = publicEncrypt({ key: recipientPublic, ...OAEP }, cek);
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", cek, iv);
  cipher.setAAD(Buffer.from(protectedHeader, "ascii"));
  const ciphertext = Buffer.concat([
    cipher.update(Buffer.from(plaintext, "utf8")),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return [
    protectedHeader,
    b64url(encryptedKey),
    b64url(iv),
    b64url(ciphertext),
    b64url(tag),
  ].join(".");
}

/** Decode the JWE protected header without decrypting. */
export function jweHeader(compact: string): { alg: string; enc: string } {
  const part = compact.split(".")[0];
  if (!part) throw new AuthError("malformed JWE: missing header");
  try {
    return JSON.parse(fromB64url(part).toString());
  } catch {
    throw new AuthError("malformed JWE header");
  }
}

/** Decrypt a compact JWE; throws AuthError on any tampering or key failure. */
export function decryptJwe(compact: string, recipientPrivate: KeyObject): string {
  const parts = compact.split(".");
  if (parts.length !== 5) throw new AuthError("malformed JWE: expected 5 segments");
  const [protectedHeader, encryptedKey, iv, ciphertext, tag] = parts as [
    string,
    string,
    string,
    string,
    string,
  ];
  let cek: Buffer;
  try {
    cek = privateDecrypt({ key: recipientPrivate, ...OAEP }, fromB64url(encryptedKey));
  } catch {
    throw new AuthError("JWE key unwrap failed");
  }
  try {
    const decipher = createDecipheriv("aes-256-gcm", cek, fromB64url(iv));
    decipher.setAAD(Buffer.from(protectedHeader, "ascii"));
    decipher.setAuthTag(fromB64url(tag));
    return Buffer.concat([
      decipher.update(fromB64url(ciphertext)),
      decipher.final(),
    ]).toString("utf8");
  } catch {
    throw new AuthError("JWE content decryption failed");
  }
}
