import { test, expect } from "bun:test";
import { runGatedTask } from "../../../src/ash-core/orchestration/runGatedTask";
import type { ExecutorAdapter, ExecutorTask, ExecutorResult } from "../../../src/ash-core/executor/executorPort";

function countingExecutor(runs: { n: number }): ExecutorAdapter {
  return {
    name: "fake",
    async run(_task: ExecutorTask): Promise<ExecutorResult> {
      runs.n += 1;
      return { ok: true, diff: "D", output: "" };
    },
  };
}
const task: ExecutorTask = { projectDir: "/wt/p", prompt: "impl X", failingTestPath: "x.test.ts", modelName: "prox/free-coder" };

test("SKIPS execution when the gate is already GREEN (no failing test = nothing to do)", async () => {
  const runs = { n: 0 };
  const r = await runGatedTask(task, { executor: countingExecutor(runs), runGate: async () => ({ ok: true, output: "" }), maxRepairs: 3 }, "u");
  expect(r.status).toBe("skipped-already-green");
  expect(r.attempts).toBe(0);
  expect(runs.n).toBe(0); // executor NEVER ran
});

test("proceeds into the loop when the gate is RED, then promotes", async () => {
  const runs = { n: 0 };
  let gateCalls = 0;
  const r = await runGatedTask(
    task,
    { executor: countingExecutor(runs), runGate: async () => ({ ok: ++gateCalls >= 2, output: "RED" }), maxRepairs: 3 },
    "u",
  );
  // gate call #1 = pre-check (RED) -> enter loop; loop runs executor then gate call #2 (GREEN) -> promoted
  expect(r.status).toBe("promoted");
  expect(runs.n).toBe(1);
});
