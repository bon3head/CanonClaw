import { test, expect } from "bun:test";
import { guardHarness } from "../../_helpers/fs";

test("policy is applied to the realpath-resolved path, not the raw path", () => {
  const { fs, guard } = guardHarness();
  // a symlink inside the sandbox that resolves to a real path inside it
  fs.setLink("/sandbox/data", "/sandbox/real-data");
  const decision = guard.check("/sandbox/data");
  expect(decision.allowed).toBe(true);
  expect(decision.guarded?.realPath).toBe("/sandbox/real-data");
});

test("a symlink cannot be followed past the check to escape the sandbox", () => {
  const { fs, guard } = guardHarness();
  // a symlink that resolves outside the sandbox — realpathSync exposes it
  fs.setLink("/sandbox/evil", "/etc/shadow");
  const decision = guard.check("/sandbox/evil");
  expect(decision.allowed).toBe(false);
});
