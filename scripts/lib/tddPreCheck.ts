/**
 * T3 — the DETERMINISTIC TDD pre-check that wires T1 (test counter) + T2 (rules).
 * Runs UNCONDITIONALLY of TDD-Guard's `guardEnabled` and does NOT require its AI:
 * it counts tests before/after an edit and applies the deterministic one-new-test
 * rule. Genuinely-semantic cases are deferred (T2 → needs-human-review), never AI.
 *
 * The verdict is consumed by the PreToolUse hook (`tdd-guard-wrapper`); the hook
 * wiring is a separate deployment step. This module is pure + unit-testable.
 */
import { countTestDefinitions, SgUnavailableError, type TddLang } from "./tddTestCounter";
import { oneNewTestOnly, type Verdict } from "./tddRules";

export interface PreCheckInput {
  oldContent: string;
  newContent: string;
  lang: TddLang;
  /** Only test files are subject to the one-new-test rule (impl files pass through here). */
  isTestFile: boolean;
}

export function tddPreCheck(input: PreCheckInput, sgBin?: string): Verdict {
  if (!input.isTestFile) {
    return { decision: "allow", reason: "not a test file — one-new-test rule does not apply" };
  }
  try {
    const prev = countTestDefinitions(input.oldContent, input.lang, sgBin);
    const next = countTestDefinitions(input.newContent, input.lang, sgBin);
    return oneNewTestOnly(prev, next);
  } catch (err) {
    if (err instanceof SgUnavailableError) {
      // Fail-closed: cannot verify determinism → block with an actionable message.
      return {
        decision: "block",
        reason:
          "Cannot verify TDD compliance deterministically: ast-grep (sg) is unavailable. Install ast-grep (~/.local/bin) or put it on PATH, then retry.",
      };
    }
    throw err;
  }
}
