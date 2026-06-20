import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { ExecutorTask, ExecutorResult, ExecutorAdapter } from "./executorPort";

export type SpawnFn = (
  cmd: string,
  args: string[],
  opts: { cwd?: string; encoding?: string },
) => { status: number | null; stdout: string; stderr: string };
export type WriteConfigFn = (projectDir: string, proxyBaseUrl: string, model: string) => void;

// Writes .opencode/opencode.jsonc pointing OpenCode at our LiteLLM proxy (OpenAI-compatible).
export function defaultWriteConfig(projectDir: string, proxyBaseUrl: string, model: string): void {
  const dir = join(projectDir, ".opencode");
  mkdirSync(dir, { recursive: true });
  const cfg = {
    provider: {
      "canonclaw-proxy": {
        npm: "@ai-sdk/openai-compatible",
        options: { baseURL: proxyBaseUrl, apiKey: process.env.LITELLM_KEY ?? "sk-noauth" },
        models: { [model.split("/").slice(1).join("/") || model]: {} },
      },
    },
    model,
  };
  writeFileSync(join(dir, "opencode.jsonc"), JSON.stringify(cfg, null, 2));
}

export class OpenCodeAdapter implements ExecutorAdapter {
  readonly name = "opencode";
  constructor(private spawn: SpawnFn, private writeConfig: WriteConfigFn = defaultWriteConfig) {}

  async run(task: ExecutorTask, proxyBaseUrl: string): Promise<ExecutorResult> {
    this.writeConfig(task.projectDir, proxyBaseUrl, task.modelName);
    const before = this.spawn("git", ["rev-parse", "HEAD"], { cwd: task.projectDir, encoding: "utf-8" });
    const beforeSha = (before.stdout ?? "").trim();
    const run = this.spawn(
      "opencode",
      ["run", "--dir", task.projectDir, "--model", task.modelName, "--format", "json", task.prompt],
      { cwd: task.projectDir, encoding: "utf-8" },
    );
    const diff = this.spawn("git", ["diff", beforeSha], { cwd: task.projectDir, encoding: "utf-8" });
    return { ok: run.status === 0, diff: diff.stdout ?? "", output: (run.stdout ?? "") + (run.stderr ?? "") };
  }
}
