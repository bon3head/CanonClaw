/**
 * Loom keypair custody — ASH compendium §34.
 *
 * The Loom keypair is the root-of-trust for all contract evidence tokens.
 *
 * - Loom PRIVATE key: encrypted PKCS#8 PEM (AES-256-CBC), stored at
 *   ~/.ash/loom.key with mode 0600, OUTSIDE the repo.
 * - Loom PUBLIC key: unencrypted SPKI PEM, committed at
 *   src/ash-core/contract/loom.pub.
 *
 * Zero external dependencies — only node:* builtins.
 * The default public-key path is resolved via `new URL(import.meta.url)`,
 * which is portable across both Bun and Node runtimes (no Bun-specific APIs).
 */
import {
  generateKeyPairSync,
  createPrivateKey,
  createPublicKey,
  type KeyObject,
} from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';

export interface LoomKeyMaterial {
  publicKeyPem: string;  // SPKI PEM (unencrypted)
  privateKeyPem: string; // PKCS#8 PEM, AES-256-CBC encrypted under passphrase
}

/**
 * Generate a fresh Ed25519 Loom keypair.  The private key is encrypted
 * under `passphrase` using AES-256-CBC.
 *
 * Fail-closed: an empty or whitespace-only passphrase is rejected — an
 * unencrypted Loom key is forbidden.
 */
export function generateLoomKeyPair(passphrase: string): LoomKeyMaterial {
  if (!passphrase || passphrase.trim().length === 0) {
    throw new Error(
      'generateLoomKeyPair: passphrase must not be empty or whitespace — ' +
      'an unencrypted Loom key is forbidden (fail-closed)',
    );
  }

  const { publicKey, privateKey } = generateKeyPairSync('ed25519', {
    publicKeyEncoding: {
      type: 'spki',
      format: 'pem',
    },
    privateKeyEncoding: {
      type: 'pkcs8',
      format: 'pem',
      cipher: 'aes-256-cbc',
      passphrase,
    },
  });

  return {
    publicKeyPem:  publicKey  as string,
    privateKeyPem: privateKey as string,
  };
}

/**
 * Load and decrypt the Loom private key.
 *
 * @param passphrase  - The decryption passphrase (from ASH_LOOM_PASSPHRASE env).
 * @param keyPath     - Path to the encrypted PKCS#8 PEM file.
 *                      Defaults to ~/.ash/loom.key.
 *
 * Throws a clear Error if the file is missing or the passphrase is wrong.
 * The decrypted key material is held only in the returned KeyObject and is
 * never written anywhere.
 */
export function loadLoomKey(passphrase: string, keyPath?: string): KeyObject {
  const resolvedPath = keyPath ?? join(homedir(), '.ash', 'loom.key');
  let pem: Buffer;
  try {
    pem = readFileSync(resolvedPath);
  } catch (cause) {
    throw new Error(
      `loadLoomKey: cannot read Loom private key at "${resolvedPath}": ${String(cause)}`,
      { cause },
    );
  }
  // Let node:crypto surface the passphrase-wrong or malformed-PEM error directly;
  // it already produces an intelligible message.
  return createPrivateKey({ key: pem, passphrase });
}

/**
 * Load the committed Loom public key.
 *
 * @param pubPath  - Path to the SPKI PEM file.
 *                   Defaults to src/ash-core/contract/loom.pub,
 *                   resolved relative to this module so it works regardless
 *                   of the working directory.  The default resolution uses
 *                   `new URL('./loom.pub', import.meta.url)`, which is
 *                   portable under both Bun and Node (no Bun-specific APIs).
 */
export function loadLoomPub(pubPath?: string): KeyObject {
  // Default path is co-located with this module: src/ash-core/contract/loom.pub.
  // new URL('./loom.pub', import.meta.url) is runtime-portable (Bun + Node).
  const resolvedPath = pubPath ?? new URL('./loom.pub', import.meta.url);
  let pem: Buffer;
  try {
    pem = readFileSync(resolvedPath);
  } catch (cause) {
    const displayPath = resolvedPath instanceof URL ? resolvedPath.pathname : resolvedPath;
    throw new Error(
      `loadLoomPub: cannot read Loom public key at "${displayPath}": ${String(cause)}`,
      { cause },
    );
  }
  return createPublicKey(pem);
}
