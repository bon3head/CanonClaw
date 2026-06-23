#!/usr/bin/env bun
/**
 * keys:check — multi-provider API-key smoke-test, free-model discovery, and best
 * reasoning-model recommendation for the ASH / Agent Zero rotation pool.
 *
 * Pure core is exported for unit tests; the CLI runs only under import.meta.main.
 * No new deps (Bun fetch). Key values are never printed — only fingerprints.
 */

/** Model ids that are free to use. OpenRouter: ":free" suffix or zero-priced; others: all. */
export function freeModelsOf(
  providerId: string,
  models: Array<{ id: string; pricing?: { prompt?: string; completion?: string } }>,
): string[] {
  if (providerId === "openrouter") {
    return models
      .filter(
        (m) =>
          m.id.endsWith(":free") ||
          (m.pricing != null &&
            Number(m.pricing.prompt ?? "NaN") === 0 &&
            Number(m.pricing.completion ?? "NaN") === 0),
      )
      .map((m) => m.id);
  }
  return models.map((m) => m.id);
}

/**
 * Ordered reasoning-capability priority (substring match against model ids,
 * case-insensitive). Highest first. Tune freely as catalogs evolve.
 */
export const REASONING_PRIORITY = [
  "deepseek-r1",
  "magistral",
  "qwq",
  "nemotron-3-ultra",
  "nemotron-3-super",
  "qwen3-235b",
  "qwen-3-235b",
  "qwen3-coder-480b",
  "kimi-k2",
  "gpt-oss-120b",
  "deepseek-v3",
  "deepseek",
  "nemotron",
  "llama-3.3-70b",
  "llama-3.1-405b",
  "qwen3-next-80b",
  "qwen3-32b",
  "mistral-large",
  "glm-4",
];

/**
 * Coding-capability priority (substring match, highest first) for agentic coding
 * workflows. Selected via recommendModel(..., { profile: "coding" }).
 */
export const CODING_PRIORITY = [
  "qwen3-coder-480b",
  "qwen3-coder",
  "deepseek-v3",
  "kimi-k2",
  "gpt-oss-120b",
  "glm-4.6",
  "glm-4",
  "devstral",
  "codestral",
  "deepseek-r1",
  "qwen3-235b",
  "qwen-3-235b",
  "llama-3.3-70b",
  "mistral-large",
];

function rankBest(
  live: Record<string, string[]>,
  ok: (provider: string, model: string) => boolean,
  priority: string[] = REASONING_PRIORITY,
): { provider: string; model: string; rank: number } | null {
  for (let rank = 0; rank < priority.length; rank++) {
    const needle = priority[rank].toLowerCase();
    for (const [provider, models] of Object.entries(live)) {
      const hit = models.find((m) => ok(provider, m) && m.toLowerCase().includes(needle));
      if (hit) return { provider, model: hit, rank };
    }
  }
  for (const [provider, models] of Object.entries(live)) {
    const hit = models.find((m) => ok(provider, m));
    if (hit) return { provider, model: hit, rank: -1 };
  }
  return null;
}

/**
 * Recommend the strongest reasoning model among LIVE providers, PREFERRING free
 * models (free is the priority). Returns { provider, model, free, rank } or null.
 * Never auto-applies; cost is surfaced via the `free` flag.
 */
export function recommendModel(
  liveModelsByProvider: Record<string, string[]>,
  freeModelsByProvider?: Record<string, string[]>,
  opts?: { profile?: "reasoning" | "coding" },
): { provider: string; model: string; free: boolean; rank: number } | null {
  const priority = opts?.profile === "coding" ? CODING_PRIORITY : REASONING_PRIORITY;
  const isFree = (p: string, m: string) =>
    !!freeModelsByProvider && (freeModelsByProvider[p] ?? []).includes(m);
  if (freeModelsByProvider) {
    const free = rankBest(liveModelsByProvider, (p, m) => isFree(p, m), priority);
    if (free) return { ...free, free: true };
  }
  const any = rankBest(liveModelsByProvider, () => true, priority);
  if (any) return { ...any, free: isFree(any.provider, any.model) };
  return null;
}

/** Map a "## HEADER ##" section name to a provider id (null = skip, e.g. EXTRA/MISC). */
export function providerFromHeader(name: string): string | null {
  const n = name.toLowerCase();
  if (/extra|misc|openwebui|open\s*web\s*ui/.test(n)) return null;
  if (/groq/.test(n)) return "groq";
  if (/open\s*router/.test(n)) return "openrouter";
  if (/cerebras/.test(n)) return "cerebras";
  if (/mistral/.test(n)) return "mistral";
  if (/nvidia/.test(n)) return "nvidia_nim";
  if (/sambanova/.test(n)) return "sambanova";
  if (/hugging\s*face/.test(n)) return "huggingface";
  if (/gemini/.test(n)) return "gemini";
  return null;
}

/**
 * Map our provider id to the Agent Zero service name used for the API_KEY_<SERVICE>
 * env var KAME reads. Only Gemini differs: A0 names the provider "google"
 * (litellm_provider gemini), so its keys live under API_KEY_GOOGLE.
 */
export function providerIdToA0Service(providerId: string): string {
  return providerId === "gemini" ? "google" : providerId;
}

/**
 * Reverse of providerIdToA0Service: map an A0 service name (as found in the
 * container's API_KEY_<SERVICE>) back to our provider id, so the right probe
 * spec/header is used. Only "google" differs (→ gemini); others pass through.
 */
export function a0ServiceToProviderId(service: string): string {
  return service === "google" ? "gemini" : service;
}

/**
 * Re-key a { a0Service: keys } map (from a container/shell API_KEY_<SERVICE> read)
 * into { providerId: keys } so each pool probes with the correct provider spec.
 */
export function remapContainerKeys(
  byA0Service: Record<string, string[]>,
): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const [service, keys] of Object.entries(byA0Service)) {
    out[a0ServiceToProviderId(service)] = keys;
  }
  return out;
}

/**
 * Extract the active chat/utility/embedding models from A0's _model_config as
 * "provider:name" strings (provider is the A0 service name, e.g. google/groq).
 * These name the KAME pools actually exercised by the running agent.
 */
export function activeModels(
  cfg: any,
): { chat?: string; utility?: string; embedding?: string } {
  const fmt = (m: any): string | undefined =>
    m?.provider && m?.name ? `${m.provider}:${m.name}` : undefined;
  return {
    chat: fmt(cfg?.chat_model),
    utility: fmt(cfg?.utility_model),
    embedding: fmt(cfg?.embedding_model),
  };
}

export interface KeyFileEntry {
  provider: string;
  label: string;
  key: string;
  usedOnA0: boolean;
}

/**
 * Redact API-key-like tokens from any human-facing string. Defense-in-depth: a key-file
 * annotation (the label) can itself contain a raw key, and labels flow into stdout/JSON
 * output — this guarantees no secret body reaches the terminal. Matches known provider
 * prefixes and any long opaque token; leaves ordinary labels ("Groq Key 1") untouched.
 */
export function maskSecrets(s: string): string {
  return s
    .replace(/(gsk_|sk-or-v1-|sk-proj-|sk-|AIza|nvapi-|csk-|hf_|r8_|AQ\.)[A-Za-z0-9_.\-]{6,}/g, (m) => `${m.slice(0, 4)}…`)
    .replace(/[A-Za-z0-9_\-]{32,}/g, (m) => `${m.slice(0, 4)}…`);
}

/** Parse the operator's annotated key file ("## PROVIDER ##" + "Label: key -- note"). */
export function parseKeysFile(text: string): KeyFileEntry[] {
  const out: KeyFileEntry[] = [];
  let provider: string | null = null;
  let collecting = false;
  for (const line of text.split(/\r?\n/)) {
    const h = line.match(/^\s*#{2,}\s*(.+?)\s*#{2,}\s*$/);
    if (h) {
      collecting = true;
      provider = providerFromHeader(h[1]);
      continue;
    }
    if (!collecting || !provider) continue;
    const kv = line.match(/^\s*([^:#]+?):\s*(\S.*)$/);
    if (!kv) continue;
    const key = kv[2].trim().split(/\s+/)[0]; // first token = the key (drops " -- note")
    if (!key || key.includes("@")) continue; // skip emails
    out.push({
      provider,
      label: maskSecrets(kv[1].trim()), // never let a key-file annotation leak a raw key into output
      key,
      usedOnA0: /used on:\s*a0/i.test(line),
    });
  }
  return out;
}

/**
 * Additively merge new keys into a dotenv text. For each provider, the new keys
 * are appended to API_KEY_<SERVICE> (deduped against the existing comma list);
 * never prunes. Non-key lines are preserved in place; new providers are appended.
 */
export function mergeKeysIntoEnv(
  existingEnvText: string,
  newByProvider: Record<string, string[]>,
): string {
  const lines = existingEnvText.split(/\r?\n/);
  const targets = new Map<string, string[]>(); // ENVVAR -> keys
  for (const [provider, keys] of Object.entries(newByProvider)) {
    targets.set(`API_KEY_${providerIdToA0Service(provider).toUpperCase()}`, keys);
  }
  const seen = new Set<string>();
  const merged = lines.map((line) => {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (!m || !targets.has(m[1])) return line;
    seen.add(m[1]);
    const existing = m[2] ? m[2].split(",").map((k) => k.trim()).filter(Boolean) : [];
    const all = [...new Set([...existing, ...targets.get(m[1])!])];
    return `${m[1]}=${all.join(",")}`;
  });
  for (const [envVar, keys] of targets) {
    if (!seen.has(envVar)) merged.push(`${envVar}=${[...new Set(keys)].join(",")}`);
  }
  return merged.join("\n");
}

/**
 * Rigorous "confirmed dead" predicate for --prune-dead. A key is dead ONLY if
 * EVERY probe (≥2 required) is an auth failure (401/403). Any transient signal —
 * 429 rate-limit, 5xx server error, timeout/network (status 0), or a single live
 * probe — means keep it. KAME already cools down transiently-failing keys.
 */
export function isConfirmedDead(probes: Array<{ alive: boolean; status: number }>): boolean {
  if (probes.length < 2) return false;
  return probes.every((p) => !p.alive && (p.status === 401 || p.status === 403));
}

/**
 * Remove specific keys from a dotenv's API_KEY_<SERVICE> comma lists (the inverse
 * of mergeKeysIntoEnv). deadByProvider is keyed by our provider id; the slot is
 * resolved via providerIdToA0Service. Non-target lines are preserved verbatim.
 */
export function pruneKeysFromEnv(
  envText: string,
  deadByProvider: Record<string, string[]>,
): string {
  const targets = new Map<string, Set<string>>(); // ENVVAR -> dead keys
  for (const [provider, keys] of Object.entries(deadByProvider)) {
    targets.set(`API_KEY_${providerIdToA0Service(provider).toUpperCase()}`, new Set(keys));
  }
  return envText
    .split(/\r?\n/)
    .map((line) => {
      const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
      if (!m || !targets.has(m[1])) return line;
      const dead = targets.get(m[1])!;
      const kept = m[2]
        .split(",")
        .map((k) => k.trim())
        .filter((k) => k && !dead.has(k));
      return `${m[1]}=${kept.join(",")}`;
    })
    .join("\n");
}

/** Redacted key id for logs: short prefix + last 4. Short keys are fully masked. */
export function fingerprint(key: string): string {
  if (key.length <= 8) return "****";
  return `${key.slice(0, 4)}…${key.slice(-4)}`;
}

/** Read API_KEY_<SERVICE> env vars into { provider: [keys] } (comma → round-robin). */
export function parseProviderKeys(
  env: Record<string, string | undefined>,
): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const [name, raw] of Object.entries(env)) {
    const m = name.match(/^API_KEY_(.+)$/);
    if (!m || !raw) continue;
    const provider = m[1].toLowerCase();
    const keys = [...new Set(raw.split(",").map((k) => k.trim()).filter(Boolean))];
    if (keys.length) out[provider] = keys;
  }
  return out;
}

/** Parse a dotenv text body into a { NAME: value } record (for parseProviderKeys). */
export function envTextToRecord(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m) out[m[1]] = m[2];
  }
  return out;
}

// ---------------------------------------------------------------------------
// I/O shell (only runs under the CLI; exercised by the live integration test).
// ---------------------------------------------------------------------------

import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

interface ProviderSpec {
  id: string;
  label: string;
  modelsUrl: string;
  validateUrl?: string; // defaults to modelsUrl
  freeAuto?: string; // e.g. "openrouter/free"
  headers?: (key: string) => Record<string, string>;
}

export const PROVIDERS: ProviderSpec[] = [
  { id: "groq", label: "Groq", modelsUrl: "https://api.groq.com/openai/v1/models" },
  {
    id: "openrouter",
    label: "OpenRouter",
    modelsUrl: "https://openrouter.ai/api/v1/models",
    validateUrl: "https://openrouter.ai/api/v1/key",
    freeAuto: "openrouter/free",
  },
  { id: "cerebras", label: "Cerebras", modelsUrl: "https://api.cerebras.ai/v1/models" },
  { id: "mistral", label: "Mistral", modelsUrl: "https://api.mistral.ai/v1/models" },
  { id: "nvidia_nim", label: "NVIDIA NIM", modelsUrl: "https://integrate.api.nvidia.com/v1/models" },
  { id: "sambanova", label: "SambaNova", modelsUrl: "https://api.sambanova.ai/v1/models" },
  {
    id: "huggingface",
    label: "HuggingFace",
    modelsUrl: "https://router.huggingface.co/v1/models",
    validateUrl: "https://huggingface.co/api/whoami-v2",
  },
  {
    id: "gemini",
    label: "Gemini",
    modelsUrl: "https://generativelanguage.googleapis.com/v1beta/models",
    headers: (key) => ({ "x-goog-api-key": key }),
  },
];

export function getHeaders(spec: ProviderSpec, key: string): Record<string, string> {
  if (spec.headers) return spec.headers(key);
  return { Authorization: `Bearer ${key}` };
}

/**
 * OpenRouter meta-routers worth surfacing to an agent when an OpenRouter key is
 * live (not auto-picked). `openrouter/bodybuilder` is deliberately excluded — it
 * builds request bodies, it is not a model to run the agent loop on.
 */
export const OPENROUTER_ROUTERS = [
  { slug: "openrouter/auto", purpose: "auto-routes to the best model for the prompt", cost: "pay-as-routed" },
  { slug: "openrouter/pareto-code", purpose: "tiered best coders (min_coding_score); ideal for agentic coding", cost: "pay-as-routed" },
  { slug: "openrouter/fusion", purpose: "multi-model panel + judge; highest quality", cost: "EXPENSIVE (sum of all panel completions)" },
  { slug: "openrouter/free", purpose: "auto-routes to a free model", cost: "free (low rate limits)" },
];

/** Default path to the operator key file (WSL mount of C:\_DEVELOPMENT\.secret\). */
export const DEFAULT_KEYS_FILE = "/mnt/c/_DEVELOPMENT/.secret/accs_n_keys_AI.txt";

interface KeyProbe {
  fp: string;
  alive: boolean;
  status: number;
  latency_ms: number;
  models: number;
  error?: string;
}

async function probeKey(spec: ProviderSpec, key: string): Promise<KeyProbe> {
  const fp = fingerprint(key);
  const url = spec.validateUrl ?? spec.modelsUrl;
  const t0 = Date.now();
  try {
    const r = await fetch(url, {
      headers: getHeaders(spec, key),
      signal: AbortSignal.timeout(15000),
    });
    const latency_ms = Date.now() - t0;
    const alive = r.status === 200;
    let models = 0;
    if (alive && url === spec.modelsUrl) {
      const j: any = await r.json().catch(() => ({}));
      const list = Array.isArray(j?.data) ? j.data : Array.isArray(j?.models) ? j.models : [];
      models = list.length;
    }
    return { fp, alive, status: r.status, latency_ms, models };
  } catch (e: any) {
    return { fp, alive: false, status: 0, latency_ms: Date.now() - t0, models: 0, error: String(e?.message ?? e) };
  }
}

async function fetchModels(spec: ProviderSpec, key: string): Promise<any[]> {
  try {
    const r = await fetch(spec.modelsUrl, {
      headers: getHeaders(spec, key),
      signal: AbortSignal.timeout(15000),
    });
    if (r.status !== 200) return [];
    const j: any = await r.json().catch(() => ({}));
    const list = Array.isArray(j?.data) ? j.data : Array.isArray(j?.models) ? j.models : [];
    return list.map((m: any) => ({
      ...m,
      id: m.id ?? m.name,
    }));
  } catch {
    return [];
  }
}

function readContainerEnv(): string {
  const r = spawnSync("docker", ["exec", "agent-zero", "sh", "-c", "cat /a0/usr/.env 2>/dev/null || true"], {
    encoding: "utf-8",
  });
  return r.stdout ?? "";
}

function writeContainerEnv(text: string): void {
  spawnSync("docker", ["exec", "-i", "agent-zero", "sh", "-c", "cat > /a0/usr/.env"], {
    input: text,
    encoding: "utf-8",
  });
}

/** Read A0's active model selection (_model_config/config.json) from the container. */
function readModelConfig(): any {
  const r = spawnSync(
    "docker",
    ["exec", "agent-zero", "sh", "-c", "cat /a0/usr/plugins/_model_config/config.json 2>/dev/null || true"],
    { encoding: "utf-8" },
  );
  try {
    return JSON.parse(r.stdout ?? "{}");
  } catch {
    return {};
  }
}

function parseArgs(argv: string[]): Record<string, string | boolean> {
  const a: Record<string, string | boolean> = {};
  for (let i = 0; i < argv.length; i++) {
    if (!argv[i].startsWith("--")) continue;
    const key = argv[i].slice(2);
    const next = argv[i + 1];
    if (next && !next.startsWith("--")) {
      a[key] = next;
      i++;
    } else {
      a[key] = true;
    }
  }
  return a;
}

async function main(): Promise<number> {
  const args = parseArgs(process.argv.slice(2));
  const json = !!args.json;

  // --- KAME-LOG mode: raw tail of KAME's runtime log lines (rotations/cooldowns) ---
  if (args["kame-log"]) {
    const n = typeof args["kame-log"] === "string" ? String(args["kame-log"]) : "60";
    const r = spawnSync("docker", ["logs", "--tail", n, "agent-zero"], { encoding: "utf-8" });
    const out = `${r.stdout ?? ""}${r.stderr ?? ""}`;
    const lines = out.split(/\r?\n/).filter((l) => /kame|🐢/i.test(l));
    console.log(lines.length ? lines.join("\n") : `  (no KAME lines in the last ${n} log lines)`);
    return 0;
  }

  // --- TEST-KEY mode: probe all keys for a single provider -------------------
  if (args["test-key"]) {
    const targetProvider = String(args["test-key"]).toLowerCase();
    const spec = PROVIDERS.find((p) => p.id === targetProvider);
    if (!spec) {
      console.error(`Unknown provider "${targetProvider}". Known: ${PROVIDERS.map((p) => p.id).join(", ")}`);
      return 1;
    }
    const keysFilePath = args["keys-file"] ? String(args["keys-file"]) : DEFAULT_KEYS_FILE;
    let fileText: string;
    try {
      fileText = readFileSync(keysFilePath, "utf-8");
    } catch (e: any) {
      console.error(`Cannot read key file: ${keysFilePath}\n  ${e.message}`);
      return 1;
    }
    const entries = parseKeysFile(fileText).filter((e) => e.provider === targetProvider);
    if (!entries.length) {
      console.error(`No keys found for provider "${targetProvider}" in ${keysFilePath}`);
      return 1;
    }
    const probes: Array<KeyProbe & { label: string }> = [];
    for (const entry of entries) {
      const probe = await probeKey(spec, entry.key);
      probes.push({ ...probe, label: entry.label });
    }
    const aliveKey = entries.find((_, i) => probes[i].alive);
    const models = aliveKey ? await fetchModels(spec, aliveKey.key) : [];
    const free = spec.id === "huggingface" ? [] : freeModelsOf(spec.id, models);
    const freeList = spec.freeAuto ? [spec.freeAuto, ...free] : free;
    const aliveCount = probes.filter((p) => p.alive).length;

    if (json) {
      console.log(JSON.stringify({
        provider: spec.id,
        label: spec.label,
        keys: probes.map((p) => ({
          label: p.label, fp: p.fp, alive: p.alive, status: p.status,
          latency_ms: p.latency_ms, models: p.models,
          ...(p.error ? { error: p.error } : {}),
        })),
        alive: aliveCount,
        total: probes.length,
        available_models: models.map((m: any) => m.id).filter(Boolean),
        free_models: freeList,
      }, null, 2));
      return aliveCount > 0 ? 0 : 1;
    }

    const pad = (s: any, n: number) => String(s).padEnd(n);
    console.log(`\n  ${spec.label.toUpperCase()} — single-provider key test`);
    console.log(`  ${"─".repeat(64)}`);
    console.log(`  ${pad("LABEL", 18)}${pad("FINGERPRINT", 14)}${pad("STATUS", 10)}${pad("LATENCY", 10)}MODELS`);
    console.log(`  ${"─".repeat(64)}`);
    for (const p of probes) {
      const status = p.alive ? "✓ alive" : `✗ ${p.status}`;
      console.log(
        `  ${pad(p.label, 18)}${pad(p.fp, 14)}${pad(status, 10)}${pad(p.latency_ms + "ms", 10)}${p.models || "-"}`,
      );
    }
    console.log(`  ${"─".repeat(64)}`);
    console.log(`  ${aliveCount}/${probes.length} keys alive\n`);
    if (freeList.length) {
      const showAll = spec.id === "openrouter";
      const display = showAll ? freeList : freeList.slice(0, 10);
      const extra = !showAll && freeList.length > 10 ? ` …(+${freeList.length - 10} more)` : "";
      console.log(`  FREE MODELS: ${display.join(", ")}${extra}`);
    }
    if (models.length) {
      console.log(`  TOTAL MODELS AVAILABLE: ${models.length}`);
    }
    console.log("");
    return aliveCount > 0 ? 0 : 1;
  }

  // --- source the keys -------------------------------------------------------
  let keysByProvider: Record<string, string[]> = {};
  let fileEntries: KeyFileEntry[] = [];
  if (args["keys-file"]) {
    fileEntries = parseKeysFile(readFileSync(String(args["keys-file"]), "utf-8"));
    for (const e of fileEntries) (keysByProvider[e.provider] ??= []).push(e.key);
  } else if (args.env) {
    // shell env follows A0's API_KEY_<SERVICE> naming → remap service ids to provider ids
    keysByProvider = remapContainerKeys(parseProviderKeys(process.env as Record<string, string | undefined>));
  } else {
    // default: --from-container (A0 service names, e.g. API_KEY_GOOGLE → gemini)
    keysByProvider = remapContainerKeys(parseProviderKeys(envTextToRecord(readContainerEnv())));
  }

  // --- PATCH mode: add alive, unused candidate keys into the A0 rotation pool -
  if (args.patch) {
    const candidates = fileEntries.length
      ? fileEntries.filter((e) => !e.usedOnA0)
      : Object.entries(keysByProvider).flatMap(([provider, ks]) =>
          ks.map((key) => ({ provider, label: fingerprint(key), key, usedOnA0: false })),
        );
    const aliveByProvider: Record<string, string[]> = {};
    for (const e of candidates) {
      const spec = PROVIDERS.find((p) => p.id === e.provider);
      if (!spec) continue;
      const probe = await probeKey(spec, e.key);
      console.error(`  [AGENT_INFO] Probe: provider=${e.provider} fp=${e.label} status=${probe.alive ? "ALIVE" : `dead(${probe.status})`}`);
      if (probe.alive) (aliveByProvider[e.provider] ??= []).push(e.key);
    }
    const merged = mergeKeysIntoEnv(readContainerEnv(), aliveByProvider);
    if (args["dry-run"]) {
      console.error("[AGENT_INFO] [dry-run] would patch:", Object.entries(aliveByProvider).map(([p, k]) => `${p}+${k.length}`).join(", ") || "(nothing)");
    } else {
      writeContainerEnv(merged);
      console.error("[AGENT_INFO] Patched into /a0/usr/.env:", Object.entries(aliveByProvider).map(([p, k]) => `${p}+${k.length}`).join(", ") || "(nothing)");
      if (args.restart) {
        spawnSync("docker", ["restart", "agent-zero"], { encoding: "utf-8" });
        console.error("[AGENT_INFO] agent-zero container restarted to reload .env");
      } else {
        console.error("[AGENT_INFO] Note: restart agent-zero to load the new keys, or pass --restart");
      }
    }
    return 0;
  }

  // --- PRUNE-DEAD mode: remove ONLY confirmed-dead (repeated auth-fail) keys ---
  if (args["prune-dead"]) {
    const containerKeys = remapContainerKeys(parseProviderKeys(envTextToRecord(readContainerEnv())));
    const deadByProvider: Record<string, string[]> = {};
    for (const [provider, keys] of Object.entries(containerKeys)) {
      const spec = PROVIDERS.find((p) => p.id === provider);
      if (!spec) continue;
      for (const key of keys) {
        const p1 = await probeKey(spec, key);
        // alive, or any non-auth failure (429/5xx/timeout) → keep; only auth-fail is suspect
        if (p1.alive || (p1.status !== 401 && p1.status !== 403)) continue;
        const p2 = await probeKey(spec, key); // second probe required to confirm
        if (isConfirmedDead([p1, p2])) {
          (deadByProvider[provider] ??= []).push(key);
          console.error(`  [AGENT_INFO] Pruning dead key: provider=${provider} fp=${fingerprint(key)} status=(${p1.status}/${p2.status})`);
        }
      }
    }
    const deadCount = Object.values(deadByProvider).reduce((n, k) => n + k.length, 0);
    const summary = Object.entries(deadByProvider).map(([p, k]) => `${p}-${k.length}`).join(", ") || "(nothing)";
    if (args["dry-run"]) {
      console.error(`[AGENT_INFO] [dry-run] prune-dead would remove: ${summary}`);
    } else {
      if (deadCount) writeContainerEnv(pruneKeysFromEnv(readContainerEnv(), deadByProvider));
      console.error(`[AGENT_INFO] prune-dead removed: ${summary}`);
      if (args.restart && deadCount) {
        spawnSync("docker", ["restart", "agent-zero"], { encoding: "utf-8" });
        console.error("[AGENT_INFO] agent-zero restarted after pruning");
      }
    }
    return 0;
  }

  // --- CHECK mode ------------------------------------------------------------
  const deep = !!args.deep;
  const profile: "reasoning" | "coding" = args.coding ? "coding" : "reasoning";
  const report: any = { checked_at: new Date().toISOString(), profile, providers: {}, openrouter_routers: [], recommendation: null, summary: {}, active: undefined };
  const liveModels: Record<string, string[]> = {};
  const freePool: Record<string, string[]> = {};
  let totalKeys = 0;
  let totalAlive = 0;
  let providersUp = 0;

  for (const spec of PROVIDERS) {
    const keys = keysByProvider[spec.id];
    if (!keys?.length) continue;
    const probes = await Promise.all(keys.map((k) => probeKey(spec, k)));
    const aliveKeys = keys.filter((_, i) => probes[i].alive);
    totalKeys += keys.length;
    totalAlive += aliveKeys.length;
    if (aliveKeys.length) providersUp++;

    // --deep: fetch each alive key's served-model list independently (catches a key
    // that authenticates but is quota-capped to 0 usable models).
    const perKeyModels = deep
      ? await Promise.all(keys.map((k, i) => (probes[i].alive ? fetchModels(spec, k) : Promise.resolve([]))))
      : [];

    const models = aliveKeys.length ? await fetchModels(spec, aliveKeys[0]) : [];
    // HuggingFace routes to paid inference providers → not claimed as free.
    const free = spec.id === "huggingface" ? [] : freeModelsOf(spec.id, models);
    freePool[spec.id] = free;
    if (models.length) liveModels[spec.id] = models.map((m: any) => m.id).filter(Boolean);

    report.providers[spec.id] = {
      label: spec.label,
      keys: probes.map((p, i) => ({
        fp: p.fp, alive: p.alive, status: p.status, latency_ms: p.latency_ms, models: p.models,
        ...(deep ? { models_list: (perKeyModels[i] ?? []).map((m: any) => m.id).filter(Boolean) } : {}),
        ...(p.error ? { error: p.error } : {}),
      })),
      alive: aliveKeys.length,
      total: keys.length,
      available: liveModels[spec.id] ?? [],
      free_models: spec.freeAuto ? [spec.freeAuto, ...free] : free,
    };
  }

  report.recommendation = recommendModel(liveModels, freePool, { profile });
  if (report.providers.openrouter?.alive) report.openrouter_routers = OPENROUTER_ROUTERS;
  report.summary = { providers_up: providersUp, total_keys: totalKeys, alive: totalAlive, dead: totalKeys - totalAlive };

  // --- active-model (KAME pool) awareness: only when reading from the container ---
  if (!args["keys-file"] && !args.env) {
    const active = activeModels(readModelConfig());
    const withPool: any = {};
    for (const slot of ["chat", "utility", "embedding"] as const) {
      const pm = active[slot];
      if (!pm) continue;
      const a0prov = pm.split(":")[0];
      const pool = report.providers[a0ServiceToProviderId(a0prov)];
      withPool[slot] = { model: pm, pool: pool ? `${pool.alive}/${pool.total}` : "0/0 (not in pool)" };
    }
    report.active = withPool;
  }

  if (json) {
    console.log(JSON.stringify(report, null, 2));
    return 0;
  }

  // ---- human-readable table ----
  const pad = (s: any, n: number) => String(s).padEnd(n);
  console.log(`\n  API KEY HEALTH — ${report.checked_at}`);
  console.log(`  ${"─".repeat(64)}`);
  console.log(`  ${pad("PROVIDER", 13)}${pad("KEYS", 7)}${pad("MODELS", 8)}${pad("FREE", 6)}STATUS`);
  console.log(`  ${"─".repeat(64)}`);
  for (const [, p] of Object.entries<any>(report.providers)) {
    const dead = p.keys.filter((k: any) => !k.alive).map((k: any) => `${k.fp}(${k.status})`);
    const status = dead.length ? `✗ dead: ${dead.join(", ")}` : "✓ all alive";
    console.log(
      `  ${pad(p.label, 13)}${pad(`${p.alive}/${p.total}`, 7)}${pad(p.available.length || "-", 8)}${pad(p.free_models.length || "-", 6)}${status}`,
    );
  }
  console.log(`  ${"─".repeat(64)}`);
  console.log(
    `  ${pad("TOTAL", 13)}${pad(`${report.summary.alive}/${report.summary.total_keys}`, 7)}${pad("", 8)}${pad("", 6)}${report.summary.providers_up} provider(s) up`,
  );

  // active KAME pools (the models the running agent actually rotates)
  if (report.active && Object.keys(report.active).length) {
    console.log(`\n  ACTIVE MODEL (KAME rotates these pools):`);
    for (const slot of ["chat", "utility", "embedding"] as const) {
      const a = report.active[slot];
      if (a) console.log(`    ${pad(slot + ":", 11)} ${pad(a.model, 44)} pool ${a.pool}`);
    }
  }

  // deep: per-key served-model counts (catches a key that auths but serves 0 models)
  if (deep) {
    console.log(`\n  DEEP — per-key served models:`);
    for (const [, p] of Object.entries<any>(report.providers)) {
      for (const k of p.keys) {
        const n = k.models_list ? k.models_list.length : 0;
        const mark = k.alive ? (n ? `${n} models` : "0 models ⚠") : `✗ ${k.status}`;
        console.log(`    ${pad(p.label, 12)} ${pad(k.fp, 14)} ${mark}`);
      }
    }
  }

  // free models — ALL for OpenRouter (the curated :free set); capped for others
  console.log(`\n  FREE MODELS (no cost — rate-limited):`);
  for (const [id, p] of Object.entries<any>(report.providers)) {
    if (!p.free_models.length) continue;
    const showAll = id === "openrouter";
    const list = showAll ? p.free_models : p.free_models.slice(0, 10);
    const extra = !showAll && p.free_models.length > 10 ? ` …(+${p.free_models.length - 10} more)` : "";
    console.log(`    ${pad(p.label + ":", 12)} ${list.join(", ")}${extra}`);
  }

  if (report.recommendation) {
    const rec = report.recommendation;
    console.log(`\n  ★ RECOMMENDED (${profile}, free-first): ${rec.provider} / ${rec.model}  [${rec.free ? "FREE" : "PAID 💲"}]`);
    console.log(`    apply manually: provider="${rec.provider}", name="${rec.model}"  →  /a0/usr/plugins/_model_config/config.json`);
  } else {
    console.log("\n  No live models found — provide/patch a working key.");
  }
  if (report.openrouter_routers.length) {
    console.log(`\n  OPENROUTER META-ROUTERS (not auto-picked):`);
    for (const rt of report.openrouter_routers) {
      const tag = /free/i.test(rt.cost) ? "FREE" : rt.cost.includes("EXPENSIVE") ? "$$$" : "PAID 💲";
      console.log(`    ${pad(rt.slug, 24)}${pad(`[${tag}]`, 9)}${rt.purpose}`);
    }
  }
  console.log("");
  return totalAlive > 0 ? 0 : 1;
}

if (import.meta.main) {
  main().then((code) => process.exit(code)).catch((e) => {
    console.error("check-api-keys error:", e);
    process.exit(1);
  });
}
