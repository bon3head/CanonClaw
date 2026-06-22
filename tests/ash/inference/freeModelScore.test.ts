import { test, expect } from "bun:test";
import {
  performanceScore,
  blendedReputation,
  scoreModel,
  usagePenalizedScore,
} from "../../../src/ash-core/inference/freeModelScore";

test("performanceScore = 0.5*success + 0.3*latency + 0.2*throughput", () => {
  // success 0.8, latency 5000ms -> latencyScore 0.5, tps 25 -> throughputScore 0.5
  const s = performanceScore({ totalRequests: 10, successRate: 0.8, avgLatencyMs: 5000, tokensPerSecond: 25 });
  expect(s).toBeCloseTo(0.65, 5);
});

test("blendedReputation: static by provider, 0.5 for unknown", () => {
  expect(blendedReputation("google")).toBe(0.9);
  expect(blendedReputation("deepseek")).toBe(0.7);
  expect(blendedReputation("nobody-provider")).toBe(0.5);
});

test("blendedReputation blends live perf at totalRequests>=5 (alpha=min(reqs/30,0.7))", () => {
  // deepseek static 0.7; perf score 1.0 (success 1, latency 0, tps 50); reqs 30 -> alpha 0.7
  const perf = { totalRequests: 30, successRate: 1, avgLatencyMs: 0, tokensPerSecond: 50 };
  // 0.7*1.0 + 0.3*0.7 = 0.91
  expect(blendedReputation("deepseek", perf)).toBeCloseTo(0.91, 5);
});

test("D2 floor: a single bad run (reqs<5) keeps static reputation, no tanking", () => {
  const badRun = { totalRequests: 1, successRate: 0, avgLatencyMs: 10000, tokensPerSecond: 0 };
  expect(blendedReputation("deepseek", badRun)).toBe(0.7); // unchanged from static
});

test("scoreModel = 0.4*context + 0.4*reputation + 0.2*features", () => {
  // full context (cap 1.0), deepseek rep 0.7, no features -> 0.4 + 0.28 + 0 = 0.68
  const s = scoreModel({ contextLength: 262144, provider: "deepseek" });
  expect(s).toBeCloseTo(0.68, 5);
});

test("scoreModel context score saturates at the cap", () => {
  const s = scoreModel({ contextLength: 9_999_999, provider: "deepseek" });
  expect(s).toBeCloseTo(0.68, 5); // identical to full-context: cap prevents over-credit
});

test("scoreModel adds 0.2 for vision + function-calling", () => {
  const s = scoreModel({
    contextLength: 262144,
    provider: "deepseek",
    supportsVision: true,
    supportsFunctionCalling: true,
  });
  expect(s).toBeCloseTo(0.88, 5); // 0.68 + 0.2
});

test("scoreModel applies coding affinity bonus to deepseek", () => {
  const s = scoreModel({ contextLength: 262144, provider: "deepseek" }, "coding");
  expect(s).toBeCloseTo(0.83, 5); // 0.68 + 0.15
});

test("usagePenalizedScore subtracts 0.06 per use and floors at 0", () => {
  expect(usagePenalizedScore(0.8, 3)).toBeCloseTo(0.62, 5);
  expect(usagePenalizedScore(0.05, 10)).toBe(0);
});
