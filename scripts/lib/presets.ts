import { isFresh, type GenProbe } from "./genProbe";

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
