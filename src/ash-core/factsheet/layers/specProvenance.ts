// src/ash-core/factsheet/layers/specProvenance.ts
/** Layer A — spec-provenance: every @implemented fact must reference a real spec clause. */
import type { LayerVerifier } from "../types";

export const specProvenanceLayer: LayerVerifier = {
  layer: "A",
  required: true,
  async verify(fact, _diff, ctx) {
    if (!fact.specRef) {
      return { layer: "A", verdict: "fail", reason: "no specRef: fact does not cite a spec clause" };
    }
    const path = fact.specRef.split("#")[0];
    if (!ctx.fs.exists(path)) {
      return { layer: "A", verdict: "fail", reason: `specRef target not found: ${path}` };
    }
    return { layer: "A", verdict: "pass", reason: `spec clause resolved: ${fact.specRef}` };
  },
};
