import { test, expect } from "bun:test";
import { hybridSimilarity, groupSimilar } from "../../../src/ash-core/factsheet/semanticConsensus";

test("identical strings score 1.0", () => {
  expect(hybridSimilarity("fix the off-by-one in loop", "fix the off-by-one in loop")).toBe(1.0);
});

test("high token-overlap (subset) scores strictly between 0.5 and 1.0", () => {
  const s = hybridSimilarity("the quick brown fox", "the quick brown fox jumps");
  expect(s).toBeGreaterThan(0.5);
  expect(s).toBeLessThan(1.0);
});

test("groupSimilar collapses paraphrases into one bloc, unrelated stays separate", () => {
  const groups = groupSimilar([
    "add a null check to the parser",
    "add null check in parser",
    "delete the temp file on exit",
  ]);
  expect(groups.length).toBe(2);
  const sorted = groups.map((g) => [...g].sort((x, y) => x - y)).sort((a, b) => a[0] - b[0]);
  expect(sorted[0]).toEqual([0, 1]);
  expect(sorted[1]).toEqual([2]);
});

test("disjoint texts score below the grouping threshold", () => {
  expect(hybridSimilarity("rename variable foo", "increase timeout budget")).toBeLessThan(0.7);
});

test("groupSimilar handles empty and singleton inputs", () => {
  expect(groupSimilar([])).toEqual([]);
  expect(groupSimilar(["only one"])).toEqual([[0]]);
});

test("content-free (stopword-only) distinct strings score below the grouping threshold", () => {
  // review finding #3: empty token sets must not inflate jaccard/cosine to 1.0
  expect(hybridSimilarity("the a is", "of to in")).toBeLessThan(0.7);
});
