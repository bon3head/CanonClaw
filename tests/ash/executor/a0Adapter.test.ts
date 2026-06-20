import { test, expect } from "bun:test";
import { A0Adapter } from "../../../src/ash-core/executor/a0Adapter";
import type { ExecutorTask } from "../../../src/ash-core/executor/executorPort";

const task: ExecutorTask = { projectDir: "/wt/canonclaw", prompt: "implement X", failingTestPath: "x.test.ts", modelName: "free-coder" };

test("maps ExecutorTask -> A0 dispatch; passing gate -> ok:true", async () => {
  let received: any;
  const dispatch = async (t: any, _deps: any) => { received = t; return { contextId: "ctx1", passed: true, repairs: 1 }; };
  const a = new A0Adapter(dispatch as any, { projectName: "canonclaw" });
  const r = await a.run(task, "http://unused");
  expect(received.message).toBe("implement X");
  expect(received.projectName).toBe("canonclaw");
  expect(r.ok).toBe(true);
  expect(r.output).toContain("ctx1");
});

test("failing A0 gate -> ok:false", async () => {
  const dispatch = async () => ({ contextId: "c", passed: false, repairs: 5 });
  const a = new A0Adapter(dispatch as any);
  const r = await a.run(task, "u");
  expect(r.ok).toBe(false);
  expect(r.output).toContain("passed=false");
});

test("defaults projectName to canonclaw when not provided", async () => {
  let received: any;
  const dispatch = async (t: any) => { received = t; return { contextId: "c", passed: true, repairs: 0 }; };
  const a = new A0Adapter(dispatch as any);
  await a.run(task, "u");
  expect(received.projectName).toBe("canonclaw");
});
