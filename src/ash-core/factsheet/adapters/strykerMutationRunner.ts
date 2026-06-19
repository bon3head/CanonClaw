/** Real Stryker MutationRunner adapter.
 * Injects `run` so tests use a fake — NO real Stryker execution in unit tests.
 * Fail-closed: non-zero exit OR unparseable output => {mutantsTotal:0, mutantsKilled:0}.
 * A broken/garbled mutation run is NOT evidence of a strong test suite.
 * NEVER fabricates kill counts.
 */
import type { MutationResult, MutationRunner } from "../types";

type Run = (cmd: string) => { code: number; stdout: string; stderr: string };

const FAIL_CLOSED: MutationResult = { mutantsTotal: 0, mutantsKilled: 0 };

/** Attempt to parse killed + total mutant counts from Stryker stdout.
 * Supports two common formats:
 *   1. Text lines: "Mutants killed: N" + "Mutants total: N"
 *   2. JSON-style: {"killed":N,"total":N} or key:value variants
 * Returns null if either number is missing/unparseable.
 *
 * Anchored regexes ensure we don't misread substrings (e.g. 'totalTimeKilled').
 * Boundary: line-start (^), or after whitespace/comma/brace/quote.
 */
function parseReport(stdout: string): MutationResult | null {
  // Pattern 1: labelled text lines (e.g. "Mutants killed: 2\nMutants total: 3")
  // Anchor with (?:^|[\s,{]) to match line-start or after whitespace/comma/brace,
  // preventing matches inside compound words like "totalTimeKilled".
  const killedMatch =
    /(?:^|[\s,{])(?:")?killed(?:")?[":\s]+(\d+)/im.exec(stdout) ??
    /mutants\s+killed[:\s]+(\d+)/i.exec(stdout);
  const totalMatch =
    /(?:^|[\s,{])(?:")?total(?:")?[":\s]+(\d+)/im.exec(stdout) ??
    /mutants\s+total[:\s]+(\d+)/i.exec(stdout);

  if (killedMatch && totalMatch) {
    const mutantsKilled = parseInt(killedMatch[1], 10);
    const mutantsTotal = parseInt(totalMatch[1], 10);
    if (!isNaN(mutantsKilled) && !isNaN(mutantsTotal)) {
      return { mutantsTotal, mutantsKilled };
    }
  }

  return null;
}

export function makeStrykerMutationRunner(run: Run): MutationRunner {
  return {
    async run(testCmd: string, target: string): Promise<MutationResult> {
      const cmd = `npx stryker run --mutate ${target} -- ${testCmd}`;
      const { code, stdout } = run(cmd);

      // Fail-closed: non-zero exit is always a failure — do NOT trust output
      if (code !== 0) {
        return FAIL_CLOSED;
      }

      const parsed = parseReport(stdout);
      // Fail-closed: unparseable output => {0,0}
      return parsed ?? FAIL_CLOSED;
    },
  };
}
