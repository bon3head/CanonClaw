import { test, expect } from "bun:test";
import { DiagnosticsWatchdog } from "@ash/watchdog/watchdog";
import type { WatchdogIntervention } from "@ash/watchdog/types";
import { mutableClock } from "../../_helpers/clock";

test("every watchdog intervention is written to the audit plane with its stack trace", () => {
  const records: WatchdogIntervention[] = [];
  const audit = { record: (i: WatchdogIntervention) => records.push(i) };
  const clock = mutableClock();
  const wd = new DiagnosticsWatchdog(clock.now, audit, (id) => [`#0 ${id} hung`]);
  wd.register({ subagentId: "c1", state: "io", lastHeartbeatMs: clock.now() });

  clock.advance(121_000);
  wd.scan();

  expect(records.length).toBe(1);
  expect(records[0]?.stackDump.frames.length).toBeGreaterThan(0);
});
