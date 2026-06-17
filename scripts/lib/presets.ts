import { isFresh, type GenProbe } from "./genProbe";
import { CODING_PRIORITY } from "../check-api-keys";

export interface Preset {
  name: string;
  projectName: string;
  provider: string;
  mainModel: string;
  utilModel: string;
  keyEnv: string;
}

export function isPresetLive(
  preset: Preset,
  liveModelsByProvider: Record<string, string[]>,
  genCache: Record<string, GenProbe>,
  now: number,
  ttlMs: number,
): boolean {
  const models = liveModelsByProvider[preset.provider] ?? [];
  if (!models.includes(preset.mainModel)) {
    return false;
  }

  const probe = genCache[`${preset.provider}:${preset.mainModel}`];
  return !!probe && isFresh(probe, now, ttlMs) && probe.kind === "generated";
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

  return [...filtered].sort((a, b) => codingRank(a.mainModel) - codingRank(b.mainModel));
}

export function fleetOrder(rankedPresets: Preset[], n: number): Preset[] {
  if (rankedPresets.length === 0 || n <= 0) return [];
  const result: Preset[] = [];
  for (let i = 0; i < n; i++) {
    result.push(rankedPresets[i % rankedPresets.length]);
  }
  return result;
}
