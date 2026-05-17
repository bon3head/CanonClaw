/**
 * Unified Semantic Routing (MASTER_SPEC §1.1).
 *
 * Activates MoE experts based on token-level reasoning complexity, then clamps
 * the activation so active parameters stay near the ~3B target — keeping an
 * 80B-class model inside the 8GB VRAM envelope.
 */
import type {
  ActivationPlan,
  ElasticityConfig,
  MoEModel,
  ReasoningTier,
} from "./types";
import { activeParamsB, vramGB } from "./vram";

const clamp01 = (n: number): number => Math.min(1, Math.max(0, n));

/** Max experts that fit within the active-parameter target. */
export function maxExpertsWithinCap(
  model: MoEModel,
  config: ElasticityConfig,
): number {
  const budget = config.activeParamTargetB - model.sharedParamsB;
  return Math.max(1, Math.floor(budget / model.expertParamsB));
}

/**
 * Route a token to a set of experts. `desiredExperts` scales with complexity
 * across the whole expert pool; `activeExperts` is the desired count clamped
 * to the active-parameter cap.
 */
export function routeExperts(
  model: MoEModel,
  tokenComplexity: number,
  tier: ReasoningTier,
  config: ElasticityConfig,
): ActivationPlan {
  const complexity = clamp01(tokenComplexity);
  const desiredExperts = Math.max(1, Math.round(complexity * model.expertCount));
  const activeExperts = Math.min(desiredExperts, maxExpertsWithinCap(model, config));
  const rankFraction = 1.0;
  const paramsB = activeParamsB(model, activeExperts, rankFraction);
  return {
    model: model.name,
    tier,
    desiredExperts,
    activeExperts,
    rankFraction,
    activeParamsB: paramsB,
    projectedVramGB: vramGB(paramsB, config),
    degraded: activeExperts < desiredExperts,
  };
}
