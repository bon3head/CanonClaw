/**
 * Exclusive Resource Claims types (MASTER_SPEC §2.8).
 *
 * The Octopus exclusive-lock pattern: every mutating subagent obtains a
 * time-bounded, heartbeat-renewed claim so crashed agents auto-release and the
 * swarm never collides on shared state.
 */

export type ResourceKind = "file" | "git_branch" | "hub_port";

export interface ResourceRef {
  kind: ResourceKind;
  id: string;
}

export interface ExclusiveClaim {
  claimId: string;
  resource: ResourceRef;
  holder: string;
  grantedMs: number;
  expiresMs: number;
}

/** A monotonic clock — injected so lease expiry is deterministically testable. */
export type Clock = () => number;

export class ClaimError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ClaimError";
  }
}
