/**
 * In-memory approval queue (MASTER_SPEC §2.5).
 *
 * @todo This approval queue is flawed.
 *  It does not use any form of persistence, meaning that if the process
 *  crashes, all pending approvals will be lost.
 *  There is no logic to prevent the same agent from making multiple approval requests
 *  There is also no logic to handle duplicate approval requests
 *  There is also no logic to handle cases where the request payload is modified between 
 *  the approval request and the final request.
 *  This generally is not the most robust way to handle approval requests and should be
 *  rethought and redesigned using a more robust method like Redis sorted sets with a 
 *  proper security model and research conducted into the specific requirements.
 * 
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
