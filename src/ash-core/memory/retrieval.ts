/**
 * Lesson retrieval (MASTER_SPEC §2.3).
 *
 * Filters divergent memories, ranks by similarity × salience, and caps the
 * result at TOP_K_LIMIT — the A-MemGuard guard against noise-swarm contamination.
 */
import { TOP_K_LIMIT, type FlywheelConfig, type Memory } from "./types";
import { cosineSimilarity, memoryScore } from "./scoring";

export function retrieveLessons(
  memories: Memory[],
  taskSignature: number[],
  config: FlywheelConfig,
): Memory[] {
  return memories
    .map((m) => ({
      m,
      similarity: cosineSimilarity(m.signature, taskSignature),
    }))
    .filter((x) => x.similarity >= config.divergenceThreshold)
    .map((x) => ({ m: x.m, relevance: x.similarity * (memoryScore(x.m, config.weights) + 1) }))
    .sort((a, b) => b.relevance - a.relevance)
    .slice(0, TOP_K_LIMIT)
    .map((x) => x.m);
}
