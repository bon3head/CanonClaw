/**
 * Ephemeral worker agent (MASTER_SPEC §2.7).
 *
 * Owns its own episodic trace log. Traces are never promoted; the log is
 * purged when the worker completes, so untrusted context cannot leak.
 */
import { randomBytes } from "node:crypto";
import type { WorkerSpec, WorkerStatus } from "./types";

export class EphemeralWorker {
  readonly id: string;
  readonly spec: WorkerSpec;
  status: WorkerStatus;
  private episodic: string[] = [];

  constructor(spec: WorkerSpec) {
    this.id = randomBytes(8).toString("hex");
    this.spec = spec;
    this.status = "active";
  }

  /** Append a line to the worker's private episodic log. */
  recordTrace(line: string): void {
    this.episodic.push(line);
  }

  episodicLog(): readonly string[] {
    return [...this.episodic];
  }

  /** Purge the episodic log and mark the worker spent. */
  purge(): void {
    this.episodic = [];
    this.status = "purged";
  }
}
