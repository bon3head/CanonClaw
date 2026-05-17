import { test, expect } from "bun:test";
import { InMemoryApprovalQueue } from "@ash/orchestration/approval-queue";
import { OobHitlRouter } from "@ash/orchestration/oob-router";
import type { PendingApproval, WsNotifier } from "@ash/orchestration/types";

test("operators are notified of pending approvals over WebSocket", () => {
  const seen: PendingApproval[] = [];
  const notifier: WsNotifier = { notify: (p) => seen.push(p) };
  const router = new OobHitlRouter(new InMemoryApprovalQueue(), notifier);

  const pending = router.requestApproval({
    subagentId: "child-1",
    taskId: "t-1",
    kind: "approval_request",
    prompt: "delete file?",
  });

  expect(seen.length).toBe(1);
  expect(seen[0]?.id).toBe(pending.id);
});
