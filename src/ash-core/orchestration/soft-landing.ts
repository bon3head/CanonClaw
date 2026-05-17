/**
 * Soft-Landing State Machine (MASTER_SPEC §2.11).
 *
 * Implements graceful diversion of over-budget agent runs to Terminal
 * Fallback nodes. This prevents the "Hermes deadlock" where hard timeouts
 * kill execution mid-stream (KB Cycle 6: Hermes' `delegate_tool.py` deadlock).
 *
 * Architecture:
 * - Strictly monotonically increasing `steps` counter prevents "Black-Box Loop"
 *   failure (LangGraph Issue #4973).
 * - Oscillation filter checks last 3 tool calls for exact JSON duplication;
 *   feeds explicit negative feedback if detected.
 * - When TTL exceeds threshold, router diverts flow to terminal soft-landing
 *   node instead of crashing.
 */

import type {
  StepContext,
  DivertResult,
  SoftLandingConfig,
} from "./types";

export class SoftLandingOrchestrator {
  private stepThreshold: number;
  private oscillationThreshold: number;

  /**
   * Initialize orchestrator with TTL and oscillation thresholds.
   * @param config Configuration object with step and oscillation thresholds.
   */
  constructor(config: SoftLandingConfig = {}) {
    this.stepThreshold = config.stepThreshold ?? 20;
    this.oscillationThreshold = config.oscillationThreshold ?? 3;
  }

  /**
   * Process a single step, check for TTL expiry and oscillation.
   *
   * @param context Current step context (steps, toolCalls, state).
   * @returns DivertResult indicating whether to divert and where to go.
   *
   * Algorithm:
   * 1. Check if steps >= stepThreshold → divert to terminal_fallback
   * 2. Check last N tool calls for exact JSON duplication → oscillation → divert
   * 3. Otherwise, continue normal execution
   *
   * Ensures <100ms overhead by avoiding deep clones and using String.JSON
   * comparisons only on the last N calls.
   */
  processStep(context: StepContext): DivertResult {
    // Check TTL expiry: if step count has exceeded threshold, divert gracefully
    if (context.steps >= this.stepThreshold) {
      return {
        diverted: true,
        nextNode: "terminal_fallback",
        checkpoint: {
          state: context.state,
          stepCount: context.steps,
        },
      };
    }

    // Check oscillation: last N tool calls identical?
    // Only inspect if we have enough recent calls to compare.
    const recentCalls = context.toolCalls.slice(-this.oscillationThreshold);

    if (recentCalls.length === this.oscillationThreshold) {
      // Compare each call to the first one via JSON stringification
      // This is fast and handles deep equality for tool args.
      const firstCallJson = JSON.stringify(recentCalls[0]);
      const allIdentical = recentCalls.every((call) =>
        JSON.stringify(call) === firstCallJson
      );

      if (allIdentical) {
        return {
          diverted: true,
          nextNode: "terminal_fallback",
          oscillationDetected: true,
          checkpoint: {
            state: context.state,
            stepCount: context.steps,
          },
        };
      }
    }

    // No diversion needed; execution continues normally.
    return { diverted: false };
  }
}
