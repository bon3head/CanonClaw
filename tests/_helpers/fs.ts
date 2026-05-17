/** Controllable fake FsProbe + guard harness for BoundaryGuard tests. */
import type { FsProbe } from "@ash/sandbox/types";
import { BoundaryGuard } from "@ash/sandbox/boundary-guard";
import { DEFAULT_BLOCKED_HOST_PATHS } from "@ash/sandbox/path-policy";

/**
 * A fake filesystem probe. By default every path resolves to itself with a
 * stable signature; tests mutate `links`/`sigs` to simulate symlinks and
 * TOCTOU swaps.
 */
export class FakeFsProbe implements FsProbe {
  private readonly links = new Map<string, string>();
  private readonly sigs = new Map<string, string>();

  realpath(path: string): string {
    return this.links.get(path) ?? path;
  }

  inodeSignature(path: string): string {
    return this.sigs.get(path) ?? `ino:${path}`;
  }

  /** Point `from` at `to` — simulates a symlink. */
  setLink(from: string, to: string): void {
    this.links.set(from, to);
  }

  /** Override the inode signature of a real path — simulates an inode swap. */
  setSignature(path: string, sig: string): void {
    this.sigs.set(path, sig);
  }
}

export function guardHarness(sandboxRoot = "/sandbox") {
  const fs = new FakeFsProbe();
  const guard = new BoundaryGuard(
    { sandboxRoot, blockedHostPaths: DEFAULT_BLOCKED_HOST_PATHS },
    fs,
  );
  return { fs, guard };
}
