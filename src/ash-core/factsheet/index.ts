/** Agentic Fact Sheet — public surface (SP1 Phase 1). */
export * from "./types";
export { aggregate, verifyFact } from "./pipeline";
export { specProvenanceLayer } from "./layers/specProvenance";
export { testFirstLayer } from "./layers/testFirst";
export { executionGroundingLayer } from "./layers/executionGrounding";
export { symbolVerifyLayer } from "./layers/symbolVerify";
export { makeTscTypeChecker } from "./adapters/tscTypeChecker";
export { DETERMINISTIC_LAYERS, runDeterministicGate } from "./deterministicGate";
