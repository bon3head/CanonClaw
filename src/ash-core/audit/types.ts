/**
 * ASH Stage 6 — Audit and State Replay
 *
 * Cryptographic audit trail types that prevent post-execution log tampering
 * and enable signed execution replay post-crash recovery.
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

/** A single step in an execution record */
export interface ExecutionStep {
  /** Zero-indexed position in the sequence */
  step_id: number;

  /** Action performed: fetch_models, authorize_subagent, execute_tool, etc. */
  action: string;

  /** Arguments passed to the action */
  args: Record<string, any>;

  /** Unix timestamp when step executed (milliseconds) */
  timestamp: number;
}

/** A complete execution record for deterministic semantic replay */
export interface ExecutionRecord {
  /** Unique identifier for this execution */
  execution_id: string;

  /** Ordered sequence of execution steps */
  steps: ExecutionStep[];

  /** Start timestamp of execution (milliseconds) */
  timestamp: number;

  /** Final state after all steps completed */
  final_state: Record<string, any>;
}
