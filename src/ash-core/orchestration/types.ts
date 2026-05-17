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

/**
 * Soft-Landing State Machine types (MASTER_SPEC §2.11).
 *
 * Node-level TTL (Time-To-Live) and oscillation filtering prevent
 * the "Hermes deadlock" where hard timeouts kill execution mid-stream.
 * Orchestrator maintains an explicit monotonically-increasing `steps`
 * counter at every state node. When steps > threshold, the router diverts
 * to a predefined Terminal Fallback node instead of crashing.
 *
 * The oscillation filter checks last 3 tool calls for exact JSON duplication;
 * feeds explicit negative feedback if detected.
 */

export interface ToolCall {
  id: string;
  tool: string;
  args: Record<string, unknown>;
}

export interface StepContext {
  steps: number;
  toolCalls: ToolCall[];
  state: Record<string, unknown>;
}

export interface DivertCheckpoint {
  state: Record<string, unknown>;
  stepCount: number;
}

export interface DivertResult {
  diverted: boolean;
  nextNode?: string;
  oscillationDetected?: boolean;
  checkpoint?: DivertCheckpoint;
}

export interface SoftLandingConfig {
  stepThreshold?: number; // Default: 20
  oscillationThreshold?: number; // Default: 3
}
