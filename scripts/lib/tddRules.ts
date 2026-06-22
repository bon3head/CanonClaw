/**
 * Deterministic TDD rule verdicts — clean-room of the rule SET in
 * tools/tdd-guard/src/validation/prompts/rules.ts, BUT the verdict is computed
 * DETERMINISTICALLY (no AI judge). Genuinely-semantic cases (over-implementation,
 * "minimal code") return `needs-human-review` rather than an AI-auto-block.
 */

export type Decision = "block" | "allow" | "needs-human-review";
export interface Verdict {
  decision: Decision;
  reason: string;
}

/**
 * One-new-test-at-a-time (rules.ts:25-27). Adding more than one new test in a
 * single change is a Multiple-Test-Addition violation → block. Adding ≤1 new test
 * (or removing/refactoring tests, delta ≤ 0) is allowed.
 */
export function oneNewTestOnly(prevCount: number, newCount: number): Verdict {
  const delta = newCount - prevCount;
  if (delta > 1) {
    return {
      decision: "block",
      reason: `Multiple test addition: ${delta} new tests at once. TDD allows ONE new failing test at a time — add the next test after this one is green.`,
    };
  }
  return {
    decision: "allow",
    reason: delta === 1 ? "single new test" : "no net-new test (refactor/removal)",
  };
}

/**
 * Reaching a clean Red (rules.ts:41-51): when a test can't locate the impl
 * (import/symbol unresolved), creating a minimal stub is allowed — no new logic.
 * When the change is NOT a stub-to-reach-Red, whether it is minimal vs
 * over-implementation (rules.ts:29-37) is a SEMANTIC judgment we do NOT make with
 * an AI judge — we escalate to `needs-human-review` (the Fact Sheet verdict),
 * keeping enforcement deterministic.
 */
export function stubOnlyAllowed(symbolUnresolved: boolean): Verdict {
  if (symbolUnresolved) {
    return {
      decision: "allow",
      reason: "stub-only creation to reach a clean Red is allowed (no new logic; rules.ts:41-51)",
    };
  }
  return {
    decision: "needs-human-review",
    reason:
      "cannot deterministically confirm minimal (not over-implementation) — escalate to human review, not an AI judge (rules.ts:29-37)",
  };
}
