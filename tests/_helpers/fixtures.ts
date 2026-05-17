/** Shared test fixtures for the ASH suite. */
import type { MoEModel } from "@ash/elasticity/types";

/**
 * A self-consistent 80B-parameter MoE model:
 *   sharedParamsB + expertCount * expertParamsB === totalParamsB
 *   1.0          + 79          * 1.0           === 80
 */
export function moe80B(): MoEModel {
  return {
    name: "elastic-moe-80b",
    totalParamsB: 80,
    expertCount: 79,
    sharedParamsB: 1.0,
    expertParamsB: 1.0,
  };
}
