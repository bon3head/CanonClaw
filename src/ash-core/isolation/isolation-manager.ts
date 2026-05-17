/**
 * Isolation Manager (MASTER_SPEC §2.7).
 *
 * Spawns ephemeral workers strictly sequentially — only one may hold the GPU
 * context at a time — and guarantees worker traces never reach the sovereign
 * semantic memory.
 */
import { EphemeralWorker } from "./worker";
import { IsolationError, type WorkerSpec } from "./types";

export class IsolationManager {
  private active: EphemeralWorker | null = null;
  private readonly workers = new Map<string, EphemeralWorker>();
  /** The sovereign semantic memory — workers can never write here. */
  private readonly semantic: string[] = [];

  /** Spawn an ephemeral worker. Throws if the GPU context is already held. */
  spawnWorker(spec: WorkerSpec): EphemeralWorker {
    if (this.active) {
      throw new IsolationError(
        "a worker already holds the GPU context — ephemeral workers are strictly sequential",
      );
    }
    const worker = new EphemeralWorker(spec);
    this.active = worker;
    this.workers.set(worker.id, worker);
    return worker;
  }

  /** Complete a worker: purge its episodic log and free the GPU context. */
  completeWorker(workerId: string): void {
    const worker = this.workers.get(workerId);
    if (!worker) throw new IsolationError(`unknown worker: ${workerId}`);
    worker.purge(); // traces are destroyed — never promoted to semantic memory
    if (this.active?.id === workerId) this.active = null;
  }

  activeWorkerCount(): number {
    return this.active ? 1 : 0;
  }

  /** A read-only view of the sovereign semantic memory. */
  semanticMemory(): readonly string[] {
    return [...this.semantic];
  }
}
