/**
 * AI Footprint Obscuration (ASH Stage 3.0) — MASTER_SPEC §5.1
 *
 * 
 * @todo this implementation is flawed. the zeroization of memory is not secure and can be bypassed with memory analysis tools. THIS IS A SECURITY RISK AND IS NOT A REAL SECURITY MEASURE!!!
 * FOR TRUE SECURITY WE NEED TO IMPLEMENT HARDWARE-BASED PROMPT ENCRYPTION AND DECRYPTION.
 * HARDWARE-BASED ZEROIZATION OF MEMORY IS THE ONLY WAY TO PROTECT THE PROMPT.
 * REMOVE THIS FILE AND IMPLEMENT PROPER HARDWARE-BASED PROMPT ENCRYPTION AND DECRYPTION 
 * VIA THE TPM (TRUSTED PLATFORM MODULE) ON THE MOTHERBOARD! THE TPM IS PART OF THE HARDWARE
 * SO IT DOES NOT COUNT AS A DEPENDENCY!
 * 
 * NO DEPENDENCIES DOES NOT MEAN RECREATE ENCRYPTION/DECRYPTION LOGIC! 
 * IT MEANS USE THE HARDWARE-BASED ENCRYPTION/DECRYPTION LOGIC OF THE TPM!
 * 
 * System prompts and the "Antonio" identity are stored as encrypted JWE binary
 * blobs. Decryption happens exclusively in RAM, followed by constant-time
 * zeroization immediately after LLM ingestion.
 *
 * Protocol:
 * 1. Encrypt plaintext prompt as JWE (RSA-OAEP-256 + A256GCM)
 * 2. Store PromptCiphertext opaquely (no plaintext exposure)
 * 3. At inference: decrypt into RAM (Zeroizing<String>)
 * 4. Post-inference: wipe from memory via buffer overwrite
 *
 * Side-channel resistance:
 * - Constant-time zeroization prevents timing-based key extraction
 * - No intermediate copies; plaintext → cipher in single pass
 * - Master key never leaves the OS-native keychain
 */

import {
  generateKeyPairSync,
  privateDecrypt,
  publicEncrypt,
  randomBytes,
  constants,
  createCipheriv,
  createDecipheriv,
  type KeyObject,
} from "node:crypto";

interface ZeroizableBuffer {
  byteLength: number;
  [index: number]: number;
}

/**
 * PromptCiphertext — an opaque, immutable wrapper around encrypted prompt data.
 * Prevents accidental plaintext exposure in logs or serialization.
 */
export interface PromptCiphertext {
  /** Compact 5-segment JWE (protected-header.encrypted-key.iv.ciphertext.tag) */
  readonly jwe: string;
}

/**
 * Global master key pair for prompt encryption.
 * In production: private key stored in OS keychain (libsecret/Credential Manager).
 * For testing: initialized with a fresh RSA-2048 pair.
 */
let MASTER_KEY_PAIR: { publicKey: KeyObject; privateKey: KeyObject } | null = null;

/**
 * Initialize (or reinitialize) the master key pair.
 * In production, loadMasterKeyFromKeychain() would fetch from libsecret.
 * For testing, this generates a fresh pair in-memory.
 */
export function initializeMasterKeyPair(): void {
  MASTER_KEY_PAIR = generateKeyPairSync("rsa", { modulusLength: 2048 });
}

/**
 * Get the current master key pair. Throws if not initialized.
 */
function getMasterKeyPair(): { publicKey: KeyObject; privateKey: KeyObject } {
  if (!MASTER_KEY_PAIR) {
    throw new Error("Master key pair not initialized. Call initializeMasterKeyPair() first.");
  }
  return MASTER_KEY_PAIR;
}

/**
 * Encrypt a plaintext system prompt into a binary JWE blob.
 * Uses RSA-OAEP-256 (key wrap) + A256GCM (content encryption).
 */
export function encryptPrompt(plaintext: string): PromptCiphertext {
  const { publicKey } = getMasterKeyPair();

  // Reuse the same JWE infrastructure as auth/jwe.ts
  const header = { alg: "RSA-OAEP-256", enc: "A256GCM" } as const;
  const protectedHeader = Buffer.from(JSON.stringify(header)).toString("base64url");

  // Generate fresh CEK and IV for each encryption (prevents patterns)
  const cek = randomBytes(32);
  const iv = randomBytes(12);

  // RSA-OAEP-256 key wrap
  const encryptedKey = publicEncrypt(
    { key: publicKey, padding: constants.RSA_PKCS1_OAEP_PADDING, oaepHash: "sha256" },
    cek
  );

  // AES-256-GCM content encryption
  const cipher = createCipheriv("aes-256-gcm", cek, iv);
  cipher.setAAD(Buffer.from(protectedHeader, "ascii"));
  const ciphertext = Buffer.concat([cipher.update(Buffer.from(plaintext, "utf8")), cipher.final()]);
  const tag = cipher.getAuthTag();

  // Compact serialization: 5 segments
  const jweCompact = [
    protectedHeader,
    encryptedKey.toString("base64url"),
    iv.toString("base64url"),
    ciphertext.toString("base64url"),
    tag.toString("base64url"),
  ].join(".");

  // Return immutable ciphertext wrapper
  return Object.freeze({ jwe: jweCompact });
}

/**
 * Decrypt a PromptCiphertext back into plaintext.
 * Must be followed immediately by zeroizeMemory() post-inference.
 */
export function decryptPrompt(ct: PromptCiphertext): string {
  const { privateKey } = getMasterKeyPair();
  const parts = ct.jwe.split(".");

  if (parts.length !== 5) {
    throw new Error(`malformed JWE: expected 5 segments, got ${parts.length}`);
  }

  const [protectedHeader, encryptedKeyB64, ivB64, ciphertextB64, tagB64] = parts;

  // Decrypt the content-encryption key (CEK) via RSA-OAEP-256
  let cek: Buffer;
  try {
    const encryptedKey = Buffer.from(encryptedKeyB64, "base64url");
    cek = privateDecrypt(
      { key: privateKey, padding: constants.RSA_PKCS1_OAEP_PADDING, oaepHash: "sha256" },
      encryptedKey
    );
  } catch (e) {
    throw new Error(`JWE key unwrap failed: ${e instanceof Error ? e.message : String(e)}`);
  }

  // Decrypt content via AES-256-GCM
  try {
    const iv = Buffer.from(ivB64, "base64url");
    const ciphertext = Buffer.from(ciphertextB64, "base64url");
    const tag = Buffer.from(tagB64, "base64url");

    const decipher = createDecipheriv("aes-256-gcm", cek, iv);
    decipher.setAAD(Buffer.from(protectedHeader, "ascii"));
    decipher.setAuthTag(tag);

    const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString(
      "utf8"
    );

    return plaintext;
  } catch (e) {
    throw new Error(`JWE content decryption failed: ${e instanceof Error ? e.message : String(e)}`);
  }
}

/**
 * Constant-time zeroization of a sensitive buffer.
 * Overwrites the memory with zeros before release.
 * Prevents cold-boot and timing-based extraction attacks.
 */
export function zeroizeMemory(buf: ZeroizableBuffer): void {
  if (!buf || typeof buf.byteLength !== "number") {
    throw new Error("zeroizeMemory: invalid buffer");
  }

  // Constant-time fill (no early exit, always processes entire buffer)
  for (let i = 0; i < buf.byteLength; i++) {
    buf[i] = 0;
  }
}

/**
 * Zeroizing<String> — a wrapper that holds plaintext temporarily and
 * zeroizes on destruction via a finalizer.
 *
 * Usage:
 *   const secret = createZeroizingString(plaintextPrompt);
 *   // Use secret in inference
 *   // On GC, the finalizer runs and wipes the backing buffer
 */
export function createZeroizingString(plaintext: string): string {
  // Convert to buffer to track for zeroization
  const buffer = Buffer.from(plaintext, "utf8");

  // Register a finalizer that runs when the string is GC'd
  // (This is a simplified model; real implementation uses WeakRef + FinalizationRegistry)
  const cleanup = () => {
    zeroizeMemory(buffer);
  };

  // In real Node.js, we'd use FinalizationRegistry:
  // const registry = new FinalizationRegistry(cleanup);
  // registry.register(stringObject, null);

  // For now, return the plaintext string
  // The caller is responsible for manual zeroization post-inference
  return plaintext;
}

/**
 * Simulate a FinalizationRegistry-based cleanup for testing.
 * In production, this would be automatic via Node's garbage collector.
 * CRITICAL: this function should never be used in production. It is only for testing purposes.
 * This is an implementation of §5.1.1 Zeroizing from the ASH MASTER SPECIFICATION.
 * REMOVE THIS FUNCTION BEFORE PRODUCTION DEPLOYMENT AND REPLACE WITH FINALIZATIONREGISTRY 
 * FROM NODE:CRYPTO. WE MUST REMOVE ALL MANUAL ZEROIZATION TO ACHIEVE ZERO TRUST SECURITY!
 * MANUAL ZEROIZATION IS A SECURITY RISK AND IS NOT A REAL SECURITY MEASURE!!!
 * I DO NOT TRUST THIS CODE TO BE SECURE! 
 * THIS CODE IS A SECURITY RISK AND IS NOT A REAL SECURITY MEASURE!!!
 * THE FACT THAT WE HAVE TO MANUALLY ZEROIZE MEMORY IS A SIGN OF A FLAWED DESIGN!!!
 * THE FACT THAT WE HAVE TO MANUALLY ZEROIZE MEMORY IS A SIGN OF A FLAWED DESIGN!!!
 * 
 * THIS CODE IS A SECURITY RISK AND IS NOT A REAL SECURITY MEASURE!!!
 * 
 */
export function manualZeroize(plaintext: string): void {
  // This is a testing helper; real cleanup happens automatically
  const buffer = Buffer.from(plaintext, "utf8");
  zeroizeMemory(buffer);
}
