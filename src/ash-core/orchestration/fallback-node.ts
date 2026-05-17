/**
 * Terminal Fallback Node (MASTER_SPEC §2.11).
 *
 * Handles diverted contexts gracefully when a soft-landing transition occurs.
 * This node receives contexts that have exceeded step budgets or detected
 * oscillation patterns, and produces a safe completion summary without
 * attempting further reasoning or tool calls.
 *
 * Unlike OpenClaw's hard timeouts that crash mid-stream, this node:
 * - Preserves state checkpoint for potential replay
 * - Produces a structured summary for the operator
 * - Routes to safe completion (no further escalation)
 * - Prevents token exhaustion and VRAM thrashing
 */

import type { DivertCheckpoint } from "./types";

export interface FallbackOutput {
  summary: string;
  stepCount: number;
  stateSnapshot: Record<string, unknown>;
  timestamp: string;
}

export class TerminalFallbackNode {
  /**
   * Handle a diverted context gracefully.
   *
   * When a soft-landing orchestrator detects TTL expiry or oscillation,
   * this node takes over. It does NOT attempt further reasoning loops,
   * tool calls, or token-consuming operations. Instead:
   * 1. Captures the final state and step count
   * 2. Produces a structured summary
   * 3. Returns control to the operator with a safe completion record
   *
   * @param checkpoint State and step count from the point of diversion
   * @returns Structured fallback output ready for operator review
   */
  async handle(checkpoint: DivertCheckpoint): Promise<FallbackOutput> {
    const now = new Date().toISOString();

    return {
      summary: `Soft-landing fallback: Completed via terminal node after ${checkpoint.stepCount} steps.`,
      stepCount: checkpoint.stepCount,
      stateSnapshot: checkpoint.state,
      timestamp: now,
    };
  }
}
