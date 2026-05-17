import { test, expect } from "bun:test";
import { DiagnosticsWatchdog } from "@ash/watchdog/watchdog";
import { mutableClock } from "../../_helpers/clock";

const recordingAudit = () => {
  const records: unknown[] = [];
  return { records, record: (i: unknown) => records.push(i) };
};
const frameProbe = (id: string) => [`#0 ${id} reasoning_loop()`, `#1 ${id} tool_call()`];

test("the watchdog dumps stack frames for an agent stuck reasoning past 120s", () => {
  const clock = mutableClock();
  const wd = new DiagnosticsWatchdog(clock.now, recordingAudit(), frameProbe);
  wd.register({ subagentId: "c1", state: "reasoning", lastHeartbeatMs: clock.now() });

  clock.advance(121_000); // 121s with no heartbeat
  const interventions = wd.scan();

  expect(interventions.length).toBe(1);
  expect(interventions[0]?.stackDump.frames.length).toBeGreaterThan(0);
});

test("an agent that heartbeats within the 120s window is not flagged", () => {
  const clock = mutableClock();
  const wd = new DiagnosticsWatchdog(clock.now, recordingAudit(), frameProbe);
  wd.register({ subagentId: "c1", state: "reasoning", lastHeartbeatMs: clock.now() });

  clock.advance(119_000);
  expect(wd.scan().length).toBe(0);
});

test("an idle agent is never flagged regardless of heartbeat age", () => {
  const clock = mutableClock();
  const wd = new DiagnosticsWatchdog(clock.now, recordingAudit(), frameProbe);
  wd.register({ subagentId: "c1", state: "idle", lastHeartbeatMs: clock.now() });

  clock.advance(600_000);
  expect(wd.scan().length).toBe(0);
});
