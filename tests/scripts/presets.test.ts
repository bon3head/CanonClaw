// Phase 2 — presets: a Preset is an A0 project pinned to a provider:model (main)
// + util pair, whose key pool KAME rotates. A preset is "live" only when its main
// model has an alive key AND a fresh generated smoke (genProbe cache).
import { test, expect } from "bun:test";
import { isPresetLive, type Preset } from "../../scripts/lib/presets";
import type { GenProbe } from "../../scripts/lib/genProbe";

const openr: Preset = {
  name: "openr",
  projectName: "canonclaw-openr",
  provider: "openrouter",
  mainModel: "openrouter/free",
  utilModel: "openrouter/free",
  keyEnv: "API_KEY_OPENROUTER",
};

test("isPresetLive needs an alive main model AND a fresh generated smoke", () => {
  const live = { openrouter: ["openrouter/free"] };
  const fresh: Record<string, GenProbe> = {
    "openrouter:openrouter/free": { ok: true, kind: "generated", status: 200, at: 1000 },
  };
  expect(isPresetLive(openr, live, fresh, 1500, 1000)).toBe(true); // alive + fresh generated
  expect(isPresetLive(openr, {}, fresh, 1500, 1000)).toBe(false); // no alive model
  expect(isPresetLive(openr, live, {}, 1500, 1000)).toBe(false); // no smoke
  expect(isPresetLive(openr, live, fresh, 9999, 1000)).toBe(false); // smoke stale
});

test("isPresetLive rejects a fresh but non-generated smoke (e.g. ratelimited)", () => {
  const live = { openrouter: ["openrouter/free"] };
  const rl: Record<string, GenProbe> = {
    "openrouter:openrouter/free": { ok: false, kind: "ratelimited", status: 429, at: 1000 },
  };
  expect(isPresetLive(openr, live, rl, 1500, 1000)).toBe(false);
});
