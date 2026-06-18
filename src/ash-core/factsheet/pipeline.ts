/**
 * Verification pipeline (SP1) — verdict aggregation + ordered execution.
 * See design spec §3. Pure: orchestration only.
 */
import type { Diff, Fact, LayerResult, LayerVerifier, VerificationRecord, VerifyCtx, Verdict } from "./types";

export function aggregate(results: LayerResult[], layers: LayerVerifier[]): Verdict {
  const required = layers.filter((l) => l.required).map((l) => l.layer);
  const byLayer = new Map(results.map((r) => [r.layer, r]));

  for (const layer of required) {
    if (byLayer.get(layer)?.verdict === "fail") return "fail";
  }
  for (const layer of required) {
    const r = byLayer.get(layer);
    // A missing or non-pass required layer cannot yield "pass".
    if (!r || r.verdict !== "pass") return "needs-human-review";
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
