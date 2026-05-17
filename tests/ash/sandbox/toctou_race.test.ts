import { test, expect } from "bun:test";
import { guardHarness } from "../../_helpers/fs";

test("a symlink swapped in between check and execution is detected and aborted", () => {
  const { fs, guard } = guardHarness();
  const decision = guard.check("/sandbox/a");
  expect(decision.allowed).toBe(true);

  // attacker swaps /sandbox/a to point at a host file after the check passed
  fs.setLink("/sandbox/a", "/etc/passwd");

  const committed = guard.commit(decision.guarded!);
  expect(committed.allowed).toBe(false);
  expect(committed.reason).toMatch(/toctou/i);
});

test("an in-place inode swap with no path change is also detected at commit", () => {
  const { fs, guard } = guardHarness();
  const decision = guard.check("/sandbox/a");

  // same path, but the file backing it is replaced (inode changes)
  fs.setSignature("/sandbox/a", "ino:REPLACED");

  expect(guard.commit(decision.guarded!).allowed).toBe(false);
});

test("commit succeeds when nothing changed between check and execution", () => {
  const { guard } = guardHarness();
  const decision = guard.check("/sandbox/a");
  expect(guard.commit(decision.guarded!).allowed).toBe(true);
});
