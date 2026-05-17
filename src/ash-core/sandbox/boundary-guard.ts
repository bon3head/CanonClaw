/**
 * Normalized Boundary Guard (MASTER_SPEC §2.2).
 *
 * Three-tier validation — posix.normalize → realpath → BLOCKED_HOST_PATHS +
 * SANDBOX_PATH containment — followed by an atomic snapshot lock. `commit()`
 * re-verifies against that lock so a symlink swapped in after the check
 * (TOCTOU, CVE-2026-44112 / CVE-2026-44113) is detected and aborted.
 */
import type { FsProbe, GuardConfig, GuardDecision, GuardedPath } from "./types";
import { isWithin, matchesBlocked, normalizePath } from "./path-policy";

export class BoundaryGuard {
  private readonly config: GuardConfig;
  private readonly fs: FsProbe;

  constructor(config: GuardConfig, fs: FsProbe) {
    this.config = config;
    this.fs = fs;
  }

  /** Validate a raw path and, on success, capture its snapshot lock. */
  check(rawPath: string): GuardDecision {
    const normalizedPath = normalizePath(rawPath); // tier 1
    const realPath = this.fs.realpath(normalizedPath); // tier 2

    // tier 3 — policy is applied to the *resolved* path, never the raw input
    const blocked = matchesBlocked(realPath, this.config.blockedHostPaths);
    if (blocked) {
      return { allowed: false, reason: `blocked host path: ${blocked}` };
    }
    if (!isWithin(this.config.sandboxRoot, realPath)) {
      return {
        allowed: false,
        reason: `path escapes the sandbox root ${this.config.sandboxRoot}`,
      };
    }

    const snapshot = this.fs.inodeSignature(realPath); // atomic snapshot lock
    return {
      allowed: true,
      guarded: Object.freeze({ rawPath, normalizedPath, realPath, snapshot }),
    };
  }

  /** Re-verify a guarded path at execution time against its snapshot lock. */
  commit(guarded: GuardedPath): GuardDecision {
    const realPathNow = this.fs.realpath(guarded.normalizedPath);
    if (realPathNow !== guarded.realPath) {
      return { allowed: false, reason: "TOCTOU: path resolved differently since the check" };
    }
    if (this.fs.inodeSignature(realPathNow) !== guarded.snapshot) {
      return { allowed: false, reason: "TOCTOU: filesystem identity changed since the check" };
    }
    if (!isWithin(this.config.sandboxRoot, realPathNow)) {
      return { allowed: false, reason: "TOCTOU: path escaped the sandbox since the check" };
    }
    return { allowed: true, guarded };
  }
}
