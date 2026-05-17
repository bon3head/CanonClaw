import { test, expect } from "bun:test";
import { InMemoryApprovalQueue } from "@ash/orchestration/approval-queue";
import { OobHitlRouter } from "@ash/orchestration/oob-router";
import type { PendingApproval, WsNotifier } from "@ash/orchestration/types";

const nullNotifier: WsNotifier = { notify: (_p: PendingApproval) => {} };

test("the master control plane is never suspended while a subagent awaits operator input", async () => {
  const router = new OobHitlRouter(new InMemoryApprovalQueue(), nullNotifier);

  const pending = router.requestApproval({
    subagentId: "child-1",
    taskId: "t-1",
    kind: "input_request",
    prompt: "continue?",
  });
  // requestApproval returned without blocking — the approval is still open
  expect(pending.resolved).toBe(false);
  expect(router.pendingCount()).toBe(1);

  // the control plane keeps doing other work while the approval is pending
  const awaited = router.awaitDecision(pending.id);
  router.resolve(pending.id, { approved: true });

  const decision = await awaited;
  expect(decision.approved).toBe(true);
  expect(router.pendingCount()).toBe(0);
});
