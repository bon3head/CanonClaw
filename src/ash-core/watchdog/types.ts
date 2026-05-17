/**
 * Diagnostics Watchdog types (MASTER_SPEC §2.6).
 *
 * Solves the Hermes "Opaque Hang" (Issue #14726): a subagent stuck without a
 * heartbeat gets a high-fidelity stack dump and a force-unload, instead of a
 * silent 0-API-call timeout.
 */

export type AgentState = "idle" | "reasoning" | "io" | "stalled";

export interface AgentHeartbeat {
  subagentId: string;
  state: AgentState;
  /** Timestamp (ms) of the last heartbeat. */
  lastHeartbeatMs: number;
}

export interface StackDump {
  subagentId: string;
  frames: string[];
  atMs: number;
}

export interface WatchdogIntervention {
  subagentId: string;
  reason: string;
  stackDump: StackDump;
  atMs: number;
}

/** The audit plane the watchdog writes every intervention to. */
export interface AuditSink {
  record(intervention: WatchdogIntervention): void;
}

/** A monotonic clock — injected so hang detection is deterministically testable. */
export type Clock = () => number;

/** Probes a live subagent for its current stack frames. */
export type FrameProbe = (subagentId: string) => string[];
