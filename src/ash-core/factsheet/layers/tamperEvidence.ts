/** Layer H — tamper-evidence: bot-signed, hash-bound. */
import type { LayerVerifier } from "../types";

export const tamperEvidenceLayer: LayerVerifier = {
  layer: "H",
  required: true,
  async verify(fact, diff, ctx) {
    // B2: chain-consistency check over the WHOLE `.facts.evidence` ledger, walked before
    // the per-fact hash/identity checks below. Threat model (honest): this detects a
    // silent rewrite of a HISTORICAL evidence record on the local/unpushed branch — each
    // record's prev_hash binds it to its predecessor's exact stored bytes, so editing an
    // old record breaks the link to whatever comes after it. It does NOT protect against
    // an adversary who rewrites the tampered record AND every record after it (recomputing
    // prev_hash forward) — that requires an external anchor (CI bot countersignature at
    // ratification; Phase-7, out of scope here). ctx.evidenceChain is precomputed OUTSIDE
    // this layer (no node:crypto in layers/) — H only compares stored vs. expected.
    if (ctx.evidenceChain) {
      for (const entry of ctx.evidenceChain) {
        if (entry.storedPrevHash === undefined) {
          return {
            layer: "H",
            verdict: "needs-human-review",
            reason: `evidence record predates the prev_hash chain — legacy record, fail-closed migration posture: ${entry.factId}`,
          };
        }
        if (entry.storedPrevHash !== entry.expectedPrevHash) {
          return {
            layer: "H",
            verdict: "fail",
            reason: `evidence chain broken at ${entry.factId}`,
            evidence: `stored=${entry.storedPrevHash}; expected=${entry.expectedPrevHash}`,
          };
        }
      }
    }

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
