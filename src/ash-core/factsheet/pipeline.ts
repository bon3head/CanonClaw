/**
 * Verification pipeline (SP1) — verdict aggregation + ordered execution.
 * See design spec §3. Pure: orchestration only.
 */
import type { LayerResult, LayerVerifier, Verdict } from "./types";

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
