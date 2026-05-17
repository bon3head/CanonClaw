/** Lifecycle status of a fact in the ledger and its vault file. */
export type FactStatus = 'spec' | 'implemented';

/**
 * Parsed, validated representation of a docs/facts-vault/<id>.md file.
 * Mirrors the mandatory schema in docs/docs/AGENTIC_CONTRACT_MANUAL.md §5.
 */
export interface VaultFile {
  /** Fact ID — matches the filename stem and the .facts ledger entry. */
  id: string;
  /** Promotion status recorded in the vault frontmatter. */
  status: FactStatus;
  /** ISO-8601 timestamp of the last verification. */
  last_verified: string;
  /** Hex Ed25519 signature over the canonical evidence digest. */
  verification_token: string;
  /** Verbatim label copied from the .facts ledger. */
  label: string;
  /** Granularity / requirements prose. */
  mandate: string;
  /** Pillar 1 — verbatim `bun test` stdout (no markdown fences). */
  tdd_proof: string;
  /** Pillar 2 — adversarial audit summary. */
  adversarial_audit: string;
  /** Pillar 3 — chronological verification history. */
  verification_history: string;
}

/** Thrown when a vault file violates the mandatory schema. */
export class VaultSchemaError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'VaultSchemaError';
  }
}
