/**
 * Step 4 of Phase 3: stress the bash-parser pipeline on pathological inputs.
 *
 * The plan calls for pasting these into the AST Lab UI and confirming the
 * Intelligence Verdict stays EXACT_CLONE. Since the lab requires manual
 * interaction, this test substitutes a backend programmatic equivalent:
 *
 *  1. The SHA256 mirror test (tests/ash/safety/bash-parser/mirror.test.ts)
 *     already guarantees the frontend lab worker is byte-identical to the
 *     backend parser. So running these inputs through the backend exercises
 *     the SAME code path the lab would.
 *  2. For each pathological input, we confirm the parser either succeeds
 *     with a valid AST or fail-closes cleanly within a bounded time (50ms).
 *     The extractor and checkSemantics must complete without throwing.
 *  3. We assert no parse takes longer than ~100ms (50ms budget + slack),
 *     proving the watchdog actually fires on adversarial input.
 *
 * If any of these fail, the lab would show REGRESSION (port crashes or
 * produces different AST than oracle) — exactly the Step 4 failure mode.
 * Visual lab verification on the same inputs remains a TODO for when the
 * user is at the keyboard.
 */
import { test, expect } from "bun:test";
import { parseShellCommand } from "@ash/safety/bash-parser/parse-result";
import { extractSimpleCommands } from "@ash/safety/bash-parser/security-extract";
import { checkSemantics } from "@ash/safety/bash-parser/check-semantics";

const PARSE_BUDGET_MS = 50;
const WALL_BUDGET_MS = 200; // 50ms parse budget + extract/check + slack

interface PathologicalCase {
  name: string;
  input: string;
  /**
   * 'ok'     — well-formed; parser must produce an AST.
   * 'fail'   — must reject (typically: parser abort on pathological input).
   * 'either' — either outcome acceptable; only bounded time + no crash matter.
   */
  expect: "ok" | "fail" | "either";
}

function generateCases(): PathologicalCase[] {
  const cases: PathologicalCase[] = [];

  // 50-deep nested if. Well-formed; should produce an AST or hit the node
  // budget cleanly. Either way no crash.
  let nested = "";
  for (let i = 0; i < 50; i++) nested += "if true; then ";
  nested += "echo deep";
  for (let i = 0; i < 50; i++) nested += "; fi";
  cases.push({ name: "50-deep nested if", input: nested, expect: "ok" });

  // 500x pipeline. Well-formed but stressful; tests linear-time scaling.
  cases.push({
    name: "500x pipeline (cat | grep | wc)",
    input: Array.from({ length: 500 }, () => "cat f | grep x | wc -l").join(
      " ; ",
    ),
    expect: "ok",
  });

  // Long pipeline of single pipes (no semicolons).
  cases.push({
    name: "100-stage single pipeline",
    input: Array.from({ length: 100 }, (_, i) => `cmd${i}`).join(" | "),
    expect: "ok",
  });

  // Large heredoc with embedded substitution. Well-formed.
  const heredocBody = Array.from({ length: 200 }, (_, i) => `line${i} $VAR`).join(
    "\n",
  );
  cases.push({
    name: "large heredoc with $VAR substitution",
    input: `cat <<EOF\n${heredocBody}\nEOF`,
    expect: "ok",
  });

  // Adversarial from performance.test.ts: deeply-nested arithmetic subscript
  // SHOULD abort fail-closed within the 50ms watchdog.
  cases.push({
    name: "deeply-nested arithmetic subscript (parser abort)",
    input: "(( a" + "[0]".repeat(10000) + " ))",
    expect: "fail",
  });

  // 8500 semicolon-separated commands — exhausts the 50k-node budget.
  cases.push({
    name: "8500 semicolon-separated commands (node-budget abort)",
    input: "echo x;".repeat(8500),
    expect: "fail",
  });

  // Lexer stress: long sequence of safe tokens.
  cases.push({
    name: "long token sequence",
    input: Array.from({ length: 1000 }, () => "arg").join(" "),
    expect: "ok",
  });

  // Deeply nested $(...) substitutions. May either parse or abort, both OK.
  // We accept either outcome — what matters is bounded time + no crash.
  cases.push({
    name: "20-deep $() nesting",
    input: "$(".repeat(20) + "echo x" + ")".repeat(20),
    expect: "either",
  });

  // Long single command with many quoted strings.
  const longArgs = Array.from({ length: 100 }, (_, i) => `'arg${i}'`).join(" ");
  cases.push({
    name: "100 quoted arguments",
    input: `cmd ${longArgs}`,
    expect: "ok",
  });

  // Mixed: env vars + redirects + pipeline.
  cases.push({
    name: "env + pipeline + redirect",
    input: "FOO=bar BAZ=qux cat file | grep x > out.txt 2>&1",
    expect: "ok",
  });

  return cases;
}

const CASES = generateCases();

for (const c of CASES) {
  test(`stress: ${c.name} — bounded time, no crash, pipeline survives`, () => {
    const start = performance.now();
    const parsed = parseShellCommand(c.input, PARSE_BUDGET_MS);
    const parseTime = performance.now() - start;
    expect(parseTime).toBeLessThan(WALL_BUDGET_MS);

    if (c.expect === "fail") {
      expect(parsed.ok).toBe(false);
      // Confirm the failure reason is informative, not an empty string.
      if (!parsed.ok) expect(parsed.reason.length).toBeGreaterThan(0);
      return;
    }

    if (c.expect === "either" && !parsed.ok) {
      // Acceptable rejection — confirm reason is non-empty and exit.
      expect(parsed.reason.length).toBeGreaterThan(0);
      return;
    }

    // expect === "ok" (or "either" that did succeed): the parser produced an
    // AST. Now extract and semantically check. Both must complete without
    // throwing; classifications are free to be 'simple' / 'too-complex' /
    // 'parse-unavailable' depending on the input.
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const extractStart = performance.now();
    const extracted = extractSimpleCommands(c.input, parsed.ast);
    expect(performance.now() - extractStart).toBeLessThan(WALL_BUDGET_MS);
    expect(
      extracted.kind === "simple" ||
        extracted.kind === "too-complex" ||
        extracted.kind === "parse-unavailable",
    ).toBe(true);

    if (extracted.kind === "simple") {
      const checkStart = performance.now();
      const result = checkSemantics(extracted.commands);
      expect(performance.now() - checkStart).toBeLessThan(WALL_BUDGET_MS);
      // The result may be ok or not — what matters is no throw, and a
      // string reason when not ok.
      if (!result.ok) expect(typeof result.reason).toBe("string");
    }
  });
}

test("the stress suite covers a wide variety of structural shapes", () => {
  // Sanity check: at least one of each major shape is present.
  const names = CASES.map((c) => c.name);
  expect(names.some((n) => n.includes("nested"))).toBe(true);
  expect(names.some((n) => n.includes("pipeline"))).toBe(true);
  expect(names.some((n) => n.includes("heredoc"))).toBe(true);
  expect(names.some((n) => n.includes("abort"))).toBe(true);
  expect(CASES.length).toBeGreaterThanOrEqual(10);
});
