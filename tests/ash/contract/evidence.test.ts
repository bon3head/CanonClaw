import { describe, it, expect } from 'bun:test';
import { evidenceDigest } from '../../../src/ash-core/contract/evidence';

describe('evidenceDigest', () => {
  it('is deterministic for identical inputs', () => {
    const a = evidenceDigest('cdm', 'tdd output', 'audit summary');
    const b = evidenceDigest('cdm', 'tdd output', 'audit summary');
    expect(a).toBe(b);
    expect(a).toMatch(/^[a-f0-9]{64}$/);
  });

  it('defeats the field-boundary ambiguity attack', () => {
    const shifted = evidenceDigest('ab', 'cdef', 'x');
    const original = evidenceDigest('abc', 'def', 'x');
    expect(shifted).not.toBe(original);
  });

  it('changes when any single field changes', () => {
    const base = evidenceDigest('cdm', 'tdd', 'audit');
    expect(evidenceDigest('cdX', 'tdd', 'audit')).not.toBe(base);
    expect(evidenceDigest('cdm', 'tdX', 'audit')).not.toBe(base);
    expect(evidenceDigest('cdm', 'tdd', 'audiX')).not.toBe(base);
  });
});
