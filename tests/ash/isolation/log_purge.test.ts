import { test, expect } from "bun:test";
import { IsolationManager } from "@ash/isolation/isolation-manager";

test("worker episodic logs are purged automatically on task completion", () => {
  const mgr = new IsolationManager();
  const worker = mgr.spawnWorker({ taskId: "t-1", reason: "external_tool_call" });

  worker.recordTrace("ephemeral line 1");
  worker.recordTrace("ephemeral line 2");
  expect(worker.episodicLog().length).toBe(2);

  mgr.completeWorker(worker.id);

  expect(worker.episodicLog().length).toBe(0);
  expect(worker.status).toBe("purged");
});
