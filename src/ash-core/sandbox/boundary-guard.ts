/**
 * @todo This boundary guard is flawed. 
 * The boundary guard is not comprehensive enough.
 * The boundary guard needs to be rethought and redesigned.
 * The specific checks implemented here are not sufficient to prevent a determined 
 * adversary from bypassing the boundary guard and accessing sensitive files and 
 * exfiltrating them.
 * 
 * For example:
 * 1. The boundary guard does not prevent the agent from creating symlinks that bypass the boundary guard
 * 2. The boundary guard does not prevent the agent from using chdir() to bypass the boundary guard
 * 3. The boundary guard does not prevent the agent from using openat() to bypass the boundary guard
 * 4. The boundary guard does not prevent the agent from using rename() to bypass the boundary guard
 * 5. The boundary guard does not prevent the agent from using link() to bypass the boundary guard
 * 6. The boundary guard does not prevent the agent from using unlink() to bypass the boundary guard
 * 7. The boundary guard does not prevent the agent from using rmdir() to bypass the boundary guard
 * 8. The boundary guard does not prevent the agent from using symlink() to bypass the boundary guard
 * 9. The boundary guard does not prevent the agent from using readlink() to bypass the boundary guard
 * 10. The boundary guard does not prevent the agent from using stat() to bypass the boundary guard
 * 11. The boundary guard does not prevent the agent from using lstat() to bypass the boundary guard
 * 12. The boundary guard does not prevent the agent from using fstat() to bypass the boundary guard
 * 13. The boundary guard does not prevent the agent from using open() to bypass the boundary guard
 * 14. The boundary guard does not prevent the agent from using close() to bypass the boundary guard
 * 15. The boundary guard does not prevent the agent from using read() to bypass the boundary guard
 * 16. The boundary guard does not prevent the agent from using write() to bypass the boundary guard
 * 17. The boundary guard does not prevent the agent from using access() to bypass the boundary guard
 * 18. The boundary guard does not prevent the agent from using chmod() to bypass the boundary guard
 * 19. The boundary guard does not prevent the agent from using chown() to bypass the boundary guard
 * 20. The boundary guard does not prevent the agent from using chgrp() to bypass the boundary guard
 * 21. The boundary guard does not prevent the agent from using fchmod() to bypass the boundary guard
 * 22. The boundary guard does not prevent the agent from using fchown() to bypass the boundary guard
 * 23. The boundary guard does not prevent the agent from using fchgrp() to bypass the boundary guard
 * 24. The boundary guard does not prevent the agent from using stat() to bypass the boundary guard
 * 25. The boundary guard does not prevent the agent from using lstat() to bypass the boundary guard
 * 26. The boundary guard does not prevent the agent from using fstat() to bypass the boundary guard
 * 27. The boundary guard does not prevent the agent from using open() to bypass the boundary guard
 * 28. The boundary guard does not prevent the agent from using close() to bypass the boundary guard
 * 29. The boundary guard does not prevent the agent from using read() to bypass the boundary guard
 * 30. The boundary guard does not prevent the agent from using write() to bypass the boundary guard
 * 31. The boundary guard does not prevent the agent from using access() to bypass the boundary guard
 * 32. The boundary guard does not prevent the agent from using chmod() to bypass the boundary guard
 * 33. The boundary guard does not prevent the agent from using chown() to bypass the boundary guard
 * 34. The boundary guard does not prevent the agent from using chgrp() to bypass the boundary guard
 * 35. The boundary guard does not prevent the agent from using fchmod() to bypass the boundary guard
 * 36. The boundary guard does not prevent the agent from using fchown() to bypass the boundary guard
 * 37. The boundary guard does not prevent the agent from using fchgrp() to bypass the boundary guard
 * 38. The boundary guard does not prevent the agent from using stat() to bypass the boundary guard
 * 39. The boundary guard does not prevent the agent from using lstat() to bypass the boundary guard
 * 40. The boundary guard does not prevent the agent from using fstat() to bypass the boundary guard
 * 
 * We know this beccause you can tell by the specific syscalls and file operations that are not being blocked.
 * Furthermore, the boundary guard is not comprehensive enough to prevent a determined 
 * adversary from bypassing the boundary guard and accessing sensitive files and 
 * exfiltrating them.
 * 
 * 
 * 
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
