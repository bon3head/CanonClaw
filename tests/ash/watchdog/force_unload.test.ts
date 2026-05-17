import { test, expect } from "bun:test";
import { DiagnosticsWatchdog } from "@ash/watchdog/watchdog";
import { mutableClock } from "../../_helpers/clock";

const recordingAudit = () => {
  const records: unknown[] = [];
  return { records, record: (i: unknown) => records.push(i) };
};
const frameProbe = (id: string) => [`#0 ${id}`];

test("the watchdog can force-unload a stalled context to reclaim the VRAM pool", () => {
  const clock = mutableClock();
  const wd = new DiagnosticsWatchdog(clock.now, recordingAudit(), frameProbe);
  wd.register({ subagentId: "c2", state: "reasoning", lastHeartbeatMs: clock.now() });

  const result = wd.forceUnload("c2");
  expect(result.unloaded).toBe(true);
  expect(result.vramReclaimed).toBe(true);

  // the context is gone — a later scan cannot still see it
  clock.advance(200_000);
  expect(wd.scan().length).toBe(0);
});
