/**
 * Normalized Boundary Guard types (MASTER_SPEC §2.2).
 *
 * The guard depends on an `FsProbe` effect interface rather than the `fs`
 * module directly: production backs it with `realpathSync`/`lstat` inside a
 * mount namespace; tests back it with a controllable fake. Either way the
 * three-tier validation logic is identical and fully testable.
 */

/** The filesystem effects the BoundaryGuard needs — injected, never imported. */
export interface FsProbe {
  /** Resolve a path through symlinks to its real absolute location. */
  realpath(path: string): string;
  /** A fingerprint of the file's identity (inode + device + symlink target). */
  inodeSignature(path: string): string;
}

export interface GuardConfig {
  /** The SANDBOX_PATH root every resolved path must be contained within. */
  sandboxRoot: string;
  /** BLOCKED_HOST_PATHS — host locations no subagent may ever resolve into. */
  blockedHostPaths: string[];
}

/** An approved path plus the snapshot lock captured at check time. */
export interface GuardedPath {
  readonly rawPath: string;
  readonly normalizedPath: string;
  readonly realPath: string;
  /** Inode signature captured at check time — the atomic snapshot lock. */
  readonly snapshot: string;
}

export interface GuardDecision {
  allowed: boolean;
  reason?: string;
  guarded?: GuardedPath;
}
