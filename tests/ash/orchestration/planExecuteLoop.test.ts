import { test, expect } from "bun:test";
import { runPlanExecuteLoop } from "../../../src/ash-core/orchestration/planExecuteLoop";
import type { ExecutorAdapter, ExecutorTask, ExecutorResult } from "../../../src/ash-core/executor/executorPort";

function fakeExecutor(diff = "DIFF", record?: ExecutorTask[]): ExecutorAdapter {
  return {
    name: "fake",
    async run(task: ExecutorTask): Promise<ExecutorResult> {
      record?.push(task);
      return { ok: true, diff, output: "" };
    },
  };
}

const baseTask: ExecutorTask = { projectDir: "/wt/p", prompt: "implement X", failingTestPath: "x.test.ts", modelName: "prox/free-coder" };

test("promotes when the gate passes on the first attempt", async () => {
  const r = await runPlanExecuteLoop(baseTask, { executor: fakeExecutor(), runGate: async () => ({ ok: true, output: "" }), maxRepairs: 3 }, "http://localhost:4000/v1");
  expect(r.status).toBe("promoted");
  expect(r.attempts).toBe(1);
  expect(r.diff).toBe("DIFF");
});

test("parks (needs-human-review) after maxRepairs gate failures", async () => {
  const r = await runPlanExecuteLoop(baseTask, { executor: fakeExecutor(), runGate: async () => ({ ok: false, output: "fail" }), maxRepairs: 2 }, "u");
  expect(r.status).toBe("parked");
  expect(r.attempts).toBe(3); // maxRepairs + 1
});

test("retries with failure feedback then promotes; feedback reaches the executor prompt", async () => {
  const seen: ExecutorTask[] = [];
  let n = 0;
  const r = await runPlanExecuteLoop(
    baseTask,
    { executor: fakeExecutor("D", seen), runGate: async () => ({ ok: ++n >= 2, output: "BOOM" }), maxRepairs: 3 },
    "u",
  );
  expect(r.status).toBe("promoted");
  expect(r.attempts).toBe(2);
  expect(seen[1].prompt).toContain("BOOM");
});
