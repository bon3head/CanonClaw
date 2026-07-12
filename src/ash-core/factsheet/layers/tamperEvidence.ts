/** Layer H — tamper-evidence: bot-signed, hash-bound. */
import type { LayerVerifier } from "../types";

export const tamperEvidenceLayer: LayerVerifier = {
  layer: "H",
  required: true,
  async verify(fact, diff, ctx) {
    // No git port — fail-closed: can't verify provenance.
    if (!ctx.git) {
      return {
        layer: "H",
        verdict: "needs-human-review",
        reason: "no provenance signal — git absent",
      };
    }

    // No commit ref — verifying the claim against itself is a tautology.
    if (!diff.commitRef) {
      return {
        layer: "H",
        verdict: "needs-human-review",
        reason: "no commit ref — cannot independently verify provenance",
      };
    }

    let expectedImpl: string;
    let expectedTest: string;
    let identity: string;

    try {
      expectedImpl = ctx.git.implHashAt(diff.commitRef);
      expectedTest = ctx.git.testHashAt(diff.commitRef);
      identity = ctx.git.promotedByIdentity(fact.id);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      return {
        layer: "H",
        verdict: "needs-human-review",
        reason: `git error — tool failure: ${msg}`,
      };
    }

    // Hash integrity check — detect tampering.
    if (expectedImpl !== diff.implHash || expectedTest !== diff.testHash) {
      const evidence =
        `impl: claimed=${diff.implHash} expected=${expectedImpl}; ` +
        `test: claimed=${diff.testHash} expected=${expectedTest}`;
      return {
        layer: "H",
        verdict: "fail",
        reason: "hash mismatch — tampered impl/test",
        evidence,
      };
    }

    // Identity check.
    if (identity === "facts-bot[bot]") {
      return {
        layer: "H",
        verdict: "pass",
        reason: "CI-ratified by facts-bot[bot]",
        evidence: `implHash=${diff.implHash}; testHash=${diff.testHash}`,
      };
    }

    if (identity === "local-promote") {
      return {
        layer: "H",
        verdict: "needs-human-review",
        reason: "locally promoted — not yet CI-ratified",
      };
    }

    return {
      layer: "H",
      verdict: "fail",
      reason: `unknown promotion identity: ${identity} — untrusted signer`,
    };
  },
};
