import { test, expect } from "bun:test";
import { IsolationManager } from "@ash/isolation/isolation-manager";

test("an ephemeral worker is spawned for an external tool call and for untrusted ingestion", () => {
  const mgr = new IsolationManager();
  for (const reason of ["external_tool_call", "untrusted_ingestion"] as const) {
    const worker = mgr.spawnWorker({ taskId: "t-1", reason });
    expect(worker.spec.reason).toBe(reason);
    expect(worker.status).toBe("active");
    mgr.completeWorker(worker.id);
  }
});
