/**
 * Hierarchical Memory Isolation types (MASTER_SPEC §2.7).
 *
 * Every external tool call or untrusted ingestion runs in an ephemeral worker
 * whose traces are firewalled from the sovereign semantic memory and purged on
 * completion — the AgentSys hierarchical-isolation pattern (0.78% ASR).
 *
 * Hierarchical quota vouchers ensure sub-agents receive % of parent budget;
 * recursive spawning is prevented via quota propagation (child gets 50% tokens, 75% operations).
 */

export type WorkerStatus = "active" | "purged";

export interface WorkerSpec {
  taskId: string;
  reason: "external_tool_call" | "untrusted_ingestion";
}

export interface QuotaVoucher {
  tokens: number;
  operations: number;
  parentId: string | null;
  hierarchyLevel: number; // 0 = root, 1 = child, 2 = grandchild, ...
}

export interface WorkerContext {
  id: string;
  quota: QuotaVoucher;
  spent: { tokens: number; operations: number };
  traces: string[]; // Purged on completion
}

export class IsolationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "IsolationError";
  }
}

export class QuotaExceeded extends Error {
  constructor(
    message: string,
    public spent: { tokens: number; operations: number },
    public quota: QuotaVoucher,
  ) {
    super(message);
    this.name = "QuotaExceeded";
  }
}
