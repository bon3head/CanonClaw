/** Agentic Fact Sheet — public surface (SP1). */
export * from "./types";
export { aggregate, verifyFact } from "./pipeline";
// Phase-1 layers (A–D)
export { specProvenanceLayer } from "./layers/specProvenance";
export { testFirstLayer } from "./layers/testFirst";
export { executionGroundingLayer } from "./layers/executionGrounding";
export { symbolVerifyLayer } from "./layers/symbolVerify";
// Phase-2 layers (E–H)
export { roundTripLayer } from "./layers/roundTrip";
export { confidenceLayer } from "./layers/confidence";
export { mutationLayer } from "./layers/mutation";
export { judgeLayer } from "./layers/judge";
export { tamperEvidenceLayer } from "./layers/tamperEvidence";
// Adapters
export { makeTscTypeChecker } from "./adapters/tscTypeChecker";
export { makeOpenAiSampler } from "./adapters/openAiSampler";
export { makeStrykerMutationRunner } from "./adapters/strykerMutationRunner";
// Gates
export { DETERMINISTIC_LAYERS, runDeterministicGate } from "./deterministicGate";
export { ALL_LAYERS, runFullGate } from "./fullGate";
