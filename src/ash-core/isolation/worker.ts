/**
 * Ephemeral worker agent (MASTER_SPEC §2.7).
 *
 * Owns its own episodic trace log and a hierarchical quota voucher.
 * Traces are never promoted; the log is purged when the worker completes,
 * so untrusted context cannot team notes.
 *
 * Hierarchical quotas prevent token bombs: child gets 50% of parent tokens,
 * 75% of operations. Grandchildren get further fractions, exponentially decaying.
 */
import { randomBytes } from "node:crypto";
import type { WorkerSpec, WorkerStatus, QuotaVoucher, WorkerContext } from "./types";
import { QuotaExceeded } from "./types";

export class EphemeralWorker {
  readonly id: string;
  readonly spec: WorkerSpec;
  status: WorkerStatus;
  private episodic: string[] = [];
  private context: WorkerContext;

  constructor(spec: WorkerSpec, parentQuota?: QuotaVoucher) {
    this.id = randomBytes(8).toString("hex");
    this.spec = spec;
    this.status = "active";

    // Derive child quota from parent (or use root defaults)
    if (parentQuota) {
      const childQuota: QuotaVoucher = {
        tokens: Math.floor(parentQuota.tokens * 0.5), // 50% of parent
        operations: Math.floor(parentQuota.operations * 0.75), // 75% of parent
        parentId: parentQuota.parentId,
        hierarchyLevel: parentQuota.hierarchyLevel + 1,
      };
      this.context = {
        id: this.id,
        quota: childQuota,
        spent: { tokens: 0, operations: 0 },
        traces: [],
      };
    } else {
      // Root worker with default quota
      this.context = {
        id: this.id,
        quota: {
          tokens: 10000,
          operations: 1000,
          parentId: null,
          hierarchyLevel: 0,
        },
        spent: { tokens: 0, operations: 0 },
        traces: [],
      };
    }
  }

  /** Get the worker's quota voucher. */
  get quota(): QuotaVoucher {
    return this.context.quota;
  }

  /** Get the worker's spent budget. */
  get spent(): { tokens: number; operations: number } {
    return { ...this.context.spent };
  }

  /** Get the worker's traces. */
  get traces(): readonly string[] {
    return [...this.context.traces];
  }

  /** Append a line to the worker's private episodic log. */
  recordTrace(line: string): void {
    this.episodic.push(line);
    this.context.traces.push(line);
  }

  episodicLog(): readonly string[] {
    return [...this.episodic];
  }

  /**
   * Execute a task within the quota envelope.
   * Throws QuotaExceeded if the token budget is exhausted.
   * Assumes ~100 tokens per execution.
   */
  async executeTask<T>(task: () => Promise<T>): Promise<T> {
    // Check quota before execution
    if (this.context.spent.tokens >= this.context.quota.tokens) {
      throw new QuotaExceeded(
        `Worker quota exceeded: ${this.context.spent.tokens} / ${this.context.quota.tokens} tokens`,
        this.context.spent,
        this.context.quota,
      );
    }

    // Execute task
    const result = await task();

    // Track tokens (stub: assume ~100 tokens per call)
    this.context.spent.tokens += 100;
    this.context.spent.operations++;

    return result;
  }

  /** Purge the episodic log and mark the worker spent. */
  purge(): void {
    this.episodic = [];
    this.context.traces = [];
    this.status = "purged";
  }

  /**
   * Alias for purge() to match the broader disposal pattern.
   * Clears all worker-generated context and marks the worker as spent.
   */
  dispose(): void {
    this.purge();
  }
}
