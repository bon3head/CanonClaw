import { describe, it, expect } from 'bun:test';
import { VaultSchemaError } from '../../../src/ash-core/contract/types';

describe('contract types', () => {
  it('VaultSchemaError carries its name and message', () => {
    const err = new VaultSchemaError('missing field: id');
    expect(err).toBeInstanceOf(Error);
    expect(err.name).toBe('VaultSchemaError');
    expect(err.message).toBe('missing field: id');
  });
});
