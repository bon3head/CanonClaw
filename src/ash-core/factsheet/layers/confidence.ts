/** Layer F — confidence/abstention: ensemble disagreement (ADR-3, fail-closed). */
import type { LayerVerifier } from "../types";

const TAU_F = 0.34;

export const confidenceLayer: LayerVerifier = {
  layer: "F",
  required: true,
  async verify(fact, _diff, ctx) {
    if (!ctx.sampler) {
      return { layer: "F", verdict: "needs-human-review", reason: "no confidence signal" };
    }

    const task = [fact.label, fact.command].filter(Boolean).join(" — ");
    let samples: string[];
    try {
      samples = await ctx.sampler.sample(task, 3);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return {
        layer: "F",
        verdict: "needs-human-review",
        reason: `confidence signal unavailable: ${msg}`,
        evidence: msg,
      };
    }

    if (samples.length === 0) {
      return { layer: "F", verdict: "needs-human-review", reason: "no confidence signal: empty sample set" };
    }

    // Compute modal frequency
    const freq = new Map<string, number>();
    for (const s of samples) {
      freq.set(s, (freq.get(s) ?? 0) + 1);
    }
    const modalCount = Math.max(...freq.values());
    const disagreement = 1 - modalCount / samples.length;
    const confidenceScore = 1 - disagreement;

    if (disagreement <= TAU_F) {
      return {
        layer: "F",
        verdict: "pass",
        score: confidenceScore,
        reason: `ensemble agreement: confidence=${confidenceScore.toFixed(2)} (disagreement=${disagreement.toFixed(2)} <= ${TAU_F})`,
      };
    }

    return {
      layer: "F",
      verdict: "needs-human-review",
      reason: `ensemble disagreement too high: ${disagreement.toFixed(2)} > ${TAU_F}; abstaining`,
    };
  },
};
