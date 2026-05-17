import { test, expect } from "bun:test";
import { KoCompiler } from "@ash/ko/ko-compiler";
import { hashKey } from "@ash/ko/ko-compiler";
import { CANONICAL_PREDICATES } from "@ash/ko/ontology";

test("synonymous predicates canonicalize to one form — no predicate drift", () => {
  const compiler = new KoCompiler();
  // "likes" and "prefers" must not both exist as relations for one fact
  const a = compiler.compile("user", "likes", "python");
  const b = compiler.compile("user", "prefers", "python");
  expect(a.predicate).toBe(b.predicate);
  expect(hashKey(a)).toBe(hashKey(b));
});

test("every canonical predicate is snake_case", () => {
  for (const predicate of CANONICAL_PREDICATES) {
    expect(predicate).toMatch(/^[a-z][a-z0-9_]*$/);
  }
});
