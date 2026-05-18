import { describe, it, expect, beforeEach, afterEach } from 'bun:test';
import { mkdtempSync, existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { writeVaultFile, type VaultWriteInput } from '../../../src/ash-core/contract/vault-writer';
import { parseVaultFile } from '../../../src/ash-core/contract/vault-parser';
import { VaultSchemaError } from '../../../src/ash-core/contract/types';

const PAD = 'x'.repeat(800);

/** Minimal valid input satisfying all schema requirements. */
function makeInput(overrides: Partial<VaultWriteInput> = {}): VaultWriteInput {
  return {
    factId: 'tw-test',
    label: 'VaultWriter atomically composes and validates vault files.',
    mandate: `The vault writer must compose markdown exactly to the schema\n${PAD}`,
    tddProof: '99 pass, 0 fail\nSuite complete.',
    adversarialAudit:
      'Structural diff against competitor: no silent truncation path remains. ' +
      'TOCTOU, injection, and timing edge cases verified.\n' + PAD,
    verificationToken: 'a'.repeat(128),
    verificationHistory: '2026-05-18 — initial verification by subagent.',
    status: 'spec',
    lastVerified: '2026-05-18T00:00:00Z',
    ...overrides,
  };
}

describe('writeVaultFile', () => {
  let vaultDir: string;

  beforeEach(() => {
    vaultDir = mkdtempSync(join(tmpdir(), 'vault-'));
  });

  afterEach(() => {
    // No explicit cleanup — temp dirs are OS-managed.
  });

  // ── Happy path ─────────────────────────────────────────────────────────────

  it('writes a valid vault file for well-formed input and roundtrips through parseVaultFile', () => {
    const input = makeInput();
    const outPath = writeVaultFile(input, vaultDir);

    // File must exist at the expected path.
    expect(existsSync(outPath)).toBe(true);
    expect(outPath).toBe(join(vaultDir, 'tw-test.md'));

    // Must be parseable by the canonical parser.
    const content = readFileSync(outPath, 'utf-8');
    const parsed = parseVaultFile(content);

    expect(parsed.id).toBe(input.factId);
    expect(parsed.label).toBe(input.label);
    expect(parsed.status).toBe(input.status);
    expect(parsed.last_verified).toBe(input.lastVerified);
    expect(parsed.verification_token).toBe(input.verificationToken);
    expect(parsed.mandate).toContain('vault writer must compose markdown');
    expect(parsed.adversarial_audit).toContain('no silent truncation path remains');
    expect(parsed.verification_history).toContain('initial verification');
    // tdd_proof returned by parser is the INNER content (no fence markers).
    expect(parsed.tdd_proof).toBe(input.tddProof);
  });

  // ── Pillar 1 text-fence wrapping ───────────────────────────────────────────

  it('wraps tddProof in a ```text fence so parseVaultFile can roundtrip it intact', () => {
    const input = makeInput({ tddProof: '42 pass, 0 fail\nAll green.' });
    const outPath = writeVaultFile(input, vaultDir);
    const content = readFileSync(outPath, 'utf-8');

    // The raw file must contain the text fence.
    expect(content).toContain('```text\n42 pass, 0 fail\nAll green.\n```');

    // Parser strips the fence and returns the inner content.
    const parsed = parseVaultFile(content);
    expect(parsed.tdd_proof).toBe('42 pass, 0 fail\nAll green.');
  });

  it('survives a tddProof containing an interior ## heading line (fence-aware roundtrip)', () => {
    const innerHeading = '## Some interior heading inside test output';
    const input = makeInput({
      tddProof: `99 pass, 0 fail\n${innerHeading}\nDone.`,
    });
    const outPath = writeVaultFile(input, vaultDir);
    const content = readFileSync(outPath, 'utf-8');
    const parsed = parseVaultFile(content);

    // The interior ## line must survive the roundtrip — not treated as a section boundary.
    expect(parsed.tdd_proof).toContain(innerHeading);
    expect(parsed.tdd_proof).toContain('99 pass, 0 fail');
    expect(parsed.tdd_proof).toContain('Done.');
  });

  // ── Size / substantiality enforcement ─────────────────────────────────────

  it('throws VaultSchemaError and writes NOTHING when composed file would be < 1024 bytes', () => {
    const input = makeInput({
      mandate: 'Too short.',
      adversarialAudit: 'Too short.',
      tddProof: 'ok',
      verificationHistory: 'ok',
    });
    expect(() => writeVaultFile(input, vaultDir)).toThrow(VaultSchemaError);

    // No .md file and no leftover .tmp.* file must exist.
    const files = readdirSync(vaultDir);
    expect(files.length).toBe(0);
  });

  // ── Empty adversarial audit enforcement ───────────────────────────────────

  it('throws VaultSchemaError and writes nothing when adversarialAudit is empty', () => {
    const input = makeInput({ adversarialAudit: '' });
    expect(() => writeVaultFile(input, vaultDir)).toThrow(VaultSchemaError);

    const files = readdirSync(vaultDir);
    expect(files.length).toBe(0);
  });

  // ── Atomicity / no leftover temp files ────────────────────────────────────

  it('leaves NO .tmp.* file behind after a throwing call', () => {
    const input = makeInput({ mandate: 'tiny', adversarialAudit: 'tiny', tddProof: 'x' });
    try {
      writeVaultFile(input, vaultDir);
    } catch {
      // Expected to throw.
    }
    const files = readdirSync(vaultDir);
    const tmpFiles = files.filter(f => f.startsWith('.tmp.'));
    expect(tmpFiles.length).toBe(0);
    // Also no partial .md files.
    const mdFiles = files.filter(f => f.endsWith('.md'));
    expect(mdFiles.length).toBe(0);
  });

  // ── FIX 1: path-traversal guard on factId ─────────────────────────────────

  it('throws VaultSchemaError and writes NOTHING when factId contains "../" (path traversal)', () => {
    const input = makeInput({ factId: '../escape' });
    expect(() => writeVaultFile(input, vaultDir)).toThrow(VaultSchemaError);

    // No files of any kind must exist in the vault dir.
    const files = readdirSync(vaultDir);
    expect(files.length).toBe(0);
  });

  it('throws VaultSchemaError and writes NOTHING when factId contains a forward slash', () => {
    const input = makeInput({ factId: 'bad/slash' });
    expect(() => writeVaultFile(input, vaultDir)).toThrow(VaultSchemaError);

    const files = readdirSync(vaultDir);
    expect(files.length).toBe(0);
  });

  // ── FIX 2: interior fence corruption guard on tddProof ────────────────────

  it('throws VaultSchemaError and writes NOTHING when tddProof contains a line starting with ```', () => {
    // A bare ``` inside the proof would corrupt the fence-toggle in parseVaultFile,
    // escaping is forbidden (Pillar 1 must be verbatim), so rejection is required.
    const input = makeInput({ tddProof: '42 pass\n```\nmore output' });
    expect(() => writeVaultFile(input, vaultDir)).toThrow(VaultSchemaError);

    const files = readdirSync(vaultDir);
    expect(files.length).toBe(0);
  });

  // ── FIX 1+2 regression: valid factId + clean tddProof still succeeds ──────

  it('succeeds and roundtrips when factId is alphanumeric-dash-underscore and tddProof has no fence lines', () => {
    const input = makeInput({ factId: 'k0c-valid_id', tddProof: '10 pass, 0 fail\nAll green.' });
    const outPath = writeVaultFile(input, vaultDir);

    expect(existsSync(outPath)).toBe(true);
    expect(outPath).toBe(join(vaultDir, 'k0c-valid_id.md'));

    const content = readFileSync(outPath, 'utf-8');
    const parsed = parseVaultFile(content);
    expect(parsed.id).toBe('k0c-valid_id');
    expect(parsed.tdd_proof).toBe('10 pass, 0 fail\nAll green.');
  });
});
