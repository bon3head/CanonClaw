/** Real TypeChecker adapter: wraps `tsc --noEmit` and classifies missing-symbol diagnostics. */
import type { ChangedFile, TypeChecker, TypeDiag } from "../types";

type Run = (command: string) => { code: number; stdout: string; stderr: string };

const MISSING_SYMBOL_CODES = new Set(["TS2304", "TS2305", "TS2307", "TS2339"]);
// Greedy (.+) ensures paths with parenthesised segments (e.g. "C:\Program Files (x86)\...")
// are captured in full; greedy backtracks to the LAST "(line,col): error TSxxxx:" occurrence.
const LINE_RE = /^(.+)\((\d+),\d+\):\s+error\s+(TS\d+):\s+(.*)$/;

export function makeTscTypeChecker(run: Run): TypeChecker {
  return {
    check(files: ChangedFile[]): TypeDiag[] {
      const tsFiles = files.filter((f) => f.lang === "ts").map((f) => f.path);
      if (tsFiles.length === 0) return [];
      const { code, stdout, stderr } = run(`./node_modules/.bin/tsc --noEmit ${tsFiles.join(" ")}`);
      const out = `${stdout}\n${stderr}`;
      const diags: TypeDiag[] = [];
      for (const raw of out.split("\n")) {
        const m = LINE_RE.exec(raw.trim());
        if (!m) continue;
        const [, file, line, diagCode, message] = m;
        diags.push({
          file,
          line: Number(line),
          code: diagCode,
          message,
          missingSymbol: MISSING_SYMBOL_CODES.has(diagCode),
        });
      }
      // Fail-closed: if tsc exited non-zero but produced no parseable diagnostics
      // (e.g. an internal crash), return a sentinel so Layer D abstains rather than pass.
      if (code !== 0 && diags.length === 0) {
        diags.push({
          file: "<tsc>",
          line: 0,
          code: "TSC_NONZERO_UNPARSED",
          message: `tsc exited ${code} with no parseable diagnostics`,
          missingSymbol: false,
        });
      }
      return diags;
    },
  };
}
