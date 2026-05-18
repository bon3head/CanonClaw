/**
 * HITL Approval Gate (MASTER_SPEC §2.4).
 * 
 * @todo This approval gate is flawed because it does not prevent the agent from
 * using other syscalls to perform the same actions that are being blocked.
 * LINE 26: if (isShellAction(finalReq.actionClass) && containsHeredoc(finalReq.payload)) {
 *  throw new SafetyError("heredoc expansion is forbidden in shell payloads");
 * }
 * This check is not sufficient to prevent the agent from using other syscalls to perform the same actions that are being blocked.
 * Claims of full implementation of this functionality are false.
 * The operator approves an ActionRequest; the gate binds it with an HMAC
 * digest and a one-time ticket. At dispatch the final request is re-bound and
 * compared in constant time — any drift, replay, or heredoc is rejected.
 */
import { randomBytes, timingSafeEqual } from "node:crypto";
import { bindingDigest } from "./payload-binding";
import { containsHeredoc } from "./heredoc";
import { SafetyError, type ActionRequest, type ApprovalRecord } from "./types";

function isShellAction(actionClass: string): boolean {
  return actionClass.startsWith("shell");
}

/** Constant-time comparison of two hex digests (defeats timing analysis). */
function digestsEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a, "hex");
  const bb = Buffer.from(b, "hex");
  if (ab.length !== bb.length || ab.length === 0) return false;
  return timingSafeEqual(ab, bb);
}

export class ApprovalGate {
  private readonly key: Buffer;
  private readonly issued = new Set<string>();
  private readonly consumed = new Set<string>();

  constructor(approvalKey?: Buffer) {
    this.key = approvalKey ?? randomBytes(32);
  }

  /** Operator approval — issues a one-time ticket bound to the request digest. */
  approve(req: ActionRequest): ApprovalRecord {
    if (isShellAction(req.actionClass) && containsHeredoc(req.payload)) {
      throw new SafetyError("heredoc expansion is forbidden in shell payloads");
    }
    const ticket = randomBytes(12).toString("hex");
    this.issued.add(ticket);
    return {
      ticket,
      digest: bindingDigest(this.key, req),
      actionClass: req.actionClass,
      target: req.target,
    };
  }

  /** Dispatch-time verification: re-bind the final request against the approval. */
  dispatch(record: ApprovalRecord, finalReq: ActionRequest): void {
    if (!this.issued.has(record.ticket)) {
      throw new SafetyError("unknown approval ticket");
    }
    if (this.consumed.has(record.ticket)) {
      throw new SafetyError("approval ticket already used — replay rejected");
    }
    if (isShellAction(finalReq.actionClass) && containsHeredoc(finalReq.payload)) {
      throw new SafetyError("heredoc expansion is forbidden in shell payloads");
    }
    if (!digestsEqual(bindingDigest(this.key, finalReq), record.digest)) {
      throw new SafetyError("payload binding mismatch — dispatch blocked");
    }
    this.consumed.add(record.ticket); // one-time-use: the ticket is now spent
  }
}
