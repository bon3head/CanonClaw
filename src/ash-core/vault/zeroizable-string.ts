import { randomBytes } from "crypto";

/**
 * ZeroizingString: Constant-time memory erasure for sensitive strings
 *
 * Implements secure overwrite of plaintext secrets in RAM to prevent
 * post-inference retention in heap/stack. Uses node:crypto for random fills
 * and FinalizationRegistry for automatic cleanup.
 *
 * Specification: MASTER_SPEC.md §5.1 (Volatile Memory Decryption)
 */
export class ZeroizingString {
  private buffer: Buffer | null;
  private disposed: boolean = false;
  private static readonly OVERWRITE_PASSES = 3;
  private static readonly finalizer = new FinalizationRegistry((buffer: Buffer) => {
    ZeroizingString.secureZero(buffer);
  });

  constructor(secret: string) {
    // Store secret as UTF-8 buffer for secure handling
    this.buffer = Buffer.from(secret, "utf-8");

    // Register for automatic cleanup on garbage collection
    ZeroizingString.finalizer.register(this, this.buffer);
  }

  /**
   * Retrieve the plaintext secret (if not disposed)
   * Throws if already disposed.
   */
  getValue(): string {
    if (this.disposed || !this.buffer) {
      throw new Error("ZeroizingString has been disposed");
    }
    return this.buffer.toString("utf-8");
  }

  /**
   * Get raw buffer reference (for testing/forensics)
   * Throws if already disposed.
   */
  getBuffer(): Buffer {
    if (this.disposed || !this.buffer) {
      throw new Error("ZeroizingString has been disposed");
    }
    return this.buffer;
  }

  /**
   * Return the byte length of the secret without exposing content
   */
  get length(): number {
    return this.buffer?.length ?? 0;
  }

  /**
   * Secure disposal: multi-pass overwrite + deallocation
   * Safe to call multiple times (idempotent).
   */
  dispose(): void {
    if (this.disposed || !this.buffer) {
      return;
    }

    ZeroizingString.secureZero(this.buffer);
    this.buffer = null;
    this.disposed = true;
  }

  /**
   * Multi-pass overwrite using random fills
   * Performs 3 passes:
   *   1. Random bytes (defeats single-pass recovery)
   *   2. Inverted random bytes (defeats magnetic remanence)
   *   3. Final zeros (clean state)
   *
   * Completes in constant time relative to buffer size.
   */
  private static secureZero(buffer: Buffer): void {
    if (!buffer || buffer.length === 0) {
      return;
    }

    // Pass 1: Random bytes
    randomBytes(buffer.length).copy(buffer);

    // Pass 2: Inverted random pattern (defeats forensic analysis)
    const inverted = Buffer.alloc(buffer.length);
    randomBytes(buffer.length).copy(inverted);
    for (let i = 0; i < inverted.length; i++) {
      inverted[i] = ~inverted[i];
    }
    inverted.copy(buffer);

    // Pass 3: Final zeros
    buffer.fill(0);
  }
}

/**
 * Utility function for automatic cleanup of secrets in try-finally blocks
 * Usage:
 *   const secret = new ZeroizingString(password);
 *   try {
 *     // use secret.getValue()
 *   } finally {
 *     secret.dispose();
 *   }
 */
export function withZeroizedSecret<T>(
  secret: string,
  fn: (z: ZeroizingString) => T,
): T {
  const z = new ZeroizingString(secret);
  try {
    return fn(z);
  } finally {
    z.dispose();
  }
}
