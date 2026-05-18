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

/**
 * Build a valid vault fixture with a custom tdd_proof section body.
 * The body is placed verbatim between the ## Pillar 1 heading and ## Pillar 2.
 * Ensures total size exceeds the 1024-byte floor.
 */
function buildVaultWithTddProof(tddProofBody: string): string {
  return `---
id: t6
status: implemented
last_verified: 2026-05-17T00:00:00Z
verification_token: ${'b'.repeat(128)}
---

# Fact t6: Fix T6 fence-aware section parsing.

## Mandate
${PAD}

## Pillar 1: TDD Proof
${tddProofBody}

## Pillar 2: Adversarial Audit
Static analysis confirmed no silent truncation path remains.

## Pillar 3: Verification History
2026-05-17 — initial verification.
`;
}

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

  // ── C1: fence-aware section boundary ──────────────────────────────────────

  it('C1: does NOT truncate tdd_proof when its ```text fence contains an interior ## heading', () => {
    // An interior "## Some heading" line inside the fence must not be treated as
    // the start of the next section — the full fenced content is preserved.
    const innerHeading = '## This looks like a section heading inside the fence';
    const tddBody = `\`\`\`text\n203 pass, 0 fail\n${innerHeading}\nDone.\n\`\`\``;
    const v = parseVaultFile(buildVaultWithTddProof(tddBody));
    // The returned tdd_proof is the inner content (fence stripped), including the interior ## line.
    expect(v.tdd_proof).toContain(innerHeading);
    expect(v.tdd_proof).toContain('203 pass, 0 fail');
    expect(v.tdd_proof).toContain('Done.');
  });

  // ── I3: mandatory ```text fence enforcement ────────────────────────────────

  it('I3: throws VaultSchemaError when tdd_proof section has no opening ```text line', () => {
    // Fence is missing entirely — just bare prose.
    const tddBody = 'Some raw output without any fence markers at all.';
    expect(() => parseVaultFile(buildVaultWithTddProof(tddBody)))
      .toThrow(VaultSchemaError);
  });

  it('I3: throws VaultSchemaError when tdd_proof section has no closing ``` line', () => {
    // Opening fence present but closing fence is absent.
    const tddBody = '```text\n203 pass, 0 fail\nno closing fence here';
    expect(() => parseVaultFile(buildVaultWithTddProof(tddBody)))
      .toThrow(VaultSchemaError);
  });

  it('I3: throws VaultSchemaError when tdd_proof uses a non-text fence (```plain)', () => {
    // Opening fence with wrong language identifier is not a valid ```text fence.
    const tddBody = '```plain\n203 pass, 0 fail\n```';
    expect(() => parseVaultFile(buildVaultWithTddProof(tddBody)))
      .toThrow(VaultSchemaError);
  });

  it('I3: parses successfully when tdd_proof is correctly wrapped in a ```text fence', () => {
    const tddBody = '```text\n42 pass, 0 fail\nAll green.\n```';
    const v = parseVaultFile(buildVaultWithTddProof(tddBody));
    // Fence is stripped; inner content is returned.
    expect(v.tdd_proof).toBe('42 pass, 0 fail\nAll green.');
  });
});
