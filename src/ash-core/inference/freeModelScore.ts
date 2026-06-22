/**
 * Free-model quality scoring — clean-room of openrouter-mcp free/router.py
 * (_score_model + _get_blended_reputation) + metrics.py (getPerformanceScore) +
 * classifier.py (TASK_MODEL_AFFINITY). Pure functions; constants verbatim from
 * FreeChatConfig. Feeds scripts/lib/presets.rankPresets as a secondary signal.
 */

const PERFORMANCE_SUCCESS_WEIGHT = 0.5;
const PERFORMANCE_LATENCY_WEIGHT = 0.3;
const PERFORMANCE_THROUGHPUT_WEIGHT = 0.2;
const MAX_LATENCY_MS = 10000;
const MAX_TOKENS_PER_SECOND = 50;

const DEFAULT_REPUTATION = 0.5;
const MODEL_REPUTATION: Record<string, number> = {
  google: 0.9,
  meta: 0.85,
  qwen: 0.8,
  mistral: 0.75,
  microsoft: 0.7,
  deepseek: 0.7,
};
const ADAPTIVE_MIN_REQUESTS = 5;
const ADAPTIVE_RAMP_REQUESTS = 30;
const ADAPTIVE_MAX_ALPHA = 0.7;

const CONTEXT_LENGTH_WEIGHT = 0.4;
const REPUTATION_WEIGHT = 0.4;
const FEATURES_WEIGHT = 0.2;
const MAX_CONTEXT_LENGTH = 262144;
const USAGE_PENALTY_FACTOR = 0.06;

export type FreeTaskType = "coding" | "translation" | "creative" | "analysis" | "general";

const TASK_MODEL_AFFINITY: Record<FreeTaskType, Record<string, number>> = {
  coding: { deepseek: 0.15, qwen: 0.1 },
  creative: { google: 0.1, meta: 0.1 },
  translation: { google: 0.1, qwen: 0.1 },
  analysis: { google: 0.1, deepseek: 0.1 },
  general: {},
};

export interface ScoreInput {
  contextLength: number;
  provider: string;
  supportsVision?: boolean;
  supportsFunctionCalling?: boolean;
}

export interface ModelPerf {
  totalRequests: number;
  successRate: number;
  avgLatencyMs: number;
  tokensPerSecond: number;
}

/** Weighted performance score in [0,1]: 0.5*success + 0.3*latency + 0.2*throughput. */
export function performanceScore(p: ModelPerf): number {
  const latencyScore = 1 - Math.min(p.avgLatencyMs / MAX_LATENCY_MS, 1);
  const throughputScore = Math.min(p.tokensPerSecond / MAX_TOKENS_PER_SECOND, 1);
  return (
    PERFORMANCE_SUCCESS_WEIGHT * p.successRate +
    PERFORMANCE_LATENCY_WEIGHT * latencyScore +
    PERFORMANCE_THROUGHPUT_WEIGHT * throughputScore
  );
}

/**
 * Provider reputation in [0,1]: static table (floor), blended with live perf.
 * Static is a FLOOR (D2 guard) — a single bad run cannot tank a model below the
 * provider's static value because perf only enters once totalRequests is high.
 */
export function blendedReputation(provider: string, perf?: ModelPerf): number {
  const staticRep = MODEL_REPUTATION[provider.toLowerCase()] ?? DEFAULT_REPUTATION;
  if (!perf || perf.totalRequests < ADAPTIVE_MIN_REQUESTS) return staticRep;
  const alpha = Math.min(perf.totalRequests / ADAPTIVE_RAMP_REQUESTS, ADAPTIVE_MAX_ALPHA);
  return alpha * performanceScore(perf) + (1 - alpha) * staticRep;
}

/**
 * Quality score in [0,1]: 0.4*contextScore + 0.4*reputation + 0.2*featureScore,
 * plus an optional task-type affinity bonus, clamped to 1.0.
 */
export function scoreModel(m: ScoreInput, taskType?: FreeTaskType, perf?: ModelPerf): number {
  const contextScore = Math.min(m.contextLength / MAX_CONTEXT_LENGTH, 1.0);
  const reputation = blendedReputation(m.provider, perf);
  let featureScore = 0;
  if (m.supportsVision) featureScore += 0.5;
  if (m.supportsFunctionCalling) featureScore += 0.5;
  let score =
    CONTEXT_LENGTH_WEIGHT * contextScore +
    REPUTATION_WEIGHT * reputation +
    FEATURES_WEIGHT * featureScore;
  if (taskType) {
    score += TASK_MODEL_AFFINITY[taskType]?.[m.provider.toLowerCase()] ?? 0;
  }
  return Math.min(1.0, score);
}

/** Fairness rotation penalty: max(0, base - 0.06*usageCount). Floors at 0. */
export function usagePenalizedScore(base: number, usageCount: number): number {
  return Math.max(0, base - usageCount * USAGE_PENALTY_FACTOR);
}
