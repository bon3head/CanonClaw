import { describe, it, expect } from 'bun:test';
import { parseVaultFile } from '../../../src/ash-core/contract/vault-parser';
import { VaultSchemaError } from '../../../src/ash-core/contract/types';

const PAD = 'x'.repeat(1100);
const VALID = `---
id: cdm
status: implemented
last_verified: 2026-05-17T00:00:00Z
verification_token: ${'a'.repeat(128)}
---

# Fact cdm: Causal Dependency Mapping detects coordinated role-creep.

## Mandate
${PAD}

## Pillar 1: TDD Proof
\`\`\`text
203 pass, 0 fail
\`\`\`

## Pillar 2: Adversarial Audit
Structural diff vs Hermes trajectory mining; no regressions.

## Pillar 3: Verification History
2026-05-17 — initial verification.
`;

describe('parseVaultFile', () => {
  it('parses a schema-correct vault file', () => {
    const v = parseVaultFile(VALID);
    expect(v.id).toBe('cdm');
    expect(v.status).toBe('implemented');
    expect(v.verification_token).toBe('a'.repeat(128));
    expect(v.label).toBe('Causal Dependency Mapping detects coordinated role-creep.');
    expect(v.tdd_proof).toBe('203 pass, 0 fail');
    expect(v.adversarial_audit).toContain('Hermes');
    expect(v.verification_history).toContain('2026-05-17');
  });

  it('rejects a file below the 1024-byte substantiality floor', () => {
    expect(() => parseVaultFile('id: cdm\nstatus: spec')).toThrow(VaultSchemaError);
  });

  it('rejects a missing frontmatter field', () => {
    const noToken = VALID.replace(`verification_token: ${'a'.repeat(128)}\n`, '');
    expect(() => parseVaultFile(noToken)).toThrow(/verification_token/);
  });

  it('rejects a missing pillar section', () => {
    const noAudit = VALID.replace(/## Pillar 2: Adversarial Audit[\s\S]*?(?=## Pillar 3)/, '');
    expect(() => parseVaultFile(noAudit)).toThrow(/Pillar 2/);
  });

  it('rejects an invalid status value', () => {
    expect(() => parseVaultFile(VALID.replace('status: implemented', 'status: bogus')))
      .toThrow(/status/);
  });
});
