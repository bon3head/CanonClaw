// Phase 3 — healthReport: merge live-model probes + genProbe cache + presets into
// the JSON the Bun service serves. Pure + deterministic (checked_at from injected `now`).
import { test, expect } from "bun:test";
import { buildHealthReport } from "../../scripts/lib/healthReport";
import type { Preset } from "../../scripts/lib/presets";
import type { GenProbe } from "../../scripts/lib/genProbe";

function gp(at = 1000): GenProbe {
  return { ok: true, kind: "generated", status: 200, at };
}
const coderP: Preset = {
  name: "coder", projectName: "canonclaw-coder", provider: "openrouter",
  mainModel: "qwen/qwen3-coder:free", utilModel: "openrouter/free", keyEnv: "API_KEY_OPENROUTER",
};
const groqP: Preset = {
  name: "groq", projectName: "canonclaw-groq", provider: "groq",
  mainModel: "llama-3.3-70b-versatile", utilModel: "llama-3.1-8b-instant", keyEnv: "API_KEY_GROQ",
};
const deadP: Preset = {
  name: "dead", projectName: "canonclaw-dead", provider: "cerebras",
  mainModel: "llama3.1-8b", utilModel: "llama3.1-8b", keyEnv: "API_KEY_CEREBRAS",
};

test("buildHealthReport ranks free-first, flags liveness, deterministic checked_at", () => {
  const live = { openrouter: ["qwen/qwen3-coder:free"], groq: ["llama-3.3-70b-versatile"] };
  const free = { openrouter: ["qwen/qwen3-coder:free"], groq: ["llama-3.3-70b-versatile"] };
  const cache: Record<string, GenProbe> = {
    "openrouter:qwen/qwen3-coder:free": gp(),
    "groq:llama-3.3-70b-versatile": gp(),
  };
  const rep = buildHealthReport([groqP, coderP, deadP], live, free, cache, 1500, 1000);
  expect(rep.recommendation?.name).toBe("coder"); // strongest free coder
  expect(rep.ranked.map((p) => p.name)).toEqual(["coder", "groq"]);
  expect(rep.presets.find((p) => p.name === "dead")?.live).toBe(false);
  expect(rep.presets.find((p) => p.name === "coder")?.live).toBe(true);
  expect(rep.checked_at).toBe(new Date(1500).toISOString());
});

test("buildHealthReport is evidence-carrying: each preset reports its genProbe kind and util liveness", () => {
  const live = { groq: ["llama-3.3-70b-versatile", "llama-3.1-8b-instant"] };
  const free = { groq: ["llama-3.3-70b-versatile"] };
  const cache: Record<string, GenProbe> = {
    "groq:llama-3.3-70b-versatile": { ok: false, kind: "ratelimited", status: 429, at: 1000 }, // main rate-limited
    "groq:llama-3.1-8b-instant": { ok: true, kind: "generated", status: 200, at: 1000 }, // util generates
  };
  const rep = buildHealthReport([groqP], live, free, cache, 1500, 1000);
  const s = rep.presets.find((p) => p.name === "groq")!;
  expect(s.live).toBe(false); // main not generated
  expect(s.kind).toBe("ratelimited"); // evidence: WHY it is not live
  expect(s.utilLive).toBe(true); // util pool is independently live
});

test("buildHealthReport yields null recommendation when nothing is live", () => {
  const rep = buildHealthReport([deadP], {}, {}, {}, 1500, 1000);
  expect(rep.recommendation).toBeNull();
  expect(rep.ranked).toEqual([]);
});
