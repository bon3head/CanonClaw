// Narrow injected port over the OpenCode server SDK. The adapter depends ONLY on
// these shapes so its orchestration is unit-testable without a live server; the
// concrete @opencode-ai/sdk binding lives in openCodeServerManager.ts and is
// exercised by the gated smoke test. See
// docs/superpowers/specs/2026-06-21-opencode-server-adapter-design.md §2/§4.

// A single file's change as returned by GET /session/:id/diff.
export interface FileDiff {
  path: string;
  patch: string;
}

export interface PromptArgs {
  sessionId: string;
  parts: Array<{ type: "text"; text: string }>;
  model: string; // free-only; provider/model form
  format?: { type: "json_schema"; schema: unknown };
  signal?: AbortSignal;
}

export interface PromptResult {
  text: string;
  structured?: unknown;
  // Set to the server's error name (e.g. "StructuredOutputError", "ProviderError")
  // when the prompt completed with a recoverable error rather than rejecting.
  errorName?: string;
}

export interface OpencodeClientLike {
  session: {
    create(): Promise<{ id: string }>;
    prompt(args: PromptArgs): Promise<PromptResult>;
    diff(sessionId: string): Promise<FileDiff[]>; // GET /session/:id/diff
    abort(sessionId: string): Promise<void>; // POST /session/:id/abort
    delete(sessionId: string): Promise<void>; // DELETE /session/:id
  };
}

export interface ServerHandle {
  baseUrl: string;
  client: OpencodeClientLike;
}

export interface ServerManager {
  ensureServer(): Promise<ServerHandle>; // boots once, reuses, health-checks on reuse
  dispose(): Promise<void>;
}
