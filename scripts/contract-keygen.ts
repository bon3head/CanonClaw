/**
 * One-time Loom keypair generation script — ASH compendium §34.
 *
 * Run ONCE to bootstrap the Loom identity:
 *   ASH_LOOM_PASSPHRASE=<secret> bun run scripts/contract-keygen.ts
 *
 * Writes:
 *   ~/.ash/loom.key          — encrypted PKCS#8 PEM, mode 0600 (OUTSIDE repo)
 *   src/ash-core/contract/loom.pub — SPKI PEM (committed to repo)
 *
 * Fail-closed: refuses to overwrite an existing ~/.ash/loom.key.
 * NEVER logs the passphrase or private key material.
 *
 * DO NOT run during tests — the controller invokes this exactly once.
 */
import { mkdirSync, writeFileSync, chmodSync } from 'node:fs';
import { createHash, createPublicKey } from 'node:crypto';
import { join } from 'node:path';
import { homedir } from 'node:os';

import { generateLoomKeyPair } from '../src/ash-core/contract/loom-key';

// ---------------------------------------------------------------------------
// Read + validate passphrase from env — fail-closed
// ---------------------------------------------------------------------------
const passphrase = process.env['ASH_LOOM_PASSPHRASE'];
if (!passphrase || passphrase.trim().length === 0) {
  console.error(
    'contract-keygen: ASH_LOOM_PASSPHRASE must be set and non-empty. Aborting.',
  );
  process.exit(1);
}

// ---------------------------------------------------------------------------
// Resolve output paths
// ---------------------------------------------------------------------------
const ashDir      = join(homedir(), '.ash');
const privKeyPath = join(ashDir, 'loom.key');
// Public key lives next to this script's compiled output's sibling directory;
// resolve from the project root by using import.meta.dir (scripts/).
const pubKeyPath  = join(import.meta.dir, '..', 'src', 'ash-core', 'contract', 'loom.pub');

// ---------------------------------------------------------------------------
// Generate keypair
// ---------------------------------------------------------------------------
const { publicKeyPem, privateKeyPem } = generateLoomKeyPair(passphrase);

// ---------------------------------------------------------------------------
// Write private key — outside repo, mode 0600
// ---------------------------------------------------------------------------
mkdirSync(ashDir, { recursive: true });
// Fail-closed TOCTOU-safe write: flag 'wx' maps to O_WRONLY|O_CREAT|O_EXCL —
// the kernel atomically refuses to clobber an existing file (EEXIST).
// A separate existsSync pre-check would introduce a TOCTOU race; this
// eliminates the window entirely.
try {
  writeFileSync(privKeyPath, privateKeyPem, { mode: 0o600, flag: 'wx' });
} catch (err: unknown) {
  const code = (err as NodeJS.ErrnoException).code;
  if (code === 'EEXIST') {
    throw new Error(
      `contract-keygen: refusing to overwrite existing ${privKeyPath} — ` +
      'a Loom identity already exists. Remove it manually to rotate the key.',
    );
  }
  throw err;
}
// Belt-and-suspenders: set mode explicitly in case umask interfered.
chmodSync(privKeyPath, 0o600);

// ---------------------------------------------------------------------------
// Write public key — committed to repo
// ---------------------------------------------------------------------------
writeFileSync(pubKeyPath, publicKeyPem);

// ---------------------------------------------------------------------------
// Summary log (no passphrase, no private key)
// ---------------------------------------------------------------------------
// Standard key fingerprint: hash the DER-encoded SPKI bytes, not the PEM
// string (PEM includes headers and base64 framing, not the raw key material).
const der = createPublicKey(publicKeyPem).export({ type: 'spki', format: 'der' });
const fingerprint = createHash('sha256')
  .update(der)
  .digest('hex')
  .slice(0, 16);

console.log('contract-keygen: Loom keypair generated successfully.');
console.log(`  private key : ${privKeyPath}  (mode 0600, encrypted AES-256-CBC)`);
console.log(`  public key  : ${pubKeyPath}`);
console.log(`  fingerprint : ${fingerprint}`);
console.log('Keep the passphrase in a secure secrets manager. Never commit loom.key.');
