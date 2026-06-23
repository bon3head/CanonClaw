/**
 * Deterministic test-definition counter — clean-room of
 * tools/tdd-guard/src/hooks/testCounter.ts (`countTestDefinitions`, :151-170;
 * JS_TEST_PATTERNS :17-30). Detects "multiple test addition" with NO AI.
 *
 * Design (per spec + C1 fix): SHELL to the existing `ast-grep` binary (no @ast-grep/napi
 * dep). A SINGLE structural rule — `ast-grep scan --inline-rules <yaml> --stdin --json=compact`
 * — matches every `call_expression` whose callee text roots at `test`/`it` (regardless of
 * member-chain depth or currying), then dedups matches by `range.byteOffset.start`. Comments
 * and strings are excluded (AST, not text). No-match emits `[]`; only spawn-ENOENT throws.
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

interface SgMatch {
  // Dedup by byteOffset.start — every node in a test's call-chain (the root `test`/`it`
  // token, each member access, the curried outer call) shares the SAME start byte, so the
  // Set counts each test EXACTLY ONCE while keeping distinct tests distinct.
  range?: { byteOffset?: { start?: number } };
}

function resolveSgBin(): string {
  const home = process.env.HOME ?? "";
  const local = `${home}/.local/bin/ast-grep`;
  if (home && existsSync(local)) return local;
  return "ast-grep"; // fall back to PATH resolution
}

// C1 fix: a SINGLE structural rule counts every test-registering call whose callee ROOT
// identifier is `test`/`it`, at ANY member-chain depth or currying — `test.failing(...)`,
// `test.if(c)(...)`, `test.skipIf(c)(...)`, `test.skip.each(x)(y)`, `test["failing"](...)`.
// The old enumerated member patterns missed every variant/curried/chained form → undercount
// → false-ALLOW gate bypass. `^(test|it)\b` anchors on the root identifier (so `testHelper()`
// and `items()` do NOT match) and is regex-on-the-callee-text (so computed access is caught).
function buildTestCallRule(lang: TddLang): string {
  return `id: tdd-test-call
language: ${lang}
rule:
  kind: call_expression
  has:
    field: function
    regex: "^(test|it)\\\\b"`;
}

/** Count distinct test definitions in `code`. Deterministic; no AI.
 *  `sgBinOverride` is for tests (inject a bogus path to exercise SgUnavailableError). */
export function countTestDefinitions(code: string, lang: TddLang, sgBinOverride?: string): number {
  const bin = sgBinOverride ?? resolveSgBin();
  const res = spawnSync(
    bin,
    ["scan", "--inline-rules", buildTestCallRule(lang), "--stdin", "--json=compact"],
    { input: code, encoding: "utf8" },
  );

  if (res.error) {
    if ((res.error as NodeJS.ErrnoException).code === "ENOENT") throw new SgUnavailableError();
    throw res.error;
  }
  // ast-grep emits a JSON array (`[]` on a clean no-match). We branch on stdout; ENOENT already threw.
  const out = (res.stdout ?? "").trim();
  if (!out) return 0;

  let matches: SgMatch[];
  try {
    matches = JSON.parse(out) as SgMatch[];
  } catch {
    return 0;
  }
  const starts = new Set<number>();
  for (const m of matches) {
    const off = m?.range?.byteOffset?.start;
    if (typeof off === "number") starts.add(off);
  }
  return starts.size;
}
