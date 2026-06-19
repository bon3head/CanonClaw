/** Composes all eight layers (A–H) into the full Agentic Fact Sheet gate. */
import { verifyFact } from "./pipeline";
import { specProvenanceLayer } from "./layers/specProvenance";
import { testFirstLayer } from "./layers/testFirst";
import { executionGroundingLayer } from "./layers/executionGrounding";
import { symbolVerifyLayer } from "./layers/symbolVerify";
import { roundTripLayer } from "./layers/roundTrip";
import { confidenceLayer } from "./layers/confidence";
import { mutationLayer } from "./layers/mutation";
import { judgeLayer } from "./layers/judge";
import { tamperEvidenceLayer } from "./layers/tamperEvidence";
import type { Diff, Fact, LayerVerifier, VerificationRecord, VerifyCtx } from "./types";

export const ALL_LAYERS: LayerVerifier[] = [
  specProvenanceLayer,    // A — spec-provenance (required)
  testFirstLayer,         // B — test-first (required)
  executionGroundingLayer, // C — execution-grounding (required)
  symbolVerifyLayer,      // D — symbol-verify (required)
  roundTripLayer,         // E — round-trip/self-consistency (advisory)
  confidenceLayer,        // F — ensemble confidence (required)
  mutationLayer,          // G1 — mutation hard gate (required)
  judgeLayer,             // G2 — LLM jury (advisory)
  tamperEvidenceLayer,    // H — tamper-evidence (required)
];

export function runFullGate(fact: Fact, diff: Diff, ctx: VerifyCtx): Promise<VerificationRecord> {
  return verifyFact(fact, diff, ctx, ALL_LAYERS);
}
