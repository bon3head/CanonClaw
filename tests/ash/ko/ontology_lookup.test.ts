import { test, expect } from "bun:test";
import { KoCompiler } from "@ash/ko/ko-compiler";
import { resolvePredicate, CANONICAL_PREDICATES } from "@ash/ko/ontology";
import { KoError } from "@ash/ko/types";

test("predicates are looked up from a deterministic ontology, never generated free-form", () => {
  // a free-form predicate the LLM invented is rejected
  expect(() => new KoCompiler().compile("user", "frobnicates", "python")).toThrow(KoError);
  // a known canonical predicate resolves to itself
  expect(resolvePredicate("uses")).toBe("uses");
  expect(CANONICAL_PREDICATES.length).toBeGreaterThan(0);
});
