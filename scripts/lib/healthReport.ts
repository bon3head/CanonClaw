import { rankPresets, isPresetLive, type Preset } from "./presets";
import type { GenProbe } from "./genProbe";

export interface PresetStatus {
  name: string;
  provider: string;
  mainModel: string;
  live: boolean;
}

export interface HealthReport {
  checked_at: string;
  presets: PresetStatus[];
  recommendation: Preset | null;
  ranked: Preset[];
}

export function buildHealthReport(
  presets: Preset[],
  liveModelsByProvider: Record<string, string[]>,
  freeModelsByProvider: Record<string, string[]>,
  genCache: Record<string, GenProbe>,
  now: number,
  ttlMs: number,
): HealthReport {
  const ranked = rankPresets(
    presets,
    liveModelsByProvider,
    freeModelsByProvider,
    genCache,
    now,
    ttlMs,
  );

  return {
    checked_at: new Date(now).toISOString(),
    presets: presets.map((p) => ({
      name: p.name,
      provider: p.provider,
      mainModel: p.mainModel,
      live: isPresetLive(p, liveModelsByProvider, genCache, now, ttlMs),
    })),
    recommendation: ranked[0] ?? null,
    ranked,
  };
}
