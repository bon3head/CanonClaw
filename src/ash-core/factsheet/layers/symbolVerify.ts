/** Layer D — symbol/API verify: changed code must reference only symbols that really exist. */
import type { LayerVerifier } from "../types";

export const symbolVerifyLayer: LayerVerifier = {
  layer: "D",
  required: true,
  async verify(_fact, diff, ctx) {
    const diags = ctx.typeChecker.check(diff.changedFiles);
    const missing = diags.filter((d) => d.missingSymbol);
    if (missing.length > 0) {
      const names = missing.map((d) => `${d.file}:${d.line} ${d.message}`).join("; ");
      return { layer: "D", verdict: "fail", reason: `unresolved symbol(s): ${names}`, evidence: names };
    }
    if (diags.length > 0) {
      const diagSummary = diags.map((d) => `${d.file}:${d.line} ${d.message}`).join("; ");
      return {
        layer: "D",
        verdict: "needs-human-review",
        reason: `type diagnostics present (non-missing-symbol): ${diags.length}; ${diagSummary}`,
        evidence: diagSummary,
      };
    }
    return { layer: "D", verdict: "pass", reason: "all changed symbols resolve" };
  },
};
