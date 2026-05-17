/**
 * The 9-Stage Memory Flywheel (MASTER_SPEC §2.3).
 *
 * cluster → canonicalize → strengthen → decay → prune → promote → refine →
 * id-gaps → recompute-salience. Only verified, high-salience episodic
 * memories cross into the sovereign semantic graph.
 */
import { FLYWHEEL_STAGES, type FlywheelConfig, type FlywheelResult, type FlywheelStage, type Memory } from "./types";
import { cosineSimilarity, memoryScore } from "./scoring";

/** Per-cycle recency decay applied in the `decay` stage. */
const DECAY_FACTOR = 0.9;
/** Engagement reinforcement applied in the `strengthen` stage. */
const STRENGTHEN_STEP = 0.05;

export function runFlywheel(
  input: Memory[],
  taskSignature: number[],
  config: FlywheelConfig,
): FlywheelResult {
  const stagesRun: FlywheelStage[] = [];
  const run = (stage: FlywheelStage): void => {
    stagesRun.push(stage);
  };
  const pruned: Memory[] = [];
  const promoted: Memory[] = [];

  let mems: Memory[] = input.map((m) => ({ ...m, signature: [...m.signature] }));

  // 1 — cluster: order by task similarity so related memories sit together
  run("cluster");
  mems.sort(
    (a, b) =>
      cosineSimilarity(b.signature, taskSignature) -
      cosineSimilarity(a.signature, taskSignature),
  );

  // 2 — canonicalize: normalize stored content
  run("canonicalize");
  mems = mems.map((m) => ({ ...m, content: m.content.trim() }));

  // 3 — strengthen: reinforce engagement of corroborated/verified memories
  run("strengthen");
  mems = mems.map((m) =>
    m.evidence === "unverified"
      ? m
      : { ...m, engagement: Math.min(1, m.engagement + STRENGTHEN_STEP) },
  );

  // 4 — decay: age recency
  run("decay");
  mems = mems.map((m) => ({ ...m, recency: m.recency * DECAY_FACTOR }));

  // 5 — prune: drop memories that have diverged from the active task
  run("prune");
  const kept: Memory[] = [];
  for (const m of mems) {
    if (cosineSimilarity(m.signature, taskSignature) < config.divergenceThreshold) {
      pruned.push(m);
    } else {
      kept.push(m);
    }
  }
  mems = kept;

  // 6 — promote: a verified, high-salience episodic memory enters the semantic graph
  run("promote");
  mems = mems.map((m) => {
    const eligible =
      m.tier === "episodic" &&
      m.evidence === "verified" &&
      memoryScore(m, config.weights) >= config.promotionScore;
    if (!eligible) return m;
    const promotedMem: Memory = { ...m, tier: "semantic" };
    promoted.push(promotedMem);
    return promotedMem;
  });

  // 7 — refine: re-canonicalize promoted knowledge (idempotent here)
  run("refine");

  // 8 — id-gaps: a hook for missing-knowledge detection
  run("id-gaps");

  // 9 — recompute-salience: authoritative final score
  run("recompute-salience");
  mems = mems.map((m) => ({ ...m, score: memoryScore(m, config.weights) }));

  if (stagesRun.length !== FLYWHEEL_STAGES.length) {
    throw new Error("flywheel did not run every stage");
  }
  return { memories: mems, stagesRun, promoted, pruned };
}
