import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export type WriteServerConfigFn = (
  projectDir: string,
  proxyBaseUrl: string,
  model: string,
  plugins?: string[],
) => void;

// Writes .opencode/opencode.jsonc pointing OpenCode at our LiteLLM proxy
// (OpenAI-compatible) with an optional, flat list of plugin module names.
// Plugins are optional/degradable — the adapter wraps this call so a failure
// here never fails the run (it proceeds with zero plugins).
export function writeServerConfig(
  projectDir: string,
  proxyBaseUrl: string,
  model: string,
  plugins: string[] = [],
): void {
  const dir = join(projectDir, ".opencode");
  mkdirSync(dir, { recursive: true });
  const cfg: Record<string, unknown> = {
    provider: {
      "canonclaw-proxy": {
        npm: "@ai-sdk/openai-compatible",
        options: { baseURL: proxyBaseUrl, apiKey: process.env.LITELLM_KEY ?? "sk-noauth" },
        models: { [model.split("/").slice(1).join("/") || model]: {} },
      },
    },
    model,
  };
  if (plugins.length > 0) cfg.plugin = plugins;
  writeFileSync(join(dir, "opencode.jsonc"), JSON.stringify(cfg, null, 2));
}
