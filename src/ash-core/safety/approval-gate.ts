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
import { parseShellCommand } from "./bash-parser/parse-result";
import { extractSimpleCommands } from "./bash-parser/security-extract";
import { checkSemantics } from "./bash-parser/check-semantics";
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

/**
 * Read the bash-gate feature flag from the environment. Returns true only
 * when ASH_BASH_GATE is explicitly set to "on" (case-insensitive). Any other
 * value, or unset, leaves the bash gate disabled — preserving the existing
 * heredoc-only behavior for safe rollout.
 */
function bashGateFromEnv(): boolean {
  const v = process.env.ASH_BASH_GATE;
  return typeof v === "string" && v.toLowerCase() === "on";
}

export interface ApprovalGateOptions {
  /**
   * Enable the bash-parser-driven semantic safety gate. When on, shell
   * payloads are parsed via parseShellCommand, structured via
   * extractSimpleCommands, then semantically checked via checkSemantics —
   * with fail-closed behavior on every error path. Defaults to the
   * ASH_BASH_GATE env var ("on" → true; anything else → false).
   */
  enableBashGate?: boolean;
}

export class ApprovalGate {
  private readonly key: Buffer;
  private readonly issued = new Set<string>();
  private readonly consumed = new Set<string>();
  private readonly enableBashGate: boolean;

  constructor(approvalKey?: Buffer, opts: ApprovalGateOptions = {}) {
    this.key = approvalKey ?? randomBytes(32);
    this.enableBashGate = opts.enableBashGate ?? bashGateFromEnv();
  }

  /**
   * Bash-gate check. When enabled, parse → extract → semantically check the
   * shell payload. Fail-closed on every error path: a parse error, a
   * too-complex extraction, or any semantic failure rejects the payload
   * with a surfaced reason so the operator can see WHY.
   *
   * No-op when the gate is disabled (flag-off path is byte-identical to
   * the pre-gate behavior).
   */
  private checkBashPayload(payload: string): void {
    if (!this.enableBashGate) return;
    const parsed = parseShellCommand(payload, 50);
    if (!parsed.ok) {
      throw new SafetyError(`bash-gate: parse failed — ${parsed.reason}`);
    }
    const extracted = extractSimpleCommands(payload, parsed.ast);
    if (extracted.kind === "too-complex") {
      throw new SafetyError(`bash-gate: too complex — ${extracted.reason}`);
    }
    if (extracted.kind === "parse-unavailable") {
      throw new SafetyError("bash-gate: parse-unavailable — fail-closed");
    }
    const semantic = checkSemantics(extracted.commands);
    if (!semantic.ok) {
      throw new SafetyError(`bash-gate: ${semantic.reason}`);
    }
  }

  /** Operator approval — issues a one-time ticket bound to the request digest. */
  approve(req: ActionRequest): ApprovalRecord {
    if (isShellAction(req.actionClass)) {
      if (containsHeredoc(req.payload)) {
        throw new SafetyError(
          "heredoc expansion is forbidden in shell payloads",
        );
      }
      this.checkBashPayload(req.payload);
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
    if (isShellAction(finalReq.actionClass)) {
      if (containsHeredoc(finalReq.payload)) {
        throw new SafetyError(
          "heredoc expansion is forbidden in shell payloads",
        );
      }
      // Defense-in-depth: re-run bash-gate at dispatch. If approve() was
      // bypassed (e.g. flag flipped between approve and dispatch, or an
      // attacker forges an ApprovalRecord), the gate still rejects.
      this.checkBashPayload(finalReq.payload);
    }
    if (!digestsEqual(bindingDigest(this.key, finalReq), record.digest)) {
      throw new SafetyError("payload binding mismatch — dispatch blocked");
    }
    this.consumed.add(record.ticket); // one-time-use: the ticket is now spent
  }
}
