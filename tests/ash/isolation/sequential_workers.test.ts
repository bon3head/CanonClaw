import { test, expect } from "bun:test";
import { IsolationManager } from "@ash/isolation/isolation-manager";
import { IsolationError } from "@ash/isolation/types";

test("ephemeral workers are strictly sequential — only one holds the GPU context", () => {
  const mgr = new IsolationManager();
  const first = mgr.spawnWorker({ taskId: "t-1", reason: "external_tool_call" });
  expect(mgr.activeWorkerCount()).toBe(1);

  // a second concurrent worker would thrash the 8GB VRAM pool — forbidden
  expect(() => mgr.spawnWorker({ taskId: "t-2", reason: "untrusted_ingestion" })).toThrow(
    IsolationError,
  );

  mgr.completeWorker(first.id);
  expect(mgr.activeWorkerCount()).toBe(0);

  // once the context is free the next worker may take it
  const second = mgr.spawnWorker({ taskId: "t-2", reason: "untrusted_ingestion" });
  expect(second.status).toBe("active");
});
