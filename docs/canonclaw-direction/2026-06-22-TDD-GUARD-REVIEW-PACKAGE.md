# REVIEW PACKAGE — TDD-Guard Deterministic Layer (ZERO-TRUST)

**You are an adversarial code reviewer. Assume every line below is wrong, unsafe, or sub-optimal until you prove
otherwise.** This is a deterministic security gate for an agentic LLM coding workflow. Its job: keep weak/free executor
models inside a one-test-at-a-time TDD box, deterministically (no AI judges the edit). It guards the agent's OWN
file edits.

## THE SACRED INVARIANT
A **false-ALLOW is the catastrophe**: any input path that yields `allow` (or silently undercounts tests) when it
should `block`/escalate is a gate bypass. **Fail-closed is the product.** Rank findings by how close they bring the gate
to a silent bypass.

## STACK (by name + version — review against these exact contracts)
- ast-grep **0.43.0** — CLI, shelled via Node `spawnSync` (NOT `@ast-grep/napi`, by design). Returns a JSON array on
  match; **exit 1 + empty stdout on no-match** (not an error); comments excluded (AST).
- Bun **1.3.14** (`bun:test`). Zod **^4.4.3**. TypeScript. Python `re` evaluates the hookify rule.
- Claude Code PreToolUse contract: a wired hook emits `hookSpecificOutput.permissionDecision ∈ {allow,deny,ask}`
  (precedence deny>ask>allow); `decision:"block"` is DEPRECATED for PreToolUse. exit 2 = blocking error.
- **NOTE:** the deterministic layer is built+tested but the live hook is NOT yet wired (a separate gated step). Review
  the LAYER for correctness as if it were about to be wired.

## REVIEW PILLARS — apply ALL, assign your OWN severity (Critical / Important / Minor) to each finding
- **P1 Correctness** of the count→rule→decision chain for every input class.
- **P2 Fail-closed / error handling** — missing sg, maxBuffer overflow, malformed JSON, killed-by-signal, bad
  pattern/parse error must resolve to block-or-escalate, NEVER silent-allow.
- **P3 Bypass / security** — can the counter be driven to UNDERCOUNT (false-ALLOW)? denylist evasion; arg injection.
- **P4 Edge cases** — empty file, describe-only, `test.each`→1, two tests on one physical line (must count 2), tsx/jsx,
  very large file, non-ASCII, CRLF, removal/refactor (delta ≤ 0).
- **P5 Zod contract integrity** — is the schema actually WIRED to validate untrusted input at runtime, or only defined?
  parse vs safeParse; extra-key handling; is `toPermissionDecision` total over all `Decision` variants?
- **P6 Test quality** — do the 28 tests assert real behavior (not tautological)? are the failure paths covered?
- **P7 Maintainability** — names/comments match code? DRY? is there a SINGLE source of truth for shared types/schemas?

## STACK-SPECIFIC ATTACK SURFACE TO PROBE (find the verdicts yourself — these are surfaces, not answers)
1. `spawnSync` `maxBuffer` (Node default 1 MB): what happens when ast-grep's JSON output for a huge file exceeds it?
   Trace `res.error` (code `ERR_CHILD_PROCESS_STDIO_MAXBUFFER`, NOT ENOENT) through `countTestDefinitions` →
   `tddPreCheck`'s catch. Is the end state fail-closed?
2. ast-grep real-error vs no-match: a non-zero exit with empty stdout from a GENUINE failure (bad input, parse error)
   vs a clean no-match. Does the per-pattern loop distinguish them, or treat both as 0?
3. The per-pattern `JSON.parse` is wrapped in `try { } catch { continue }`. Is "unparseable output → skip this pattern"
   ever a silent-undercount path?
4. `tddPreCheck` declares its own `PreCheckInput` interface; `tddContracts.ts` declares `PreCheckInputSchema` +
   `TddLang` independently of `tddTestCounter.ts`. Source-of-truth drift? Is the Zod contract actually CALLED on the
   runtime path, or dormant?
5. The denylist regex (Python `re`): ReDoS on bounded input? completeness of the documented bypass list?

## DELIVERABLE
Write your report to the report file path given in the dispatch. For each finding: pillar, file:line, the exact
input/scenario that triggers it, severity (self-assigned), and a concrete fix. Do NOT fix the code. Be specific; cite
`file:line`. If a suspected issue turns out to be a non-issue, say so and why (that is valuable in a zero-trust pass).

---

## FILE 1/10 — `scripts/lib/tddTestCounter.ts` (91 LOC)
```typescript
/**
 * Deterministic test-definition counter — clean-room of
 * tools/tdd-guard/src/hooks/testCounter.ts (`countTestDefinitions`, :151-170;
 * JS_TEST_PATTERNS :17-30). Detects "multiple test addition" with NO AI.
 *
 * Design (per spec): SHELL to the existing `ast-grep` binary (no @ast-grep/napi
 * dep). Invocation: `printf <code> | ast-grep run -p <pattern> -l <lang> --stdin
 * --json=compact` → JSON array of matches, each with range.start.line (0-indexed).
 * Comments are excluded (AST, not text). Match lines are deduped across patterns
 * via a Set, so a parameterized `test.each(...)(...)` call-site counts as ONE.
 * No-match exits rc 1 with empty stdout (NOT an error); only spawn-ENOENT throws.
 */
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";

export class SgUnavailableError extends Error {
  constructor(message = "ast-grep (sg) binary not found — install ast-grep or put it on PATH") {
    super(message);
    this.name = "SgUnavailableError";
  }
}

export type TddLang = "ts" | "js" | "tsx" | "jsx";

// Each variant needs its own pattern (member-expression callees differ). test.each /
// it.each match the .each call-site once; line-dedup normalizes parameterized tests to 1.
const TEST_PATTERNS = [
  "test($$$A)",
  "it($$$A)",
  "test.skip($$$A)",
  "test.only($$$A)",
  "test.todo($$$A)",
  "test.each($$$I)($$$A)",
  "test.concurrent($$$A)",
  "it.skip($$$A)",
  "it.only($$$A)",
  "it.todo($$$A)",
  "it.each($$$I)($$$A)",
  "it.concurrent($$$A)",
];

interface SgMatch {
  // Dedup by byteOffset.start — UNIQUE per match. (Line-based dedup collapsed
  // multiple tests crammed on one physical line into one — a false-ALLOW bypass; see C1.)
  range?: { byteOffset?: { start?: number } };
}

function resolveSgBin(): string {
  const home = process.env.HOME ?? "";
  const local = `${home}/.local/bin/ast-grep`;
  if (home && existsSync(local)) return local;
  return "ast-grep"; // fall back to PATH resolution
}

/** Count distinct test definitions in `code`. Deterministic; no AI.
 *  `sgBinOverride` is for tests (inject a bogus path to exercise SgUnavailableError). */
export function countTestDefinitions(code: string, lang: TddLang, sgBinOverride?: string): number {
  const bin = sgBinOverride ?? resolveSgBin();
  const starts = new Set<number>();

  for (const pattern of TEST_PATTERNS) {
    const res = spawnSync(
      bin,
      ["run", "-p", pattern, "-l", lang, "--stdin", "--json=compact"],
      { input: code, encoding: "utf8" },
    );

    if (res.error) {
      if ((res.error as NodeJS.ErrnoException).code === "ENOENT") throw new SgUnavailableError();
      throw res.error;
    }
    // ast-grep exits 0 on match and 1 on no-match (empty stdout) — we don't branch on
    // res.status; we branch on stdout. Empty or unparseable stdout for one pattern is
    // treated as no-match (fail-safe per pattern; ENOENT already threw above).
    const out = (res.stdout ?? "").trim();
    if (!out) continue;

    let matches: SgMatch[];
    try {
      matches = JSON.parse(out) as SgMatch[];
    } catch {
      continue;
    }
    for (const m of matches) {
      const off = m?.range?.byteOffset?.start;
      if (typeof off === "number") starts.add(off);
    }
  }

  return starts.size;
}
```

## FILE 2/10 — `scripts/lib/tddRules.ts` (53 LOC)
```typescript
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
```

## FILE 3/10 — `scripts/lib/tddPreCheck.ts` (40 LOC)
```typescript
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
```

## FILE 4/10 — `scripts/lib/tddContracts.ts` (66 LOC)
```typescript
/**
 * T5 — Zod contracts for the deterministic TDD pipeline (clean-room of the schema
 * IDEA in tools/tdd-guard/src/contracts/schemas/toolSchemas.ts, scoped to OUR
 * pipeline only). Zod "forces compliance": any payload entering the deterministic
 * logic (e.g. an untrusted hook JSON) is runtime-validated first. The schemas are
 * the single source of truth — TS types are derived via z.infer so they cannot
 * drift from the validators. Idiomatic Zod 4 (no deprecated .strict()/.passthrough()).
 */
import { z } from "zod";

export const DecisionSchema = z.enum(["block", "allow", "needs-human-review"]);
export const TddLangSchema = z.enum(["ts", "js", "tsx", "jsx"]);

export const VerdictSchema = z.object({
  decision: DecisionSchema,
  reason: z.string(),
});

export const PreCheckInputSchema = z.object({
  oldContent: z.string(),
  newContent: z.string(),
  lang: TddLangSchema,
  isTestFile: z.boolean(),
});

export type Decision = z.infer<typeof DecisionSchema>;
export type TddLang = z.infer<typeof TddLangSchema>;
export type Verdict = z.infer<typeof VerdictSchema>;
export type PreCheckInput = z.infer<typeof PreCheckInputSchema>;

/** Validate + return a PreCheckInput, throwing ZodError on a malformed payload. */
export function parsePreCheckInput(raw: unknown): PreCheckInput {
  return PreCheckInputSchema.parse(raw);
}

/** Non-throwing variant for callers that want to branch on validity. */
export function safeParsePreCheckInput(raw: unknown) {
  return PreCheckInputSchema.safeParse(raw);
}

/**
 * Claude Code's canonical PreToolUse permission decision. Verified against the real
 * source (`docs/claw-research/Claude-Code/src/schemas/hooks.ts`): `permissionBehavior =
 * z.enum(['allow','deny','ask'])`, precedence deny > ask > allow. NOTE: the legacy
 * top-level `decision:"block"` is DEPRECATED for PreToolUse — a wired hook must emit
 * `hookSpecificOutput.permissionDecision` instead.
 */
export const PermissionDecisionSchema = z.enum(["allow", "deny", "ask"]);
export type PermissionDecision = z.infer<typeof PermissionDecisionSchema>;

/**
 * Bridge our deterministic Verdict.decision → the real Claude Code permissionDecision,
 * so the (deferred T3) hook wiring emits the canonical contract:
 *   block → deny · allow → allow · needs-human-review → ask (PROMPT the human; never
 * a silent allow). This is the verified adapter from our 3-state verdict to Claude Code.
 */
export function toPermissionDecision(decision: Decision): PermissionDecision {
  switch (decision) {
    case "block":
      return "deny";
    case "allow":
      return "allow";
    case "needs-human-review":
      return "ask";
  }
}
```

## FILE 5/10 — `.claude/hookify.block-tdd-bypass.local.md` (25 LOC)
```markdown
---
name: block-tdd-bypass
enabled: true
event: bash
pattern: (sed\s+(-\S*i|--in-place)|perl\s+-\S*i)\b.*\.(ts|tsx|js|jsx|py|go|rs|rb|php|java|c|cpp|h)\b|(echo|printf|awk|cat)\b.*>>?\|?\s*\S*\.(ts|tsx|js|jsx|py|go|rs|rb|php|java|c|cpp|h)\b|\btee\b\s+(-\S+\s+)*\S*\.(ts|tsx|js|jsx|py|go|rs|rb|php|java|c|cpp|h)\b|\bdd\b.*\bof=\S*\.(ts|tsx|js|jsx|py|go|rs|rb|php|java|c|cpp|h)\b|\b(cp|mv)\b\s+\S+\s+\S*\.(ts|tsx|js|jsx|py|go|rs|rb|php|java|c|cpp|h)\b
action: block
---
🚫 Shell file-write bypass blocked — deterministic TDD corralling
[... denylist message; honest-scope note: covers sed -i/perl -i/tee/dd of=/cp/mv/echo|printf|awk|cat redirects;
CANNOT catch interpreter writes (python3 -c / node -e) or variable-indirect targets; real fix = permissions allowlist.]
```

## FILES 6–10 — the tests (`tests/scripts/tdd*.test.ts`)
See the live files: `tddTestCounter.test.ts` (45), `tddRules.test.ts` (31), `tddPreCheck.test.ts` (41),
`tddBypassGuard.test.ts` (69 — validates the rule regex via Python `re`), `tddContracts.test.ts` (46). Read them
directly from the repo; evaluate under **P6** (assertions test real behavior, failure paths covered, none tautological)
and confirm each maps to a pillar/spec task with `file:line` fidelity.
