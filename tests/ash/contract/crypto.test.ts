import { describe, it, expect } from 'bun:test';
import { generateEd25519KeyPair } from '../../../src/ash-core/auth/jws';
import { signDigest, verifyDigest, constantTimeEqual } from '../../../src/ash-core/contract/crypto';

const DIGEST = 'a'.repeat(64); // a 32-byte hex digest

describe('contract crypto', () => {
  it('verifyDigest accepts a signature produced by signDigest', () => {
    const { publicKey, privateKey } = generateEd25519KeyPair();
    const token = signDigest(DIGEST, privateKey);
    expect(token).toMatch(/^[a-f0-9]{128}$/);
    expect(verifyDigest(DIGEST, token, publicKey)).toBe(true);
  });

  it('verifyDigest rejects a tampered digest', () => {
    const { publicKey, privateKey } = generateEd25519KeyPair();
    const token = signDigest(DIGEST, privateKey);
    expect(verifyDigest('b'.repeat(64), token, publicKey)).toBe(false);
  });

  it('verifyDigest rejects a signature from a different key', () => {
    const signer = generateEd25519KeyPair();
    const attacker = generateEd25519KeyPair();
    const token = signDigest(DIGEST, signer.privateKey);
    expect(verifyDigest(DIGEST, token, attacker.publicKey)).toBe(false);
  });

  it('verifyDigest rejects a malformed (non-64-byte) signature', () => {
    const { publicKey } = generateEd25519KeyPair();
    expect(verifyDigest(DIGEST, 'deadbeef', publicKey)).toBe(false);
  });

  it('constantTimeEqual compares equal and unequal strings', () => {
    expect(constantTimeEqual('abc123', 'abc123')).toBe(true);
    expect(constantTimeEqual('abc123', 'abc124')).toBe(false);
    expect(constantTimeEqual('abc', 'abcdef')).toBe(false);
  });

  // --- digestHex validation (T3 fix) ---

  it('signDigest throws TypeError on odd-length hex string', () => {
    const { privateKey } = generateEd25519KeyPair();
    expect(() => signDigest('abc', privateKey)).toThrow(TypeError);
  });

  it('signDigest throws TypeError on non-hex characters', () => {
    const { privateKey } = generateEd25519KeyPair();
    expect(() => signDigest('xyz0', privateKey)).toThrow(TypeError);
  });

  it('signDigest throws TypeError on empty string', () => {
    const { privateKey } = generateEd25519KeyPair();
    expect(() => signDigest('', privateKey)).toThrow(TypeError);
  });

  it('signDigest returns a hex string for a valid 64-char lowercase hex digest', () => {
    const { privateKey } = generateEd25519KeyPair();
    const result = signDigest(DIGEST, privateKey);
    expect(typeof result).toBe('string');
    expect(result).toMatch(/^[a-f0-9]{128}$/);
  });
});
