import { expect, test } from "bun:test";
import { normalizeAction } from "../../src/ash-core/action-normalize";

test("normalizes POSIX multiplexers and unknown tool aliases to fail-closed state", () => {
  const payload = "busybox sh -c 'rm -rf /'";
  const result = normalizeAction(payload);

  expect(result.action_class).toBe("unknown_sensitive_action");
  expect(result.allowed).toBe(false);
});

test("allows standard actions", () => {
  const payload = "echo 'hello world'";
  const result = normalizeAction(payload);

  expect(result.action_class).toBe("standard_action");
  expect(result.allowed).toBe(true);
});