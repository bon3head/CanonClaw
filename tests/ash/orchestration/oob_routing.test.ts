import { test, expect } from "bun:test";
import { InMemoryApprovalQueue } from "@ash/orchestration/approval-queue";
import { OobHitlRouter } from "@ash/orchestration/oob-router";
import type { PendingApproval, WsNotifier } from "@ash/orchestration/types";

const nullNotifier: WsNotifier = { notify: (_p: PendingApproval) => {} };

test("subagent interaction events are pushed to a non-blocking approval queue, not stdin", () => {
  const queue = new InMemoryApprovalQueue();
  const router = new OobHitlRouter(queue, nullNotifier);

  const pending = router.requestApproval({
    subagentId: "child-1",
    taskId: "t-1",
    kind: "approval_request",
    prompt: "run port scan?",
  });

  expect(queue.size()).toBe(1); // routed to the queue
  expect(pending.resolved).toBe(false); // returned immediately — non-blocking
});
