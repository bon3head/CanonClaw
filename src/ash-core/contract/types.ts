/**
 * Lifecycle status of a fact that has a vault file. Only `spec` and
 * `implemented` are valid here: per AGENTIC_CONTRACT_MANUAL.md §5 a vault file
 * exists only from the `@spec` stage onward — `@draft` facts have no vault file.
 */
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
  /** base64url Ed25519 signature over the canonical evidence digest. */
  verification_token: string;
  /** Verbatim label copied from the .facts ledger. */
  label: string;
  /** Requirements prose for this fact (the `## Mandate` section body). */
  mandate: string;
  /** Pillar 1 — verbatim `bun test` stdout (no markdown fences). */
  tdd_proof: string;
  /** Pillar 2 — adversarial audit summary. */
  adversarial_audit: string;
  /** `## Pillar 3` vault section — chronological log of verification tokens and reviews. */
  verification_history: string;
}

/** Thrown when a vault file violates the mandatory schema. */
export class VaultSchemaError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'VaultSchemaError';
  }
}
