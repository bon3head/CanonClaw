/** Layer C — execution-grounding: a command-backed claim must run and exit 0 (strongest signal). */
import type { LayerVerifier } from "../types";

export const executionGroundingLayer: LayerVerifier = {
  layer: "C",
  required: true,
  async verify(fact, _diff, ctx) {
    if (!fact.command) {
      return { layer: "C", verdict: "needs-human-review", reason: "manual fact: no command to execute" };
    }
    const { code, stderr } = ctx.cmd.run(fact.command);
    if (code === 0) {
      return { layer: "C", verdict: "pass", reason: `command exited 0: ${fact.command}` };
    }
    return {
      layer: "C",
      verdict: "fail",
      reason: `command exited ${code}: ${stderr.slice(0, 200)}`,
      evidence: stderr,
    };
  },
};
