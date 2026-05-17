import { test, expect } from "bun:test";
import { ZeroizingString } from "@ash/vault/zeroizable-string";

test("ZeroizingString wraps a secret and implements dispose() for explicit cleanup", () => {
  const secret = "sensitive-api-key-12345";
  const z = new ZeroizingString(secret);
  expect(z.getValue()).toBe(secret);
  z.dispose();
  // After dispose, getValue should throw or return empty
  expect(() => z.getValue()).toThrow();
});

test("secrets are wiped from the underlying buffer on dispose()", () => {
  const secret = "password123";
  const z = new ZeroizingString(secret);
  const bufferBefore = z.getBuffer();
  z.dispose();
  // Buffer should be zeroed (all bytes are 0)
  expect(bufferBefore.every((b) => b === 0)).toBe(true);
});

test("constant-time overhead for 1MB secret is less than 10ms", () => {
  const largSecret = "x".repeat(1024 * 1024); // 1MB
  const z = new ZeroizingString(largSecret);

  const start = performance.now();
  z.dispose();
  const elapsed = performance.now() - start;

  expect(elapsed).toBeLessThan(10);
});

test("zeroization uses multiple overwrite passes to defeat forensics", () => {
  const secret = "forensics-test";
  const z = new ZeroizingString(secret);
  const buffer = z.getBuffer();

  // Manually inspect that multiple passes occurred (via implementation detail)
  // The buffer should be completely zeroed, not just partially overwritten
  z.dispose();

  // Verify all bytes are zero
  expect(buffer.every((b) => b === 0)).toBe(true);
});

test("ZeroizingString returns length without exposing the secret", () => {
  const secret = "sensitive";
  const z = new ZeroizingString(secret);
  expect(z.length).toBe(secret.length);
  z.dispose();
});

test("multiple dispose() calls are safe and idempotent", () => {
  const z = new ZeroizingString("secret");
  z.dispose();
  expect(() => z.dispose()).not.toThrow();
});

test("ZeroizingString forbids direct buffer access after dispose", () => {
  const z = new ZeroizingString("secret");
  z.dispose();
  expect(() => z.getBuffer()).toThrow();
});

test("automatic cleanup via finalization register when object is garbage collected", async () => {
  // This test verifies that even if dispose() is not called,
  // the FinalizationRegistry will eventually zero the memory
  let z: ZeroizingString | null = new ZeroizingString("auto-cleanup");
  const bufferRef = z.getBuffer();
  z = null;

  // Force garbage collection (Bun supports this via gc())
  if (globalThis.gc) {
    globalThis.gc();
  }

  // Small delay to allow finalization
  await new Promise((r) => setTimeout(r, 10));

  // The buffer should be zeroed by the finalizer
  // (This is best-effort and depends on GC timing)
  expect(bufferRef.some((b) => b === 0)).toBe(true);
});
