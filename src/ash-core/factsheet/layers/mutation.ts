/** Layer G — mutation: a fact's test must kill at least one mutant (DOD-3 hard gate). */
import type { LayerVerifier } from "../types";

export const mutationLayer: LayerVerifier = {
  layer: "G",
  required: true,
  async verify(fact, diff, ctx) {
    if (!ctx.mutation) {
      return {
        layer: "G",
        verdict: "needs-human-review",
        reason: "no mutation runner — tool absent (fail-closed)",
      };
    }

    const target = diff.changedFiles[0]?.path ?? "";
    let res: Awaited<ReturnType<typeof ctx.mutation.run>>;
    try {
      res = await ctx.mutation.run(fact.command ?? "", target);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return {
        layer: "G",
        verdict: "needs-human-review",
        reason: `mutation runner failed: ${msg}`,
      };
    }
    // Malformed adapter data — a kill count exceeding the mutant total, or any
    // negative count, is meaningless; abstain rather than pass on nonsense.
    if (res.mutantsKilled > res.mutantsTotal || res.mutantsKilled < 0 || res.mutantsTotal < 0) {
      return {
        layer: "G",
        verdict: "needs-human-review",
        reason: `malformed mutation result: mutantsKilled=${res.mutantsKilled} mutantsTotal=${res.mutantsTotal}`,
      };
    }

    const score = res.mutantsTotal > 0 ? res.mutantsKilled / res.mutantsTotal : 0;

    if (res.mutantsKilled >= 1) {
      return {
        layer: "G",
        verdict: "pass",
        score,
        reason: `test killed ${res.mutantsKilled}/${res.mutantsTotal} mutants`,
      };
    }

    return {
      layer: "G",
      verdict: "fail",
      score,
      reason: `test killed 0 mutants — weak/over-fit test`,
      evidence: `mutantsKilled=${res.mutantsKilled} mutantsTotal=${res.mutantsTotal}`,
    };
  },
};
