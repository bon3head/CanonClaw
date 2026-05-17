import { describe, it, expect } from "bun:test";
import {
  SoftLandingOrchestrator,
  type StepContext,
} from "@ash/orchestration";

describe("ASH Stage 2.11 — Soft-Landing State Machine prevents deadlock", () => {
  it("detects TTL expiry and diverts to fallback node", () => {
    const orchestrator = new SoftLandingOrchestrator({ stepThreshold: 10 });
    const context: StepContext = { steps: 0, toolCalls: [], state: {} };

    // Simulate 10 steps
    for (let i = 0; i < 10; i++) {
      context.steps++;
      orchestrator.processStep(context);
    }

    // ASSERTION: step 11 triggers fallback
    context.steps++;
    const result = orchestrator.processStep(context);
    expect(result.diverted).toBe(true);
    expect(result.nextNode).toBe("terminal_fallback");
  });

  it("detects oscillation (last 3 identical tool calls) and fallback", () => {
    const orchestrator = new SoftLandingOrchestrator({
      oscillationThreshold: 3,
    });
    // All three calls are completely identical (including ID)
    const identicalCall = { id: "call_loop", tool: "search", args: { q: "foo" } };
    const context: StepContext = {
      steps: 0,
      toolCalls: [identicalCall, identicalCall, identicalCall], // 3 identical
      state: {},
    };

    // ASSERTION: oscillation detected
    const result = orchestrator.processStep(context);
    expect(result.oscillationDetected).toBe(true);
    expect(result.diverted).toBe(true);
  });

  it("captures resumable state before diversion", () => {
    const orchestrator = new SoftLandingOrchestrator({ stepThreshold: 5 });
    const initialState = { data: "important_context", progress: 0.5 };
    const context: StepContext = {
      steps: 5,
      toolCalls: [],
      state: initialState,
    };

    const result = orchestrator.processStep(context);

    // ASSERTION: state is captured (immutable snapshot)
    expect(result.checkpoint).toBeDefined();
    expect(result.checkpoint?.state).toEqual(initialState);
    expect(result.checkpoint?.stepCount).toBe(5);
  });

  it("achieves <100ms diversion overhead", () => {
    const orchestrator = new SoftLandingOrchestrator({ stepThreshold: 1000 });
    const context: StepContext = { steps: 1000, toolCalls: [], state: {} };

    const start = performance.now();
    orchestrator.processStep(context);
    const elapsed = performance.now() - start;

    // ASSERTION: fast diversion
    expect(elapsed).toBeLessThan(100);
  });
});
