/**
 * DWM (Dynamic Wavelet Matrix) Types
 *
 * Bitwise semantic retrieval for O(1) exact-match retrieval on fact graphs.
 * Uses SHA-256(subject|predicate|object) → first 64 bits as address.
 *
 * @module ash-core/dwm/types
 */

/**
 * DWMSignature represents a deterministic bitwise fingerprint of a fact.
 *
 * The signature is generated from the canonical (S,P,O) tuple using SHA-256,
 * then encoded as a 64-bit binary string and a density metric.
 */
export type DWMSignature = {
  /** 64-bit binary representation (string of '0' and '1') */
  bits: string;
  /** Hamming weight / popcount (number of 1s in bits) */
  density: number;
};

/**
 * DWMFact represents a (subject, predicate, object) triple.
 */
export type DWMFact = {
  /** Unique identifier for the entity */
  subject: string;
  /** Relationship type (ontology-validated snake_case) */
  predicate: string;
  /** Value or target entity */
  object: string;
};

/**
 * DWMQueryResult represents a single match from a DWM query.
 */
export type DWMQueryResult = {
  /** The matched fact */
  fact: DWMFact;
  /** Similarity score (0.0 to 1.0; 1.0 = exact match) */
  score: number;
  /** Hamming distance between query and result signatures */
  distance?: number;
};

/**
 * DWMQueryOptions controls retrieval behavior.
 */
export type DWMQueryOptions = {
  /** Minimum score threshold (0.0 = any match, 1.0 = exact only) */
  threshold?: number;
  /** Maximum number of results to return */
  limit?: number;
};

/**
 * DWMMatrix public API interface.
 */
export interface IDWMMatrix {
  /**
   * Generate a deterministic signature for a fact.
   * SHA-256(subject|predicate|object) → 64-bit address.
   */
  signature(fact: DWMFact): DWMSignature;

  /**
   * Index a fact into the matrix.
   * O(1) insertion via hash table with signature as key.
   */
  index(fact: DWMFact): void;

  /**
   * Query the matrix for matching facts.
   * O(1) exact-match retrieval; optional fuzzy fallback.
   */
  query(fact: DWMFact, options?: DWMQueryOptions): DWMQueryResult[];

  /**
   * Get the number of indexed facts.
   */
  size(): number;

  /**
   * Clear all indexed facts.
   */
  clear(): void;
}
