/**
 * Hierarchical Memory Isolation types (MASTER_SPEC §2.7).
 *
 * Every external tool call or untrusted ingestion runs in an ephemeral worker
 * whose traces are firewalled from the sovereign semantic memory and purged on
 * completion — the AgentSys hierarchical-isolation pattern (0.78% ASR).
 */

export type WorkerStatus = "active" | "purged";

export interface WorkerSpec {
  taskId: string;
  reason: "external_tool_call" | "untrusted_ingestion";
}

export class IsolationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "IsolationError";
  }
}
