/** Real TypeChecker adapter: wraps `tsc --noEmit` and classifies missing-symbol diagnostics. */
import type { ChangedFile, TypeChecker, TypeDiag } from "../types";

type Run = (command: string) => { code: number; stdout: string; stderr: string };

const MISSING_SYMBOL_CODES = new Set(["TS2304", "TS2305", "TS2307", "TS2339"]);
const LINE_RE = /^(.+?)\((\d+),\d+\):\s+error\s+(TS\d+):\s+(.*)$/;

export function makeTscTypeChecker(run: Run): TypeChecker {
  return {
    check(files: ChangedFile[]): TypeDiag[] {
      const tsFiles = files.filter((f) => f.lang === "ts").map((f) => f.path);
      if (tsFiles.length === 0) return [];
      const { stdout, stderr } = run(`./node_modules/.bin/tsc --noEmit ${tsFiles.join(" ")}`);
      const out = `${stdout}\n${stderr}`;
      const diags: TypeDiag[] = [];
      for (const raw of out.split("\n")) {
        const m = LINE_RE.exec(raw.trim());
        if (!m) continue;
        const [, file, line, code, message] = m;
        diags.push({
          file,
          line: Number(line),
          code,
          message,
          missingSymbol: MISSING_SYMBOL_CODES.has(code),
        });
      }
      return diags;
    },
  };
}
