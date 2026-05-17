/**
 * 9-Stage Memory Flywheel types (MASTER_SPEC §2.3).
 *
 * Memory is tiered (working → episodic → semantic) and every fact carries an
 * evidence-verification level so a hallucination is never treated as truth.
 */

export type MemoryTier = "working" | "episodic" | "semantic";
export type EvidenceLevel = "unverified" | "corroborated" | "verified";

export interface Memory {
  id: string;
  content: string;
  tier: MemoryTier;
  /** Binary-ish semantic signature used for divergence/similarity. */
  signature: number[];
  evidence: EvidenceLevel;
  /** R — recency, 0..1. */
  recency: number;
  /** E — engagement, 0..1. */
  engagement: number;
  /** U — usage, 0..1. */
  usage: number;
  /** S(Mi) — recomputed salience. */
  score: number;
}

/** Weights for S(Mi) = alpha*Ri + beta*Ei + gamma*Ui. */
export interface ScoreWeights {
  alpha: number;
  beta: number;
  gamma: number;
}

export const DEFAULT_WEIGHTS: ScoreWeights = { alpha: 0.5, beta: 0.3, gamma: 0.2 };

/** A-MemGuard cap on Lesson retrieval — guards against noise-swarm contamination. */
export const TOP_K_LIMIT = 4;

/** The nine flywheel stages, in execution order. */
export const FLYWHEEL_STAGES = [
  "cluster",
  "canonicalize",
  "strengthen",
  "decay",
  "prune",
  "promote",
  "refine",
  "id-gaps",
  "recompute-salience",
] as const;
export type FlywheelStage = (typeof FLYWHEEL_STAGES)[number];

export interface FlywheelConfig {
  weights: ScoreWeights;
  /** Similarity below this prunes an episodic memory as divergent. */
  divergenceThreshold: number;
  /** Salience an episodic memory must reach to be promoted to semantic. */
  promotionScore: number;
}

export const DEFAULT_FLYWHEEL_CONFIG: FlywheelConfig = {
  weights: DEFAULT_WEIGHTS,
  divergenceThreshold: 0.5,
  promotionScore: 0.6,
};

export interface FlywheelResult {
  memories: Memory[];
  stagesRun: FlywheelStage[];
  promoted: Memory[];
  pruned: Memory[];
}
