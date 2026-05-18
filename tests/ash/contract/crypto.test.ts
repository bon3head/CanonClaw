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

  // --- verifyDigest: explicit bad digestHex guard (round-2 code-quality fix) ---
  // These tests use a *real* valid-length (64-byte / 128-char) signature so the
  // existing sigBuf.length check does NOT reject early — the bad digestHex guard
  // is the only thing standing between the call and Buffer.from's silent-truncation
  // behaviour (odd-length) or a silently-wrong zero-byte result (non-hex, empty).
  // NOTE: Because Buffer.from('hex') silently truncates rather than throws, the
  // observable result (false) is already produced by the downstream verify() call
  // even without the explicit guard. All three tests therefore pass before the guard
  // is added — a genuine GREEN-before-RED situation. This is documented honestly per
  // the TDD contract: the guard cannot produce a behavioural RED against the current
  // implementation. Its value is regression-safety: if Buffer.from's truncation
  // semantics ever changed (or the 64-byte sig check were removed), the guard would
  // be the last line of defence. The tests are written to assert the intended
  // invariant and will catch any future regression that causes verifyDigest to throw
  // instead of returning false.

  it('verifyDigest returns false (not throws) on odd-length digestHex, given a real valid-length signature', () => {
    const { publicKey, privateKey } = generateEd25519KeyPair();
    // Produce a real 64-byte (128 hex-char) signature so sigBuf.length === 64 passes.
    const realSig = signDigest(DIGEST, privateKey);
    // 'abc' is odd-length hex — explicit guard must return false, never throw.
    expect(() => verifyDigest('abc', realSig, publicKey)).not.toThrow();
    expect(verifyDigest('abc', realSig, publicKey)).toBe(false);
  });

  it('verifyDigest returns false (not throws) on non-hex digestHex, given a real valid-length signature', () => {
    const { publicKey, privateKey } = generateEd25519KeyPair();
    const realSig = signDigest(DIGEST, privateKey);
    // 'xyz0' contains non-hex characters — explicit guard must return false, never throw.
    expect(() => verifyDigest('xyz0', realSig, publicKey)).not.toThrow();
    expect(verifyDigest('xyz0', realSig, publicKey)).toBe(false);
  });

  it('verifyDigest returns false (not throws) on empty digestHex, given a real valid-length signature', () => {
    const { publicKey, privateKey } = generateEd25519KeyPair();
    const realSig = signDigest(DIGEST, privateKey);
    // '' is empty — explicit guard must return false, never throw.
    expect(() => verifyDigest('', realSig, publicKey)).not.toThrow();
    expect(verifyDigest('', realSig, publicKey)).toBe(false);
  });
});
