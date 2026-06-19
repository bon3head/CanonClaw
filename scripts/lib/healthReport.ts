import { rankPresets, isPresetLive, isUtilLive, type Preset } from "./presets";
import type { GenProbe, GenKind } from "./genProbe";

export interface PresetStatus {
  name: string;
  provider: string;
  mainModel: string;
  live: boolean;
  /** Generation-probe kind of the main model — evidence for WHY a preset is (not) live. */
  kind: GenKind;
  /** Whether the preset's utility model is independently live (design §4.2/§4.3). */
  utilLive: boolean;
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
      kind: genCache[`${p.provider}:${p.mainModel}`]?.kind ?? "dead",
      utilLive: isUtilLive(p, liveModelsByProvider, genCache, now, ttlMs),
    })),
    recommendation: ranked[0] ?? null,
    ranked,
  };
}
