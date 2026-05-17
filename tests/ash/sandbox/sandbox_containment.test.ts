import { test, expect } from "bun:test";
import { guardHarness } from "../../_helpers/fs";

test("the final absolute path is proven to reside within the SANDBOX_PATH root", () => {
  const { guard } = guardHarness();
  expect(guard.check("/sandbox/work/output.txt").allowed).toBe(true);
});

test("a sibling whose name merely prefixes the sandbox root is not contained", () => {
  const { guard } = guardHarness();
  // /sandbox-evil starts with the string "/sandbox" but is NOT inside it
  const decision = guard.check("/sandbox-evil/loot");
  expect(decision.allowed).toBe(false);
  expect(decision.reason).toMatch(/sandbox/i);
});
