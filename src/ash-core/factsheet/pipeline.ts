/**
 * Verification pipeline (SP1) — verdict aggregation + ordered execution.
 * See design spec §3. Pure: orchestration only.
 */
import type { Diff, Fact, LayerResult, LayerVerifier, VerificationRecord, VerifyCtx, Verdict } from "./types";

export function aggregate(results: LayerResult[], layers: LayerVerifier[]): Verdict {
  // Correlate positionally: layers[i] produced results[i] (pipeline executes in order).
  // We may have fewer results than layers when a required fail caused early exit.
  const requiredResults = layers
    .map((l, i) => ({ required: l.required, result: results[i] }))
    .filter((entry) => entry.required);

  for (const { result } of requiredResults) {
    if (result?.verdict === "fail") return "fail";
  }
  for (const { result } of requiredResults) {
    // A missing or non-pass required layer cannot yield "pass".
    if (!result || result.verdict !== "pass") return "needs-human-review";
  }
  return "pass";
}

export async function verifyFact(
  fact: Fact,
  diff: Diff,
  ctx: VerifyCtx,
  layers: LayerVerifier[],
): Promise<VerificationRecord> {
  const results: LayerResult[] = [];
  for (const layer of layers) {
    const r = await layer.verify(fact, diff, ctx);
    results.push(r);
    if (layer.required && r.verdict === "fail") break;
  }
  return {
    factId: fact.id,
    implHash: diff.implHash,
    testHash: diff.testHash,
    results,
    overall: aggregate(results, layers),
    at: ctx.now(),
  };
}
