/**
 * In-memory approval queue (MASTER_SPEC §2.5).
 *
 * Implements the non-blocking ApprovalChannel contract. Production swaps in a
 * Redis-backed list; the OobHitlRouter logic is identical against either.
 */
import type { ApprovalChannel, PendingApproval } from "./types";

export class InMemoryApprovalQueue implements ApprovalChannel {
  private readonly items: PendingApproval[] = [];

  push(item: PendingApproval): void {
    this.items.push(item);
  }

  pull(): PendingApproval | undefined {
    return this.items.shift();
  }

  size(): number {
    return this.items.length;
  }
}
