/**
 * Out-of-Band HITL Routing types (MASTER_SPEC §2.5).
 *
 * Fixes the Hermes `delegate_tool.py` deadlock: a worker thread calling
 * `input()` blocks against the TUI that owns stdin. ASH routes every
 * interaction event to a non-blocking queue instead.
 */

export interface InteractionEvent {
  subagentId: string;
  taskId: string;
  kind: "approval_request" | "input_request";
  prompt: string;
}

export interface PendingApproval {
  id: string;
  event: InteractionEvent;
  resolved: boolean;
}

export interface ApprovalDecision {
  approved: boolean;
  reason?: string;
}

/** A non-blocking approval channel — backed by Redis in production. */
export interface ApprovalChannel {
  push(item: PendingApproval): void;
  pull(): PendingApproval | undefined;
  size(): number;
}

/** Operator-facing notification transport (a WebSocket in production). */
export interface WsNotifier {
  notify(pending: PendingApproval): void;
}
