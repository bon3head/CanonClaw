/**
 * Secret loader — clean-room of openrouter-mcp bin/secure-credentials.js, keeping
 * ONLY the priority-resolution + masking + format-validation (no keytar/AES port;
 * YAGNI for a local-first solo harness). Free-tier keys come from
 * /mnt/c/_DEVELOPMENT/.secret/ or the environment; NEVER log a raw key — always
 * mask it. Pure + injectable for tests.
 */

/** Mask a key for logs: first 8 + last 4 chars; fully redacted if too short. */
export function maskApiKey(key: string): string {
  if (!key || key.length < 12) return "****";
  return `${key.slice(0, 8)}...${key.slice(-4)}`;
}

export interface KeyValidation {
  valid: boolean;
  error?: string;
}

/**
 * Format-validate a key. Deviation from the source: CanonClaw is multi-provider
 * (openrouter sk-or-, groq gsk_, cerebras, sambanova...), so we do NOT hard-require
 * the OpenRouter "sk-or-" prefix — only presence, a minimum length, and a safe
 * charset (alphanumeric, dash, underscore).
 */
export function validateApiKey(key: string): KeyValidation {
  if (!key || typeof key !== "string") return { valid: false, error: "key required" };
  const k = key.trim();
  if (k.length < 20) return { valid: false, error: "key too short" };
  if (!/^[A-Za-z0-9\-_]+$/.test(k)) return { valid: false, error: "key contains invalid characters" };
  return { valid: true };
}

export type KeySource = "env" | "secret-file" | null;
export interface ResolvedKey {
  key: string | null;
  source: KeySource;
}
export interface ResolveDeps {
  env?: Record<string, string | undefined>;
  readSecret?: (name: string) => string | null;
}

const SECRET_DIR = "/mnt/c/_DEVELOPMENT/.secret";

function defaultReadSecret(name: string): string | null {
  try {
    // Lazy fs access so the pure helpers above stay import-light + test-injectable.
    const fs = require("node:fs") as typeof import("node:fs");
    const path = `${SECRET_DIR}/${name}`;
    return fs.existsSync(path) ? fs.readFileSync(path, "utf-8") : null;
  } catch {
    return null;
  }
}

/**
 * Resolve a key by NAME with priority: process env first (runtime override), then
 * the sanctioned secret dir (/mnt/c/_DEVELOPMENT/.secret/<name>). Never logs the
 * value — callers mask via maskApiKey. Sources are injectable for tests.
 */
export function resolveApiKey(name: string, deps: ResolveDeps = {}): ResolvedKey {
  const env = deps.env ?? process.env;
  const fromEnv = env[name];
  if (fromEnv && fromEnv.trim()) return { key: fromEnv.trim(), source: "env" };

  const readSecret = deps.readSecret ?? defaultReadSecret;
  const fromFile = readSecret(name);
  if (fromFile && fromFile.trim()) return { key: fromFile.trim(), source: "secret-file" };

  return { key: null, source: null };
}
