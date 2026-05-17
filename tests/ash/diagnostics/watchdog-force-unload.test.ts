import { describe, it, expect, mock, spyOn } from "bun:test";
import {
  DiagnosticsWatchdog,
  HANG_THRESHOLD_MS,
  type AgentHeartbeat,
  type WatchdogIntervention,
  type AuditSink,
  type Clock,
  type FrameProbe,
  type AgentState,
} from "@ash/watchdog";

describe("ASH Stage 2.6 — Diagnostics Watchdog force-unload with state dump", () => {
  it("detects hung subagent in reasoning state after 120s without heartbeat", () => {
    // ANTI-PATTERN: Hermes kills subagent process on timeout without state capture.
    // ASH SUPERIORITY: Watchdog dumps stack frames, records intervention to audit, enables recovery.

    let auditLog: WatchdogIntervention[] = [];
    const auditSink: AuditSink = {
      record: (intervention) => auditLog.push(intervention),
    };

    let currentTime = 0;
    const clock: Clock = () => currentTime;

    const capturedFrames: Record<string, string[]> = {
      agent1: ["main()", "reasoning()", "findPattern(query)"],
    };
    const frameProbe: FrameProbe = (subagentId) => capturedFrames[subagentId] || [];

    const watchdog = new DiagnosticsWatchdog(clock, auditSink, frameProbe);

    // Register a subagent in reasoning state at t=0
    const hb: AgentHeartbeat = {
      subagentId: "agent1",
      state: "reasoning" as AgentState,
      lastHeartbeatMs: 0,
    };
    watchdog.register(hb);

    // Advance clock past hang threshold (120s = 120000ms)
    currentTime = HANG_THRESHOLD_MS + 1;

    // Scan for hung agents
    const interventions = watchdog.scan();

    // ASSERTION: Watchdog detected the hang, captured stack frames, recorded to audit
    expect(interventions).toHaveLength(1);
    expect(interventions[0].subagentId).toBe("agent1");
    expect(interventions[0].reason).toContain("hung in reasoning");
    expect(interventions[0].stackDump.frames).toEqual([
      "main()",
      "reasoning()",
      "findPattern(query)",
    ]);
    expect(auditLog).toHaveLength(1);
    expect(auditLog[0]).toBe(interventions[0]);
  });

  it("does not flag agents in idle state after 120s (idle is not hang-prone)", () => {
    let auditLog: WatchdogIntervention[] = [];
    const auditSink: AuditSink = { record: (i) => auditLog.push(i) };
    let currentTime = 0;
    const clock: Clock = () => currentTime;
    const frameProbe: FrameProbe = () => [];

    const watchdog = new DiagnosticsWatchdog(clock, auditSink, frameProbe);

    // Register subagent in idle state
    watchdog.register({
      subagentId: "agent2",
      state: "idle" as AgentState,
      lastHeartbeatMs: 0,
    });

    currentTime = HANG_THRESHOLD_MS + 1;
    const interventions = watchdog.scan();

    // Idle agents never trigger hang detection
    expect(interventions).toHaveLength(0);
    expect(auditLog).toHaveLength(0);
  });

  it("resets heartbeat when subagent reports liveness", () => {
    let auditLog: WatchdogIntervention[] = [];
    const auditSink: AuditSink = { record: (i) => auditLog.push(i) };
    let currentTime = 0;
    const clock: Clock = () => currentTime;
    const frameProbe: FrameProbe = () => [];

    const watchdog = new DiagnosticsWatchdog(clock, auditSink, frameProbe);

    watchdog.register({
      subagentId: "agent3",
      state: "io" as AgentState,
      lastHeartbeatMs: 0,
    });

    // Advance near threshold, then heartbeat resets the clock
    currentTime = HANG_THRESHOLD_MS - 1000;
    watchdog.heartbeat("agent3", "io");

    // Move to just after old threshold — should NOT hang because heartbeat was recent
    currentTime = HANG_THRESHOLD_MS + 500;
    const interventions = watchdog.scan();

    expect(interventions).toHaveLength(0);
    expect(auditLog).toHaveLength(0);
  });

  it("force-unload removes stalled subagent and records unload intervention", () => {
    let auditLog: WatchdogIntervention[] = [];
    const auditSink: AuditSink = { record: (i) => auditLog.push(i) };
    let currentTime = 0;
    const clock: Clock = () => currentTime;

    const probeFrames: Record<string, string[]> = {
      agent4: ["main()", "stalled_context()"],
    };
    const frameProbe: FrameProbe = (id) => probeFrames[id] || [];

    const watchdog = new DiagnosticsWatchdog(clock, auditSink, frameProbe);

    watchdog.register({
      subagentId: "agent4",
      state: "reasoning" as AgentState,
      lastHeartbeatMs: 0,
    });

    // Detect hang
    currentTime = HANG_THRESHOLD_MS + 1;
    watchdog.scan();

    // Now force-unload
    const unloadResult = watchdog.forceUnload("agent4");

    expect(unloadResult.unloaded).toBe(true);
    expect(unloadResult.vramReclaimed).toBe(true);

    // Audit should record the force-unload intervention
    const unloadAudit = auditLog.find((a) => a.reason.includes("force-unload"));
    expect(unloadAudit).toBeDefined();
    expect(unloadAudit!.stackDump.frames).toEqual(["main()", "stalled_context()"]);

    // Subsequent scan should not re-flag the unloaded agent
    currentTime += 100;
    const interventions = watchdog.scan();
    expect(interventions).toHaveLength(0);
  });

  it("marks hung agent as stalled to prevent re-intervention on same hang", () => {
    let auditLog: WatchdogIntervention[] = [];
    const auditSink: AuditSink = { record: (i) => auditLog.push(i) };
    let currentTime = 0;
    const clock: Clock = () => currentTime;
    const frameProbe: FrameProbe = () => ["frame1"];

    const watchdog = new DiagnosticsWatchdog(clock, auditSink, frameProbe);

    watchdog.register({
      subagentId: "agent5",
      state: "reasoning" as AgentState,
      lastHeartbeatMs: 0,
    });

    // First scan detects hang
    currentTime = HANG_THRESHOLD_MS + 1;
    let interventions = watchdog.scan();
    expect(interventions).toHaveLength(1);
    expect(auditLog).toHaveLength(1);

    // Second scan does NOT re-intervene because agent is now stalled (not reasoning/io)
    currentTime += 1000;
    interventions = watchdog.scan();
    expect(interventions).toHaveLength(0);
    expect(auditLog).toHaveLength(1); // No new audit entry
  });

  it("handles multiple hung subagents in single scan", () => {
    let auditLog: WatchdogIntervention[] = [];
    const auditSink: AuditSink = { record: (i) => auditLog.push(i) };
    let currentTime = 0;
    const clock: Clock = () => currentTime;
    const frameProbe: FrameProbe = (id) => [`frame_${id}`];

    const watchdog = new DiagnosticsWatchdog(clock, auditSink, frameProbe);

    watchdog.register({
      subagentId: "agentA",
      state: "reasoning" as AgentState,
      lastHeartbeatMs: 0,
    });
    watchdog.register({
      subagentId: "agentB",
      state: "io" as AgentState,
      lastHeartbeatMs: 0,
    });
    watchdog.register({
      subagentId: "agentC",
      state: "idle" as AgentState,
      lastHeartbeatMs: 0,
    });

    currentTime = HANG_THRESHOLD_MS + 1;
    const interventions = watchdog.scan();

    // Only hang-prone states (reasoning, io) are detected; idle is ignored
    expect(interventions).toHaveLength(2);
    expect(interventions.map((i) => i.subagentId)).toContain("agentA");
    expect(interventions.map((i) => i.subagentId)).toContain("agentB");
    expect(auditLog).toHaveLength(2);
  });
});
