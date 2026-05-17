/** Pure VRAM arithmetic for the elasticity manager (MASTER_SPEC §1.1). */
import type { ElasticityConfig, MoEModel } from "./types";

/** Active parameter count (billions) for a given expert activation. */
export function activeParamsB(
  model: MoEModel,
  activeExperts: number,
  rankFraction: number,
): number {
  return model.sharedParamsB + activeExperts * model.expertParamsB * rankFraction;
}

/** Projected VRAM (GB) for a given active-parameter count. */
export function vramGB(paramsB: number, config: ElasticityConfig): number {
  return paramsB * config.gbPerBillionParams + config.kvCacheGB;
}
