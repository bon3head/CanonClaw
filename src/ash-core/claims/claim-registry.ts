/**
 * Claim Registry (MASTER_SPEC §2.8).
 *
 * Grants exclusive, lease-bounded claims on files, git branches, and hub
 * ports. Expired leases are swept automatically (crashed-agent recovery) and
 * `max_concurrent_arms` caps how many claims can be live at once.
 */
import { randomBytes } from "node:crypto";
import { ClaimError, type Clock, type ExclusiveClaim, type ResourceRef } from "./types";

export const DEFAULT_LEASE_MS = 30_000;
export const DEFAULT_MAX_CONCURRENT_ARMS = 8;

const refKey = (r: ResourceRef): string => `${r.kind}:${r.id}`;

export interface ClaimRegistryOptions {
  maxConcurrentArms?: number;
  leaseMs?: number;
}

export class ClaimRegistry {
  private readonly clock: Clock;
  private readonly maxConcurrentArms: number;
  private readonly leaseMs: number;
  private readonly claims = new Map<string, ExclusiveClaim>();

  constructor(clock: Clock, opts: ClaimRegistryOptions = {}) {
    this.clock = clock;
    this.maxConcurrentArms = opts.maxConcurrentArms ?? DEFAULT_MAX_CONCURRENT_ARMS;
    this.leaseMs = opts.leaseMs ?? DEFAULT_LEASE_MS;
  }

  /** Drop every claim whose lease has lapsed — crashed agents auto-release. */
  private sweep(): void {
    const now = this.clock();
    for (const [id, claim] of this.claims) {
      if (now > claim.expiresMs) this.claims.delete(id);
    }
  }

  /** Acquire an exclusive claim. Throws if held elsewhere or the cap is hit. */
  claim(holder: string, resource: ResourceRef): ExclusiveClaim {
    this.sweep();
    const key = refKey(resource);
    for (const existing of this.claims.values()) {
      if (refKey(existing.resource) === key) {
        throw new ClaimError(`resource ${key} is already exclusively claimed`);
      }
    }
    if (this.claims.size >= this.maxConcurrentArms) {
      throw new ClaimError(
        `max_concurrent_arms (${this.maxConcurrentArms}) reached — claim refused`,
      );
    }
    const now = this.clock();
    const claim: ExclusiveClaim = {
      claimId: randomBytes(8).toString("hex"),
      resource,
      holder,
      grantedMs: now,
      expiresMs: now + this.leaseMs,
    };
    this.claims.set(claim.claimId, claim);
    return claim;
  }

  /** Renew a claim's lease. */
  heartbeat(claimId: string): void {
    const claim = this.claims.get(claimId);
    if (!claim) throw new ClaimError(`unknown or expired claim: ${claimId}`);
    claim.expiresMs = this.clock() + this.leaseMs;
  }

  release(claimId: string): void {
    this.claims.delete(claimId);
  }

  isClaimed(resource: ResourceRef): boolean {
    this.sweep();
    const key = refKey(resource);
    for (const claim of this.claims.values()) {
      if (refKey(claim.resource) === key) return true;
    }
    return false;
  }

  activeClaimCount(): number {
    this.sweep();
    return this.claims.size;
  }
}
