/**
 * Fail-closed typed boundary over the verbatim-ported bash parser.
 *
 * `parseSource` (CC bashParser.ts) returns `TsNode | null` — it internally
 * catches every error/timeout/node-budget abort and returns `null`. This
 * wrapper turns that into a discriminated result: a caller cannot reach `.ast`
 * without first handling the failure branch. CC's PARSE_ABORTED sentinel is
 * collapsed into `ok: false` — ASH never surfaces it.
 */
import { parseSource, type TsNode } from "./bashParser";

export type ParseResult =
  | { ok: true; ast: TsNode }
  | { ok: false; reason: string; rawCommand: string };

/**
 * Parse a shell command into an AST, fail-closed.
 * @param command  raw shell command string
 * @param timeoutMs optional parse deadline (defaults to CC's 50ms budget)
 */
export function parseShellCommand(command: string, timeoutMs?: number): ParseResult {
  let ast: TsNode | null;
  try {
    ast = parseSource(command, timeoutMs);
  } catch (err) {
    return {
      ok: false,
      reason: `parser threw: ${err instanceof Error ? err.message : String(err)}`,
      rawCommand: command,
    };
  }
  if (ast === null) {
    return {
      ok: false,
      reason: "parse failed (syntax error, timeout, or node-budget abort)",
      rawCommand: command,
    };
  }
  return { ok: true, ast };
}
