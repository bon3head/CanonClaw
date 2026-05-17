/**
 * Diagnostics Watchdog (MASTER_SPEC §2.6).
 *
 * Flags any subagent stuck in a Reasoning or IO state past the 120s heartbeat
 * threshold, dumps its stack frames, and can force-unload the stalled context
 * to reclaim the 8GB VRAM pool. Every intervention hits the audit plane.
 */
import type {
  AgentHeartbeat,
  AgentState,
  AuditSink,
  Clock,
  FrameProbe,
  WatchdogIntervention,
} from "./types";

/** A subagent silent for longer than this (ms) is considered hung. */
export const HANG_THRESHOLD_MS = 120_000;

const HANG_PRONE: ReadonlySet<AgentState> = new Set<AgentState>(["reasoning", "io"]);

export class DiagnosticsWatchdog {
  private readonly clock: Clock;
  private readonly audit: AuditSink;
  private readonly probe: FrameProbe;
  private readonly agents = new Map<string, AgentHeartbeat>();

  constructor(clock: Clock, audit: AuditSink, probe: FrameProbe) {
    this.clock = clock;
    this.audit = audit;
    this.probe = probe;
  }

  register(hb: AgentHeartbeat): void {
    this.agents.set(hb.subagentId, { ...hb });
  }

  /** A subagent reports liveness — resets its heartbeat clock. */
  heartbeat(subagentId: string, state: AgentState): void {
    this.agents.set(subagentId, {
      subagentId,
      state,
      lastHeartbeatMs: this.clock(),
    });
  }

  /** Flag every hung subagent: dump frames, audit the intervention, mark stalled. */
  scan(): WatchdogIntervention[] {
    const now = this.clock();
    const interventions: WatchdogIntervention[] = [];
    for (const hb of this.agents.values()) {
      if (!HANG_PRONE.has(hb.state)) continue;
      if (now - hb.lastHeartbeatMs <= HANG_THRESHOLD_MS) continue;

      const intervention: WatchdogIntervention = {
        subagentId: hb.subagentId,
        reason: `hung in ${hb.state} for ${now - hb.lastHeartbeatMs}ms without a heartbeat`,
        stackDump: { subagentId: hb.subagentId, frames: this.probe(hb.subagentId), atMs: now },
        atMs: now,
      };
      hb.state = "stalled";
      this.audit.record(intervention);
      interventions.push(intervention);
    }
    return interventions;
  }

  /** Force-unload a stalled context, reclaiming its slice of the VRAM pool. */
  forceUnload(subagentId: string): { unloaded: boolean; vramReclaimed: boolean } {
    const hb = this.agents.get(subagentId);
    if (!hb) return { unloaded: false, vramReclaimed: false };

    const now = this.clock();
    this.audit.record({
      subagentId,
      reason: "force-unload of a stalled context to reclaim VRAM",
      stackDump: { subagentId, frames: this.probe(subagentId), atMs: now },
      atMs: now,
    });
    this.agents.delete(subagentId);
    return { unloaded: true, vramReclaimed: true };
  }
}
