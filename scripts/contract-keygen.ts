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
import { mkdirSync, writeFileSync, chmodSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';
import { createHash } from 'node:crypto';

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
// Fail-closed: refuse to clobber an existing Loom identity
// ---------------------------------------------------------------------------
if (existsSync(privKeyPath)) {
  throw new Error(
    `contract-keygen: ${privKeyPath} already exists. ` +
    'Refusing to overwrite an existing Loom identity (fail-closed). ' +
    'Remove it manually if you intentionally want to rotate the Loom key.',
  );
}

// ---------------------------------------------------------------------------
// Generate keypair
// ---------------------------------------------------------------------------
const { publicKeyPem, privateKeyPem } = generateLoomKeyPair(passphrase);

// ---------------------------------------------------------------------------
// Write private key — outside repo, mode 0600
// ---------------------------------------------------------------------------
mkdirSync(ashDir, { recursive: true });
writeFileSync(privKeyPath, privateKeyPem, { mode: 0o600 });
// Belt-and-suspenders: set mode explicitly in case umask interfered.
chmodSync(privKeyPath, 0o600);

// ---------------------------------------------------------------------------
// Write public key — committed to repo
// ---------------------------------------------------------------------------
writeFileSync(pubKeyPath, publicKeyPem);

// ---------------------------------------------------------------------------
// Summary log (no passphrase, no private key)
// ---------------------------------------------------------------------------
const fingerprint = createHash('sha256')
  .update(publicKeyPem)
  .digest('hex')
  .slice(0, 16);

console.log('contract-keygen: Loom keypair generated successfully.');
console.log(`  private key : ${privKeyPath}  (mode 0600, encrypted AES-256-CBC)`);
console.log(`  public key  : ${pubKeyPath}`);
console.log(`  fingerprint : ${fingerprint}`);
console.log('Keep the passphrase in a secure secrets manager. Never commit loom.key.');
