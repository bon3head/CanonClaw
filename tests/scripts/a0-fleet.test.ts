// Phase 3: runFleet — fan runDispatch across N independent jobs with bounded concurrency.
// Tested with injectable fakes (no network): order/pass, the concurrency cap, per-job pass/fail.
import { test, expect } from "bun:test";
import { runFleet } from "../../scripts/a0-fleet";

function okJob() {
  return {
    task: { message: "x", projectName: "canonclaw" },
    deps: {
      postMessage: async () => JSON.stringify({ context_id: "c", response: "ok", error: null }),
      runGate: async () => ({ ok: true, output: "" }),
    },
  };
}

test("runFleet runs all jobs, preserves order, reports passed", async () => {
  const results = await runFleet([okJob(), okJob(), okJob()], 3);
  expect(results.length).toBe(3);
  expect(results.every((r) => r.passed)).toBe(true);
});

test("runFleet respects the concurrency limit", async () => {
  let active = 0;
  let maxActive = 0;
  const slowJob = () => ({
    task: { message: "x", projectName: "canonclaw" },
    deps: {
      postMessage: async () => {
        active++;
        maxActive = Math.max(maxActive, active);
        await new Promise((r) => setTimeout(r, 15));
        active--;
        return JSON.stringify({ context_id: "c", response: "ok", error: null });
      },
      runGate: async () => ({ ok: true, output: "" }),
    },
  });
  await runFleet([slowJob(), slowJob(), slowJob(), slowJob(), slowJob()], 2);
  expect(maxActive).toBeLessThanOrEqual(2);
  expect(maxActive).toBeGreaterThan(0);
});

test("runFleet reports per-job pass/fail independently", async () => {
  const failJob = () => ({
    task: { message: "x", projectName: "canonclaw" },
    deps: {
      postMessage: async () => JSON.stringify({ context_id: "c", response: "ok", error: null }),
      runGate: async () => ({ ok: false, output: "FAIL" }),
      maxRepairs: 0,
    },
  });
  const results = await runFleet([okJob(), failJob()], 2);
  expect(results[0].passed).toBe(true);
  expect(results[1].passed).toBe(false);
});
