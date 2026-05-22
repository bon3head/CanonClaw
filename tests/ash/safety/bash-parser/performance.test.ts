import { test, expect } from "bun:test";
import { parseShellCommand } from "@ash/safety/bash-parser/parse-result";
import { parseSource } from "@ash/safety/bash-parser/bashParser";

test("parses a large well-formed command well under the 50ms default budget", () => {
  const big =
    "echo " + Array.from({ length: 2000 }, (_, i) => `a${i}`).join(" ");
  const start = performance.now();
  const r = parseShellCommand(big);
  expect(performance.now() - start).toBeLessThan(50);
  expect(r.ok).toBe(true);
});

test("tokenizer is linear: 4x input is well under 4x time (no quadratic blowup)", () => {
  const mk = (n: number) => "a " + "| b ".repeat(n);
  const time = (s: string) => {
    const t = performance.now();
    parseSource(s, Infinity);
    return performance.now() - t;
  };
  const t1 = time(mk(500));
  const t4 = time(mk(2000));
  // Linear would be ~4x; allow 10x slack for noise. Quadratic would be ~16x.
  expect(t4).toBeLessThan(t1 * 10 + 5);
});

test("pathological input aborts fail-closed within a bounded time", () => {
  // Deeply-nested subscripts exhaust the 50,000-node budget. Verbatim port
  // bucket-checks every 128 nodes, so the input must cross that threshold.
  const evil = "(( a" + "[0]".repeat(10000) + " ))";
  const start = performance.now();
  const r = parseShellCommand(evil); // 50ms default
  const elapsed = performance.now() - start;
  expect(r.ok).toBe(false); // node-budget / timeout abort
  expect(elapsed).toBeLessThan(250); // bounded — never runs away
});

test("a 0ms deadline aborts on inputs that cross the per-128-node check", () => {
  // The parser checks the deadline every 128 nodes, so a tiny command can
  // complete before any check fires. Use a long command to guarantee the
  // bucket check trips with a 0ms deadline.
  const long = "if a; then b; else c; fi;".repeat(500);
  const r = parseShellCommand(long, 0);
  expect(r.ok).toBe(false);
});
