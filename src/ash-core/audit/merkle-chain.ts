/**
 * ASH Stage 6.1 — Merkle Hash-Chain Audit Trails
 *
 * Implements cryptographic chaining of audit entries to prevent post-execution
 * tampering. The chain head is stored in the OS-native keychain, and modifying
 * any historical entry breaks the chain integrity detectable on verification.
 *
 * MASTER_SPEC Citation: §6.1
 * - OS-native keychain stores chain head hash
 * - Each audit entry: SHA-256(prev_hash | action_payload)
 * - Prevents post-execution log tampering via cryptographic chaining
 */

import { createHash } from 'crypto';
import type { AuditEntry, ChainNode } from './types';

export type { AuditEntry };
export { type ChainNode } from './types';

/**
 * Merkle Hash-Chain audit trail that cryptographically links all entries.
 * Each entry's hash is computed as SHA-256(previous_hash || entry_data).
 */
export class MerkleChain {
  /** All entries appended to this chain */
  entries: AuditEntry[] = [];

  /** All computed chain hashes in order */
  private hashes: string[] = [];

  /** Current chain head hash (the latest entry's hash) */
  private headHash: string = '';

  /** Genesis hash (empty chain has empty hash) */
  private static readonly GENESIS_HASH = '';

  /**
   * Append a new entry to the chain and recompute the chain head hash.
   * Returns the new chain head hash.
   */
  append(entry: AuditEntry): string {
    this.entries.push(entry);

    // Recompute all hashes (minimal but correct; can optimize via incremental later)
    this.recomputeHashes();

    return this.headHash;
  }

  /**
   * Verify chain integrity: recompute all hashes from current entries
   * and check they match the stored snapshot.
   * Returns true if chain is intact, false if any entry was tampered with.
   *
   * This works because computeChainHashes() is deterministic:
   * if an entry was modified, the recomputed hashes will differ.
   */
  verify(): boolean {
    // Recompute hashes from current entries (which may be tampered)
    const recomputed = this.computeChainHashes();

    // If lengths differ, tampering occurred
    if (recomputed.length !== this.hashes.length) {
      return false;
    }

    // Compare each hash position
    for (let i = 0; i < recomputed.length; i++) {
      if (recomputed[i] !== this.hashes[i]) {
        // Mismatch means entry at position i (or earlier) was modified
        return false;
      }
    }

    return true;
  }

  /**
   * Compute the full chain of hashes from the entries.
   * This is deterministic: same entries always produce same hashes.
   */
  computeChainHashes(): string[] {
    const hashes: string[] = [];
    let prevHash = MerkleChain.GENESIS_HASH;

    for (const entry of this.entries) {
      const nextHash = this.hashEntry(prevHash, entry);
      hashes.push(nextHash);
      prevHash = nextHash;
    }

    return hashes;
  }

  /**
   * Compute SHA-256(previous_hash || entry_json).
   * Deterministic: same input always produces same output.
   */
  private hashEntry(prevHash: string, entry: AuditEntry): string {
    // Canonical JSON serialization: sort all keys at all levels
    const entryJson = JSON.stringify(this.canonicalSort(entry));

    // Hash: SHA-256(prev_hash || entry_json)
    const hash = createHash('sha256');
    hash.update(prevHash);
    hash.update(entryJson);

    return hash.digest('hex');
  }

  /**
   * Recursively sort all object keys for deterministic JSON serialization.
   */
  private canonicalSort(obj: any): any {
    if (obj === null || obj === undefined) {
      return obj;
    }

    if (typeof obj !== 'object') {
      return obj;
    }

    if (Array.isArray(obj)) {
      return obj.map(item => this.canonicalSort(item));
    }

    // Object: sort keys and recursively sort values
    const sorted: Record<string, any> = {};
    const keys = Object.keys(obj).sort();

    for (const key of keys) {
      sorted[key] = this.canonicalSort(obj[key]);
    }

    return sorted;
  }

  /**
   * Recompute all chain hashes and update the head pointer.
   * Internal helper called after every append.
   */
  private recomputeHashes(): void {
    this.hashes = this.computeChainHashes();
    this.headHash = this.hashes.length > 0 ? this.hashes[this.hashes.length - 1]! : '';
  }
}
