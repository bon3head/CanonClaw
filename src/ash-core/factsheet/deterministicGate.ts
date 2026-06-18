/** Composes the four no-LLM layers (A,B,C,D) into the deterministic gate. */
import { verifyFact } from "./pipeline";
import { specProvenanceLayer } from "./layers/specProvenance";
import { testFirstLayer } from "./layers/testFirst";
import { executionGroundingLayer } from "./layers/executionGrounding";
import { symbolVerifyLayer } from "./layers/symbolVerify";
import type { Diff, Fact, LayerVerifier, VerifyCtx, VerificationRecord } from "./types";

export const DETERMINISTIC_LAYERS: LayerVerifier[] = [
  specProvenanceLayer,
  testFirstLayer,
  executionGroundingLayer,
  symbolVerifyLayer,
];

export function runDeterministicGate(fact: Fact, diff: Diff, ctx: VerifyCtx): Promise<VerificationRecord> {
  return verifyFact(fact, diff, ctx, DETERMINISTIC_LAYERS);
}
