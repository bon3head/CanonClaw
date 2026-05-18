/**
 * Atomic, pre-validated vault file writer for docs/facts-vault/<id>.md.
 *
 * Compose → validate (parseVaultFile) → atomic write (tmp + rename).
 * If parseVaultFile throws, nothing is written and the throw propagates.
 * Zero external dependencies — node:fs, node:path, node:os only.
 */
import { writeFileSync, renameSync, unlinkSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { parseVaultFile } from './vault-parser';
import { VaultSchemaError } from './types';
import type { FactStatus } from './types';

export interface VaultWriteInput {
  /** Fact ID — also the filename stem. */
  factId: string;
  /** Verbatim label, placed in the `# Fact <id>: <label>` heading. */
  label: string;
  /** `## Mandate` body. */
  mandate: string;
  /** Verbatim `bun test` stdout — caller passes RAW (no fence); writer wraps it. */
  tddProof: string;
  /** `## Pillar 2: Adversarial Audit` body, plain markdown. */
  adversarialAudit: string;
  /** Base64url Ed25519 signature — also used as `verification_token` in frontmatter. */
  verificationToken: string;
  /** `## Pillar 3: Verification History` body. */
  verificationHistory: string;
  /** Promotion status to record in frontmatter. */
  status: FactStatus;
  /** ISO-8601 timestamp of the last verification. */
  lastVerified: string;
}

/**
 * Compose, validate (via parseVaultFile), and atomically write
 * `<vaultDir>/<factId>.md`. Returns the absolute path of the written file.
 * Throws `VaultSchemaError` (writing nothing) if the composed content is invalid.
 */
export function writeVaultFile(input: VaultWriteInput, vaultDir: string): string {
  const {
    factId,
    label,
    mandate,
    tddProof,
    adversarialAudit,
    verificationToken,
    verificationHistory,
    status,
    lastVerified,
  } = input;

  // FIX 1: Strict allowlist guard — must be BEFORE any path construction.
  // factId is used as a filename stem; any character outside [a-zA-Z0-9_-] can
  // introduce path traversal (e.g. "../evil", "../../etc/cron.d/x"). Fail-closed.
  if (!/^[a-zA-Z0-9_-]+$/.test(factId)) {
    throw new VaultSchemaError(
      `writeVaultFile: factId contains illegal characters (must match [a-zA-Z0-9_-]+): "${factId}"`,
    );
  }

  // FIX 2: Interior fence-corruption guard — must be BEFORE composition.
  // tddProof is wrapped verbatim in a ```text … ``` fence (Pillar 1 VERBATIM
  // requirement). If tddProof itself contains a line beginning with ``` (even
  // indented), parseVaultFile's fence-toggle logic mis-detects the fence
  // boundary, corrupting the vault. ESCAPING would violate Pillar 1's verbatim
  // requirement, so the correct fail-closed action is REJECTION, not escaping.
  if (/^[ \t]*```/m.test(tddProof)) {
    throw new VaultSchemaError(
      `writeVaultFile: tddProof contains a line beginning with a code-fence marker (\`\`\`), ` +
      `which would corrupt the mandatory text-fence. Pillar 1 evidence must not contain bare fence lines.`,
    );
  }

  // Compose the markdown exactly to the schema parseVaultFile expects.
  const content =
    `---\n` +
    `id: ${factId}\n` +
    `status: ${status}\n` +
    `last_verified: ${lastVerified}\n` +
    `verification_token: ${verificationToken}\n` +
    `---\n` +
    `\n` +
    `# Fact ${factId}: ${label}\n` +
    `\n` +
    `## Mandate\n` +
    `${mandate}\n` +
    `\n` +
    `## Pillar 1: TDD Proof\n` +
    `\`\`\`text\n` +
    `${tddProof}\n` +
    `\`\`\`\n` +
    `\n` +
    `## Pillar 2: Adversarial Audit\n` +
    `${adversarialAudit}\n` +
    `\n` +
    `## Pillar 3: Verification History\n` +
    `${verificationHistory}\n`;

  // Validate BEFORE touching disk. Throws VaultSchemaError if invalid.
  parseVaultFile(content);

  // Atomic write: tmp file → rename.
  const tmpPath = join(vaultDir, `.tmp.${process.pid}.${factId}`);
  const finalPath = join(vaultDir, `${factId}.md`);

  try {
    writeFileSync(tmpPath, content, 'utf-8');
    renameSync(tmpPath, finalPath);
  } catch (err) {
    // Clean up temp file if it was created but rename failed.
    if (existsSync(tmpPath)) {
      try { unlinkSync(tmpPath); } catch { /* best-effort */ }
    }
    throw err;
  }

  return finalPath;
}
