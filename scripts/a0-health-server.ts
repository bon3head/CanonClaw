import { readFileSync } from "node:fs";
import { envTextToRecord, parseProviderKeys, remapContainerKeys } from "./check-api-keys";
import { probeCapacity, isFresh, type GenProbe } from "./lib/genProbe";
import { buildHealthReport } from "./lib/healthReport";
import { fleetOrder, type Preset } from "./lib/presets";

const KEYS_ENV_PATH = process.env.A0_ENV_PATH ?? "/home/justin/agent-zero/agent-zero/usr/.env";
const PORT = Number(process.env.A0_HEALTH_PORT ?? "8723");
const TTL_MS = Number(process.env.A0_GEN_TTL_MS ?? String(10 * 60_000));
// A0-scale capacity probe: large input (no output-quota burn) trips per-request
// token caps (groq 413) and stalls (sambanova timeout) that a 1-token smoke misses.
// 30k approximates A0's real first-turn context (~21k tok): empirically trips
// groq's per-request 413 and outlasts sambanova's stall, while the two proven
// free pools (gpt-oss-120b, codestral) still return 200. Honest A0-scale gate.
const CAP_TOKENS = Number(process.env.A0_CAP_TOKENS ?? "30000");
const CAP_TIMEOUT_MS = Number(process.env.A0_CAP_TIMEOUT_MS ?? "20000");

const CHAT_URL: Record<string, string> = {
  openrouter: "https://openrouter.ai/api/v1/chat/completions",
  groq: "https://api.groq.com/openai/v1/chat/completions",
  sambanova: "https://api.sambanova.ai/v1/chat/completions",
  mistral: "https://api.mistral.ai/v1/chat/completions",
  cerebras: "https://api.cerebras.ai/v1/chat/completions",
};

const DEFAULT_PRESETS: Preset[] = [
  {
    name: "coder",
    projectName: "canonclaw-coder",
    provider: "openrouter",
    mainModel: "qwen/qwen3-coder:free",
    utilModel: "openrouter/free",
    keyEnv: "API_KEY_OPENROUTER",
  },
  {
    name: "gptoss",
    projectName: "canonclaw-gptoss",
    provider: "openrouter",
    mainModel: "openai/gpt-oss-120b:free",
    utilModel: "openrouter/free",
    keyEnv: "API_KEY_OPENROUTER",
  },
  {
    name: "groq",
    projectName: "canonclaw-groq",
    provider: "groq",
    mainModel: "llama-3.3-70b-versatile",
    utilModel: "llama-3.1-8b-instant",
    keyEnv: "API_KEY_GROQ",
  },
  {
    name: "samba",
    projectName: "canonclaw-samba",
    provider: "sambanova",
    mainModel: "DeepSeek-V3.1",
    utilModel: "Meta-Llama-3.3-70B-Instruct",
    keyEnv: "API_KEY_SAMBANOVA",
  },
  {
    name: "mistral",
    projectName: "canonclaw-mistral",
    provider: "mistral",
    mainModel: "codestral-latest",
    utilModel: "open-mistral-nemo",
    keyEnv: "API_KEY_MISTRAL",
  },
];

const genCache: Record<string, GenProbe> = {};

async function getReport() {
  const keysByProvider = remapContainerKeys(
    parseProviderKeys(envTextToRecord(readFileSync(KEYS_ENV_PATH, "utf-8")))
  );
  const now = Date.now();

  for (const p of DEFAULT_PRESETS) {
    const cacheKey = `${p.provider}:${p.mainModel}`;
    if (!isFresh(genCache[cacheKey], now, TTL_MS)) {
      const key = keysByProvider[p.provider]?.[0];
      if (key) {
        genCache[cacheKey] = await probeCapacity(
          { id: p.provider, chatUrl: CHAT_URL[p.provider] },
          p.mainModel,
          key,
          { approxTokens: CAP_TOKENS, timeoutMs: CAP_TIMEOUT_MS }
        );
      }
    }
  }

  const live: Record<string, string[]> = {};
  const free: Record<string, string[]> = {};

  for (const p of DEFAULT_PRESETS) {
    (live[p.provider] ??= []).push(p.mainModel);
    (free[p.provider] ??= []).push(p.mainModel);
  }

  return buildHealthReport(
    DEFAULT_PRESETS,
    live,
    free,
    genCache,
    now,
    TTL_MS
  );
}

Bun.serve({
  port: PORT,
  async fetch(req) {
    const url = new URL(req.url);
    const path = url.pathname;

    if (path === "/healthz") {
      return new Response("ok");
    }

    const report = await getReport();

    if (path === "/health") {
      return Response.json(report);
    }

    if (path === "/recommend") {
      const n = Number(url.searchParams.get("n") ?? "1");
      if (n > 1) {
        return Response.json(fleetOrder(report.ranked, n));
      }
      return Response.json(report.recommendation);
    }

    if (path === "/presets") {
      return Response.json(report.presets);
    }

    return new Response("not found", { status: 404 });
  },
});

console.log(`a0-health on :${PORT}`);
