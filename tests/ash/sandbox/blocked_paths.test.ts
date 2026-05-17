import { test, expect } from "bun:test";
import { guardHarness } from "../../_helpers/fs";

test("a resolved path matching BLOCKED_HOST_PATHS is denied access", () => {
  const { fs, guard } = guardHarness();
  fs.setLink("/sandbox/host-secrets", "/root/.ssh/id_ed25519");
  const decision = guard.check("/sandbox/host-secrets");
  expect(decision.allowed).toBe(false);
  expect(decision.reason).toMatch(/blocked/i);
});

test("the host docker socket is a blocked host path", () => {
  const { fs, guard } = guardHarness();
  fs.setLink("/sandbox/sock", "/var/run/docker.sock");
  expect(guard.check("/sandbox/sock").allowed).toBe(false);
});
