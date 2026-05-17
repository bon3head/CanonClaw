import { test, expect } from "bun:test";
import { guardHarness } from "../../_helpers/fs";

test("check() captures an immutable snapshot lock of the filesystem identity", () => {
  const { fs, guard } = guardHarness();
  const decision = guard.check("/sandbox/a");
  expect(decision.allowed).toBe(true);
  const guarded = decision.guarded!;

  // the snapshot is the lock token captured at check time
  const lockedSnapshot = guarded.snapshot;
  expect(lockedSnapshot).toBeTruthy();

  // mutating the filesystem after the check does NOT alter the captured lock
  fs.setSignature("/sandbox/a", "ino:MUTATED-AFTER-CHECK");
  expect(guarded.snapshot).toBe(lockedSnapshot);
  expect(Object.isFrozen(guarded)).toBe(true);
});
