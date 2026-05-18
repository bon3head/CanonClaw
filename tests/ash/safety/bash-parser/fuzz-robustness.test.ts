
import { test, expect } from "bun:test";
import corpus from "./corpus/golden-corpus.json";
import { parseSource } from "@ash/safety/bash-parser/bashParser";

/**
 * Robustness suite. The golden corpus's ~2800 fuzz inputs are mostly
 * SYNTACTICALLY INVALID bash, so they cannot serve as a cross-grammar-version
 * AST-conformance oracle (see corpus/known-drift.md). They ARE, however, an
 * excellent adversarial-resilience corpus: the verbatim-ported parser must
 * survive every one of them fail-closed — return a tree or `null`, never throw,
 * never hang, never run away on time.
 */

test("parser never throws on any corpus input (incl. ~2800 malformed fuzz strings)", () => {
  let threw = 0;
  let firstThrow = "";
  for (const e of corpus.entries) {
    try {
      const r = parseSource(e.input);
      // parseSource must yield either a TsNode tree or null — nothing else.
      expect(r === null || (typeof r === "object" && typeof r.type === "string")).toBe(true);
    } catch (err) {
      threw++;
      if (firstThrow === "") {
        firstThrow = `${JSON.stringify(e.input)} -> ${err instanceof Error ? err.message : String(err)}`;
      }
    }
  }
  if (threw > 0) {
    expect(`${threw} inputs threw; first: ${firstThrow}`).toBe("0 inputs threw");
  }
  expect(threw).toBe(0);
});

test("parsing the whole corpus stays within bounded time — no runaway input", () => {
  const start = performance.now();
  for (const e of corpus.entries) parseSource(e.input);
  const elapsed = performance.now() - start;
  // ~2900 inputs, each individually capped by the 50ms parse budget; in
  // practice the full sweep is sub-second. A 10s ceiling catches a true
  // runaway (e.g. a budget guard that stopped firing) without flaking.
  expect(elapsed).toBeLessThan(10000);
});

test("the robustness corpus is substantial (>= 2000 inputs exercised)", () => {
  expect(corpus.entries.length).toBeGreaterThanOrEqual(2000);
});
