/**
 * ASH Stage 6.1 — Merkle Hash-Chain Audit Trails
 *
 * Cryptographic audit trail types that prevent post-execution log tampering
 * by storing chained SHA-256 hashes in the OS-native keychain.
 */

/** A single audit entry in the chain */
export interface AuditEntry {
  /** Action class: authorize_subagent, execute_tool, create_claim, etc. */
  action: string;

  /** Payload data carrying action-specific context */
  payload: Record<string, any>;

  /** Unix timestamp (milliseconds) when entry was recorded */
  timestamp: number;
}

/** A node in the Merkle chain storing an entry and its hash */
export interface ChainNode {
  /** The audit entry at this position */
  entry: AuditEntry;

  /** SHA-256 hash of (previous_hash | entry) — links to predecessor */
  hash: string;

  /** Index position in the chain (0-based) */
  index: number;
}
