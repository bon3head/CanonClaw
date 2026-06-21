import type { ExecutorTask, ExecutorResult, ExecutorAdapter } from "./executorPort";
import type { ServerManager, OpencodeClientLike, FileDiff } from "./opencodeClient";
import { writeServerConfig, type WriteServerConfigFn } from "./writeOpencodeConfig";
import { assertFreeOnly } from "../inference/freeOnlyGuard";

// The free-any router group: a provider-error fallback that stays free-only.
export const FALLBACK_MODEL = "openrouter/openrouter/free";
const DEFAULT_TIMEOUT_MS = 180_000;

export function renderUnifiedDiff(diffs: FileDiff[]): string {
  return diffs.map((d) => d.patch).join("\n");
}

// Sentinel rejected by the per-attempt timeout race.
class PromptTimeout extends Error {}

// One discriminated outcome of a single prompt attempt.
type Attempt =
  | { kind: "ok"; diff: string; output: string }
  | { kind: "timeout" }
  | { kind: "structured" } // StructuredOutputError — not provider-recoverable, no fallback
  | { kind: "provider-error"; output: string };

export interface OpenCodeServerAdapterOpts {
  plugins?: string[];
  timeoutMs?: number;
  writeConfig?: WriteServerConfigFn;
  fallbackModel?: string;
}

// Server-backed executor: drives a persistent `opencode serve` (via the injected
// ServerManager/OpencodeClientLike port) instead of cold-booting `opencode run`
// per task. Implements the same ExecutorAdapter contract as the CLI adapter.
export class OpenCodeServerAdapter implements ExecutorAdapter {
  readonly name = "opencode-server";
  private plugins: string[];
  private timeoutMs: number;
  private writeConfig: WriteServerConfigFn;
  private fallbackModel: string;

  constructor(private serverManager: ServerManager, opts: OpenCodeServerAdapterOpts = {}) {
    this.plugins = opts.plugins ?? [];
    this.timeoutMs = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.writeConfig = opts.writeConfig ?? writeServerConfig;
    this.fallbackModel = opts.fallbackModel ?? FALLBACK_MODEL;
  }

  async run(task: ExecutorTask, proxyBaseUrl: string): Promise<ExecutorResult> {
    assertFreeOnly([task.modelName]);
    this.tryWriteConfig(task.projectDir, proxyBaseUrl, task.modelName);

    const handle = await this.serverManager.ensureServer();
    const client = handle.client;

    let attempt = await this.attemptOnce(client, task.prompt, task.modelName);
    // Provider errors get one fallback to the free-any router; timeouts and
    // structured-output errors do not (a slower/identical model won't help).
    // The fallback runs on a FRESH session — never re-prompts a session the
    // server may have marked errored/terminal.
    if (attempt.kind === "provider-error" && task.modelName !== this.fallbackModel) {
      assertFreeOnly([this.fallbackModel]);
      attempt = await this.attemptOnce(client, task.prompt, this.fallbackModel);
    }
    return this.toResult(attempt);
  }

  // Plugins are best-effort: if writing the plugin-bearing config fails (a bad
  // or unavailable plugin module), retry once with zero plugins so a plugin
  // problem never fails the run. A second failure degrades to no config at all.
  private tryWriteConfig(dir: string, base: string, model: string): void {
    try {
      this.writeConfig(dir, base, model, this.plugins);
    } catch {
      try {
        this.writeConfig(dir, base, model, []);
      } catch {
        /* degrade to no config — the server falls back to its own defaults */
      }
    }
  }

  private toResult(attempt: Attempt): ExecutorResult {
    if (attempt.kind === "ok") return { ok: true, diff: attempt.diff, output: attempt.output };
    if (attempt.kind === "timeout") {
      return { ok: false, diff: "", output: `timeout after ${this.timeoutMs}ms` };
    }
    if (attempt.kind === "structured") {
      return { ok: false, diff: "", output: "StructuredOutputError" };
    }
    return { ok: false, diff: "", output: attempt.output };
  }

  // Runs one prompt on its OWN fresh session and always deletes it (no leaks).
  // The injected client's prompt must honor `signal` for the timeout to truly
  // interrupt the in-flight request server-side (verified by the live smoke test).
  private async attemptOnce(
    client: OpencodeClientLike,
    prompt: string,
    model: string,
  ): Promise<Attempt> {
    const session = await client.session.create();
    const ac = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        ac.abort();
        reject(new PromptTimeout());
      }, this.timeoutMs);
    });
    try {
      const res = await Promise.race([
        client.session.prompt({
          sessionId: session.id,
          parts: [{ type: "text", text: prompt }],
          model,
          signal: ac.signal,
        }),
        timeout,
      ]);
      if (res.errorName === "StructuredOutputError") return { kind: "structured" };
      if (res.errorName) return { kind: "provider-error", output: res.errorName };
      const diffs = await client.session.diff(session.id);
      return {
        kind: "ok",
        diff: renderUnifiedDiff(diffs),
        output: res.text + (res.structured ? JSON.stringify(res.structured) : ""),
      };
    } catch (e) {
      if (e instanceof PromptTimeout) {
        await client.session.abort(session.id).catch(() => {});
        return { kind: "timeout" };
      }
      return { kind: "provider-error", output: (e as Error).message };
    } finally {
      if (timer) clearTimeout(timer);
      await client.session.delete(session.id).catch(() => {});
    }
  }
}
