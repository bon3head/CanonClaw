import { test, expect } from "bun:test";
import corpus from "./corpus/golden-corpus.json";

test("golden corpus exists and is substantial (>= 2000 entries)", () => {
  expect(corpus.entries.length).toBeGreaterThanOrEqual(2000);
});

test("golden corpus records its grammar version", () => {
  // Grammar source is tree-sitter-bash@0.25.1: the plan named tree-sitter-wasms,
  // but its only release ships an ABI-incompatible grammar (see
  // scripts/gen-bash-corpus.ts header). meta.grammar records the real source.
  expect(corpus.meta.grammar).toMatch(/tree-sitter-bash@/);
});

test("every corpus entry is well-formed (input string + tree-shaped expected)", () => {
  for (const e of corpus.entries) {
    expect(typeof e.input).toBe("string");
    expect(typeof e.expected.type).toBe("string");
    expect(Array.isArray(e.expected.children)).toBe(true);
    expect(typeof e.expected.startIndex).toBe("number");
    expect(typeof e.expected.endIndex).toBe("number");
  }
});

test("corpus covers heredoc, expansion, and adversarial inputs", () => {
  const inputs = corpus.entries.map((e) => e.input);
  expect(inputs.some((i) => i.includes("<<EOF"))).toBe(true);
  expect(inputs.some((i) => i.includes("$("))).toBe(true);
  expect(inputs.some((i) => i.includes("rm -rf /"))).toBe(true);
});
