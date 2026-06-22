// Phase 2 — presets: a Preset is an A0 project pinned to a provider:model (main)
// + util pair, whose key pool KAME rotates. A preset is "live" only when its main
// model has an alive key AND a fresh generated smoke (genProbe cache).
import { test, expect } from "bun:test";
import { isPresetLive, isUtilLive, rankPresets, fleetOrder, fleetSpread, type Preset } from "../../scripts/lib/presets";
import type { GenProbe } from "../../scripts/lib/genProbe";

function gp(at = 1000): GenProbe {
  return { ok: true, kind: "generated", status: 200, at };
}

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

const groqP: Preset = {
  name: "groq",
  projectName: "canonclaw-groq",
  provider: "groq",
  mainModel: "llama-3.3-70b-versatile",
  utilModel: "llama-3.1-8b-instant",
  keyEnv: "API_KEY_GROQ",
};
const coderP: Preset = {
  name: "coder",
  projectName: "canonclaw-coder",
  provider: "openrouter",
  mainModel: "qwen/qwen3-coder:free",
  utilModel: "openrouter/free",
  keyEnv: "API_KEY_OPENROUTER",
};
const deadP: Preset = {
  name: "dead",
  projectName: "canonclaw-dead",
  provider: "cerebras",
  mainModel: "llama3.1-8b",
  utilModel: "llama3.1-8b",
  keyEnv: "API_KEY_CEREBRAS",
};

test("isUtilLive requires the util model to have a fresh generated smoke (degraded otherwise)", () => {
  const live = { groq: ["llama-3.3-70b-versatile", "llama-3.1-8b-instant"] };
  const now = 1500;
  const ttl = 1000;
  // util model not probed → not live
  expect(isUtilLive(groqP, live, {}, now, ttl)).toBe(false);
  // util only authenticates (not generated) → not live
  expect(
    isUtilLive(groqP, live, { "groq:llama-3.1-8b-instant": { ok: false, kind: "auth", status: 401, at: 1000 } }, now, ttl),
  ).toBe(false);
  // util generates fresh → live
  expect(
    isUtilLive(groqP, live, { "groq:llama-3.1-8b-instant": { ok: true, kind: "generated", status: 200, at: 1000 } }, now, ttl),
  ).toBe(true);
});

test("rankPresets keeps only live+free presets, strongest free coder first", () => {
  const live = { openrouter: ["qwen/qwen3-coder:free"], groq: ["llama-3.3-70b-versatile"] };
  const free = { openrouter: ["qwen/qwen3-coder:free"], groq: ["llama-3.3-70b-versatile"] };
  const cache: Record<string, GenProbe> = {
    "openrouter:qwen/qwen3-coder:free": gp(),
    "groq:llama-3.3-70b-versatile": gp(),
  };
  // deadP has no live cerebras model → dropped; qwen3-coder ranks above llama-3.3-70b
  const ranked = rankPresets([groqP, coderP, deadP], live, free, cache, 1500, 1000);
  expect(ranked.map((p) => p.name)).toEqual(["coder", "groq"]);
});

test("rankPresets breaks codingRank ties by provider reputation (freeModelScore)", () => {
  const googleP: Preset = {
    name: "g", projectName: "p", provider: "google",
    mainModel: "google/gemini-2.0-flash:free", utilModel: "google/gemini-2.0-flash:free", keyEnv: "API_KEY_OPENROUTER",
  };
  const mistralP: Preset = {
    name: "m", projectName: "p", provider: "mistral",
    mainModel: "mistralai/mistral-small:free", utilModel: "mistralai/mistral-small:free", keyEnv: "API_KEY_OPENROUTER",
  };
  const live = { google: ["google/gemini-2.0-flash:free"], mistral: ["mistralai/mistral-small:free"] };
  const free = live;
  const cache: Record<string, GenProbe> = {
    "google:google/gemini-2.0-flash:free": gp(),
    "mistral:mistralai/mistral-small:free": gp(),
  };
  // both tie on codingRank (neither is a CODING_PRIORITY model); input mistral-first.
  // google reputation (0.9) > mistral (0.75) => google ranks first despite input order.
  const ranked = rankPresets([mistralP, googleP], live, free, cache, 1500, 1000);
  expect(ranked.map((p) => p.name)).toEqual(["g", "m"]);
});

test("rankPresets drops a live model that is not in the free set", () => {
  const paid: Preset = { ...coderP, name: "paid", mainModel: "openrouter/auto" };
  const live = { openrouter: ["openrouter/auto"] };
  const free = { openrouter: [] as string[] }; // auto is NOT free
  const cache: Record<string, GenProbe> = { "openrouter:openrouter/auto": gp() };
  expect(rankPresets([paid], live, free, cache, 1500, 1000)).toEqual([]);
});

test("fleetOrder spreads N jobs across the ranked presets round-robin", () => {
  const ranked = [coderP, groqP, deadP]; // names: coder, groq, dead
  expect(fleetOrder(ranked, 5).map((p) => p.name)).toEqual(["coder", "groq", "dead", "coder", "groq"]);
  expect(fleetOrder([], 3)).toEqual([]);
  expect(fleetOrder(ranked, 0)).toEqual([]);
});

test("fleetSpread flags the single-pool case explicitly and reports distinct pools", () => {
  // >=2 distinct pools (different provider:mainModel) → spread goal met, not single-pool
  const multi = fleetSpread([coderP, groqP], 4);
  expect(multi.distinctPools).toBe(2);
  expect(multi.singlePool).toBe(false);
  expect(multi.jobs.map((p) => p.name)).toEqual(["coder", "groq", "coder", "groq"]);
  // only one preset ranks → all N jobs land on one pool → flagged, NOT silently collapsed
  const one = fleetSpread([coderP], 3);
  expect(one.distinctPools).toBe(1);
  expect(one.singlePool).toBe(true);
  // nothing ranks → no spread, flagged single-pool
  const none = fleetSpread([], 3);
  expect(none.distinctPools).toBe(0);
  expect(none.singlePool).toBe(true);
});
