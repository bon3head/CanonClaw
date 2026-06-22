import { isFresh, type GenProbe } from "./genProbe";
import { CODING_PRIORITY } from "../check-api-keys";
import { blendedReputation } from "../../src/ash-core/inference/freeModelScore";

export interface Preset {
  name: string;
  projectName: string;
  provider: string;
  mainModel: string;
  utilModel: string;
  keyEnv: string;
}

/** A provider:model is live only with an alive model AND a fresh `generated` smoke
 *  (auth-only / ratelimited / stale ⇒ not live). Shared by the main- and util-model checks. */
function modelLive(
  provider: string,
  model: string,
  liveModelsByProvider: Record<string, string[]>,
  genCache: Record<string, GenProbe>,
  now: number,
  ttlMs: number,
): boolean {
  const models = liveModelsByProvider[provider] ?? [];
  if (!models.includes(model)) return false;
  const probe = genCache[`${provider}:${model}`];
  return !!probe && isFresh(probe, now, ttlMs) && probe.kind === "generated";
}

export function isPresetLive(
  preset: Preset,
  liveModelsByProvider: Record<string, string[]>,
  genCache: Record<string, GenProbe>,
  now: number,
  ttlMs: number,
): boolean {
  return modelLive(preset.provider, preset.mainModel, liveModelsByProvider, genCache, now, ttlMs);
}

/** Util-model liveness — a preset whose utility pool is dead is degraded, not fully live (design §4.2). */
export function isUtilLive(
  preset: Preset,
  liveModelsByProvider: Record<string, string[]>,
  genCache: Record<string, GenProbe>,
  now: number,
  ttlMs: number,
): boolean {
  return modelLive(preset.provider, preset.utilModel, liveModelsByProvider, genCache, now, ttlMs);
}

export function rankPresets(
  presets: Preset[],
  liveModelsByProvider: Record<string, string[]>,
  freeModelsByProvider: Record<string, string[]>,
  genCache: Record<string, GenProbe>,
  now: number,
  ttlMs: number,
): Preset[] {
  const codingRank = (modelId: string): number => {
    const lower = modelId.toLowerCase();
    for (let i = 0; i < CODING_PRIORITY.length; i++) {
      if (lower.includes(CODING_PRIORITY[i].toLowerCase())) return i;
    }
    return CODING_PRIORITY.length;
  };

  const filtered = presets.filter((preset) => {
    if (!isPresetLive(preset, liveModelsByProvider, genCache, now, ttlMs)) return false;
    const freeList = freeModelsByProvider[preset.provider] ?? [];
    return freeList.includes(preset.mainModel);
  });

  return [...filtered].sort((a, b) => {
    const rankDiff = codingRank(a.mainModel) - codingRank(b.mainModel);
    if (rankDiff !== 0) return rankDiff;
    // D-spec Module 3: freeModelScore reputation as the secondary sort key (higher
    // first). A Preset carries no contextLength/capabilities, so this uses the
    // reputation component of scoreModel rather than the full score; threading
    // full model metadata for the complete score is future work.
    return blendedReputation(b.provider) - blendedReputation(a.provider);
  });
}

export function fleetOrder(rankedPresets: Preset[], n: number): Preset[] {
  if (rankedPresets.length === 0 || n <= 0) return [];
  const result: Preset[] = [];
  for (let i = 0; i < n; i++) {
    result.push(rankedPresets[i % rankedPresets.length]);
  }
  return result;
}

export interface FleetSpread {
  /** The round-robin job assignment (identical to fleetOrder). */
  jobs: Preset[];
  /** Distinct provider:mainModel pools actually exercised by the assignment. */
  distinctPools: number;
  /** True when fewer than two distinct pools rank — the >=2-pool spread goal is NOT met
   *  and the caller MUST surface it rather than silently collapse onto one pool (design §3 law 4). */
  singlePool: boolean;
}

export function fleetSpread(rankedPresets: Preset[], n: number): FleetSpread {
  const jobs = fleetOrder(rankedPresets, n);
  const distinctPools = new Set(jobs.map((p) => `${p.provider}:${p.mainModel}`)).size;
  return { jobs, distinctPools, singlePool: distinctPools < 2 };
}
