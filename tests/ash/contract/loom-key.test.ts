/**
 * Loom keypair custody — TDD test suite.
 * Tests use temp dirs and injectable paths; they never touch ~/.ash.
 */
import { describe, it, expect, afterEach } from 'bun:test';
import {
  mkdtempSync,
  writeFileSync,
  rmSync,
  mkdirSync,
} from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { sign, verify } from 'node:crypto';

import {
  generateLoomKeyPair,
  loadLoomKey,
  loadLoomPub,
} from '../../../src/ash-core/contract/loom-key';

// Collect temp dirs for cleanup.
const tempDirs: string[] = [];

function makeTempDir(): string {
  const d = mkdtempSync(join(tmpdir(), 'loom-'));
  tempDirs.push(d);
  return d;
}

afterEach(() => {
  // Best-effort cleanup — failure should not abort remaining tests.
  for (const d of tempDirs.splice(0)) {
    try { rmSync(d, { recursive: true, force: true }); } catch { /* ignore */ }
  }
});

// ---------------------------------------------------------------------------
// generateLoomKeyPair — PEM format assertions
// ---------------------------------------------------------------------------

describe('generateLoomKeyPair', () => {
  it('returns a publicKeyPem starting with -----BEGIN PUBLIC KEY-----', () => {
    const { publicKeyPem } = generateLoomKeyPair('s3cr3t-passphrase');
    expect(publicKeyPem).toMatch(/^-----BEGIN PUBLIC KEY-----/);
  });

  it('returns a privateKeyPem starting with -----BEGIN ENCRYPTED PRIVATE KEY-----', () => {
    const { privateKeyPem } = generateLoomKeyPair('s3cr3t-passphrase');
    expect(privateKeyPem).toMatch(/^-----BEGIN ENCRYPTED PRIVATE KEY-----/);
  });

  // ---------------------------------------------------------------------------
  // Fail-closed: empty / whitespace passphrases must be rejected
  // ---------------------------------------------------------------------------

  it('throws on an empty passphrase', () => {
    expect(() => generateLoomKeyPair('')).toThrow();
  });

  it('throws on a whitespace-only passphrase', () => {
    expect(() => generateLoomKeyPair('   ')).toThrow();
  });
});

// ---------------------------------------------------------------------------
// loadLoomKey + loadLoomPub — round-trip
// ---------------------------------------------------------------------------

describe('loadLoomKey', () => {
  it('round-trip: decrypted private key signs a buffer verified by public key', () => {
    const passphrase = 'round-trip-pass';
    const { privateKeyPem, publicKeyPem } = generateLoomKeyPair(passphrase);

    const tmpDir = makeTempDir();
    const privPath = join(tmpDir, 'loom.key');
    const pubPath  = join(tmpDir, 'loom.pub');

    writeFileSync(privPath, privateKeyPem, { mode: 0o600 });
    writeFileSync(pubPath,  publicKeyPem);

    const privKey = loadLoomKey(passphrase, privPath);
    const pubKey  = loadLoomPub(pubPath);

    const payload = Buffer.from('ash-contract-test-payload');
    const sig = sign(null, payload, privKey);
    const ok  = verify(null, payload, pubKey, sig);
    expect(ok).toBe(true);
  });

  it('throws when given the wrong passphrase', () => {
    const { privateKeyPem } = generateLoomKeyPair('correct-pass');
    const tmpDir = makeTempDir();
    const privPath = join(tmpDir, 'loom.key');
    writeFileSync(privPath, privateKeyPem, { mode: 0o600 });

    expect(() => loadLoomKey('wrong-pass', privPath)).toThrow();
  });

  it('throws when the key file does not exist', () => {
    expect(() => loadLoomKey('any-pass', '/tmp/loom-nonexistent-key-ash.key')).toThrow();
  });
});

describe('loadLoomPub', () => {
  it('returns a usable KeyObject for a written public key PEM', () => {
    const { publicKeyPem } = generateLoomKeyPair('pub-load-pass');
    const tmpDir = makeTempDir();
    const pubPath = join(tmpDir, 'loom.pub');
    writeFileSync(pubPath, publicKeyPem);

    const pubKey = loadLoomPub(pubPath);
    // A KeyObject has a 'type' property — 'public' for public keys.
    expect(pubKey.type).toBe('public');
  });
});

// ---------------------------------------------------------------------------
// FIX 1 behavioral lock — exclusive-create flag (wx) prevents clobber
//
// Documents the mechanism chosen for the TOCTOU fix in contract-keygen.ts:
// writeFileSync(path, data, { flag: 'wx' }) maps to O_WRONLY|O_CREAT|O_EXCL,
// which the kernel rejects atomically if the file already exists.
// ---------------------------------------------------------------------------

describe('exclusive-create flag (wx) behavioural lock', () => {
  it('throws EEXIST when wx flag is used on a pre-existing file', () => {
    const tmpDir = makeTempDir();
    const existingPath = join(tmpDir, 'loom.key');

    // Pre-create the file (simulates an already-bootstrapped Loom identity).
    writeFileSync(existingPath, 'original-content', { mode: 0o600 });

    // The kernel must atomically refuse to overwrite via O_EXCL.
    expect(() =>
      writeFileSync(existingPath, 'new-content', { flag: 'wx' }),
    ).toThrow(/EEXIST/);
  });

  it('succeeds with wx flag when the file does not exist', () => {
    const tmpDir = makeTempDir();
    const newPath = join(tmpDir, 'loom-new.key');

    // Must not throw — first creation is always allowed.
    expect(() =>
      writeFileSync(newPath, 'new-content', { flag: 'wx', mode: 0o600 }),
    ).not.toThrow();
  });
});
