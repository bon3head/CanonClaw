/**
 * Elasticity Manager (MASTER_SPEC §1.1).
 *
 * Owns routing, Flex-MoE budget-aware pruning, and the 7.5GB VRAM ceiling
 * that fails an expert-level reasoning cycle rather than OOM-ing the host.
 */
import {
  DEFAULT_ELASTICITY_CONFIG,
  type ActivationPlan,
  type CycleResult,
  type ElasticityConfig,
  type MoEModel,
  type ReasoningTier,
} from "./types";
import { routeExperts } from "./semantic-router";
import { activeParamsB, vramGB } from "./vram";

/** Rank-degradation step for mixed-rank Flex-MoE pruning. */
const RANK_STEP = 0.25;
const MIN_RANK = 0.25;

export class ElasticityManager {
  private readonly config: ElasticityConfig;

  constructor(config: ElasticityConfig = DEFAULT_ELASTICITY_CONFIG) {
    this.config = config;
  }

  /** Route a token to an activation plan. */
  plan(
    model: MoEModel,
    tokenComplexity: number,
    tier: ReasoningTier,
  ): ActivationPlan {
    return routeExperts(model, tokenComplexity, tier, this.config);
  }

  /**
   * Flex-MoE budget-aware pruning: return a plan whose projected VRAM fits
   * `budgetGB` by degrading capacity — first shedding experts, then lowering
   * expert rank — rather than OOM-ing. Pure: never throws.
   */
  pruneToEnvelope(
    model: MoEModel,
    plan: ActivationPlan,
    budgetGB: number,
  ): ActivationPlan {
    let active = plan.activeExperts;
    let rank = plan.rankFraction;

    // Step 1 — shed experts down to a single expert.
    while (
      active > 1 &&
      vramGB(activeParamsB(model, active, rank), this.config) > budgetGB
    ) {
      active -= 1;
    }
    // Step 2 — still over budget: degrade expert rank (mixed-rank MoE).
    while (
      rank > MIN_RANK &&
      vramGB(activeParamsB(model, active, rank), this.config) > budgetGB
    ) {
      rank = Math.max(MIN_RANK, rank - RANK_STEP);
    }

    const paramsB = activeParamsB(model, active, rank);
    return {
      ...plan,
      activeExperts: active,
      rankFraction: rank,
      activeParamsB: paramsB,
      projectedVramGB: vramGB(paramsB, this.config),
      degraded: active < plan.desiredExperts || rank < 1.0,
    };
  }

  /**
   * Run an expert-level reasoning cycle. Fails the run if observed VRAM
   * exceeds the ceiling — graceful failure, never a host OOM.
   */
  runExpertCycle(plan: ActivationPlan, observedVramGB: number): CycleResult {
    if (plan.tier === "expert" && observedVramGB > this.config.vramCeilingGB) {
      return {
        ok: false,
        status: "failed",
        error:
          `vram_exceeded: ${observedVramGB}GB observed exceeds the ` +
          `${this.config.vramCeilingGB}GB ceiling`,
        observedVramGB,
      };
    }
    return { ok: true, status: "completed", observedVramGB };
  }
}
