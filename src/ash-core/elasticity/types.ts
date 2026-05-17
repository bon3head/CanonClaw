/**
 * Dynamic Hardware Elasticity types (MASTER_SPEC §1.1).
 *
 * ASH targets an 8GB VRAM envelope: an 80B-class MoE model is run with only
 * ~3B parameters active at a time, so the full model is never resident.
 */

/** A Mixture-of-Experts model. Self-consistent: shared + experts*each = total. */
export interface MoEModel {
  readonly name: string;
  readonly totalParamsB: number;
  readonly expertCount: number;
  /** Always-resident shared parameters (attention, embeddings), in billions. */
  readonly sharedParamsB: number;
  /** Parameters per individual expert, in billions. */
  readonly expertParamsB: number;
}

/** Token-level reasoning tier; only `expert` cycles are VRAM-ceiling gated. */
export type ReasoningTier = "perception" | "logic" | "expert";

export interface ElasticityConfig {
  /** VRAM cost factor: GB of VRAM consumed per billion active parameters. */
  readonly gbPerBillionParams: number;
  /** Fixed KV-cache / runtime overhead, in GB. */
  readonly kvCacheGB: number;
  /** Hard ceiling: an expert cycle above this VRAM fails the run. */
  readonly vramCeilingGB: number;
  /** Active-parameter budget the semantic router holds inference near. */
  readonly activeParamTargetB: number;
}

export const DEFAULT_ELASTICITY_CONFIG: ElasticityConfig = {
  gbPerBillionParams: 2.0,
  kvCacheGB: 0.5,
  vramCeilingGB: 7.5,
  activeParamTargetB: 3.0,
};

/** The result of routing a token: what was wanted vs. what the cap allows. */
export interface ActivationPlan {
  readonly model: string;
  readonly tier: ReasoningTier;
  /** Experts the token's complexity asked for (pre-cap). */
  readonly desiredExperts: number;
  /** Experts actually activated after the active-parameter cap. */
  readonly activeExperts: number;
  /** 1.0 = full-rank experts; < 1.0 = mixed-rank (Flex-MoE) degradation. */
  readonly rankFraction: number;
  readonly activeParamsB: number;
  readonly projectedVramGB: number;
  /** True when capacity was reduced below what complexity requested. */
  readonly degraded: boolean;
}

export interface CycleResult {
  readonly ok: boolean;
  readonly status: "completed" | "failed";
  readonly error?: string;
  readonly observedVramGB: number;
}
