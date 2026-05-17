import { test, expect } from "bun:test";
import { guardHarness } from "../../_helpers/fs";

test("the BoundaryGuard resolves a raw path through posix.normalize before policy", () => {
  const { guard } = guardHarness();
  const decision = guard.check("/sandbox/sub/../a/./b");
  expect(decision.allowed).toBe(true);
  expect(decision.guarded?.normalizedPath).toBe("/sandbox/a/b");
});

test("normalization runs first, so a ../ escape is normalized and then caught by policy", () => {
  const { guard } = guardHarness();
  // normalizes to /etc/passwd — only a pre-policy normalize step exposes that
  const decision = guard.check("/sandbox/../etc/passwd");
  expect(decision.allowed).toBe(false);
});
