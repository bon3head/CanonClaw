/**
 * Out-of-Band HITL Router (MASTER_SPEC §2.5).
 *
 * A subagent's interaction event is pushed to the approval queue and the
 * operator is notified over WebSocket — `requestApproval` returns immediately,
 * so the master control plane is never suspended awaiting a human.
 */
import { randomBytes } from "node:crypto";
import type {
  ApprovalChannel,
  ApprovalDecision,
  InteractionEvent,
  PendingApproval,
  WsNotifier,
} from "./types";

interface Deferred {
  promise: Promise<ApprovalDecision>;
  resolve: (decision: ApprovalDecision) => void;
}

export class OobHitlRouter {
  private readonly channel: ApprovalChannel;
  private readonly notifier: WsNotifier;
  private readonly pendings = new Map<string, PendingApproval>();
  private readonly deferreds = new Map<string, Deferred>();

  constructor(channel: ApprovalChannel, notifier: WsNotifier) {
    this.channel = channel;
    this.notifier = notifier;
  }

  /** Route an interaction event out of band. Non-blocking — returns at once. */
  requestApproval(event: InteractionEvent): PendingApproval {
    const id = randomBytes(8).toString("hex");
    const pending: PendingApproval = { id, event, resolved: false };
    this.pendings.set(id, pending);

    let resolveFn: (d: ApprovalDecision) => void = () => {};
    const promise = new Promise<ApprovalDecision>((res) => {
      resolveFn = res;
    });
    this.deferreds.set(id, { promise, resolve: resolveFn });

    this.channel.push(pending); // out of band — never stdin
    this.notifier.notify(pending); // operator notified over WebSocket
    return pending;
  }

  /** The subagent awaits its decision here; the control plane does not. */
  awaitDecision(id: string): Promise<ApprovalDecision> {
    const deferred = this.deferreds.get(id);
    if (!deferred) throw new Error(`unknown approval: ${id}`);
    return deferred.promise;
  }

  /** The operator resolves an approval out of band. */
  resolve(id: string, decision: ApprovalDecision): void {
    const pending = this.pendings.get(id);
    const deferred = this.deferreds.get(id);
    if (!pending || !deferred) throw new Error(`unknown approval: ${id}`);
    pending.resolved = true;
    deferred.resolve(decision);
  }

  /** Count of approvals still awaiting an operator decision. */
  pendingCount(): number {
    let open = 0;
    for (const p of this.pendings.values()) {
      if (!p.resolved) open += 1;
    }
    return open;
  }
}
