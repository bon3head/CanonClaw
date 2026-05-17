/** Memory fixture builder for the 9-stage flywheel tests. */
import type { Memory } from "@ash/memory/types";

export function mkMemory(p: Partial<Memory> & { id: string }): Memory {
  return {
    id: p.id,
    content: p.content ?? `fact-${p.id}`,
    tier: p.tier ?? "episodic",
    signature: p.signature ?? [1, 0, 0, 0],
    evidence: p.evidence ?? "unverified",
    recency: p.recency ?? 0.5,
    engagement: p.engagement ?? 0.5,
    usage: p.usage ?? 0.5,
    score: p.score ?? 0,
  };
}
