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

export type TddLang = "ts" | "js";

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
  range?: { start?: { line?: number } };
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
  const lines = new Set<number>();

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
    // status 0 = matches; 1 = no matches (expected). Any other status with no parseable
    // output is treated as "no matches" to stay fail-safe on a single pattern.
    const out = (res.stdout ?? "").trim();
    if (!out) continue;

    let matches: SgMatch[];
    try {
      matches = JSON.parse(out) as SgMatch[];
    } catch {
      continue;
    }
    for (const m of matches) {
      const line = m?.range?.start?.line;
      if (typeof line === "number") lines.add(line);
    }
  }

  return lines.size;
}
