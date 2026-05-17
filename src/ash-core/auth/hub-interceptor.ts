/**
 * HubInterceptor (MASTER_SPEC §2.1).
 *
 * Intercepts every MCP call and authorizes it against the token's verified
 * capabilities. Caller-supplied headers are NEVER consulted for authority —
 * the structural fix for OpenClaw CVE-2026-44118 (boolean is-owner header
 * spoofing).
 */
import { AuthError, ROLE_RANK, type Capabilities, type Role } from "./types";
import type { IdentityAnchor } from "./identity-anchor";

export interface McpCall {
  token: string;
  /** A single Tool bit being requested. */
  tool: number;
  taskId: string;
  /** Caller-supplied headers — deliberately ignored for authority decisions. */
  headers?: Record<string, string>;
  /** A role the call reaches for; an elevation attempt if above the token role. */
  requestedRole?: Role;
}

export interface InterceptDecision {
  allowed: boolean;
  reason?: string;
  capabilities?: Capabilities;
}

export class HubInterceptor {
  private readonly anchor: IdentityAnchor;

  constructor(anchor: IdentityAnchor) {
    this.anchor = anchor;
  }

  intercept(call: McpCall): InterceptDecision {
    let caps: Capabilities;
    try {
      caps = this.anchor.verify(call.token);
    } catch (err) {
      return {
        allowed: false,
        reason: err instanceof AuthError ? err.message : "identity verification failed",
      };
    }

    // The token is bound to exactly one task.
    if (call.taskId !== caps.taskId) {
      return { allowed: false, reason: "task_id mismatch", capabilities: caps };
    }
    // Tool must be present in the signed permission bitmask.
    if ((caps.tools & call.tool) === 0) {
      return {
        allowed: false,
        reason: "tool not permitted by token bitmask",
        capabilities: caps,
      };
    }
    // A call may not reach above the token's signed role. `call.headers` is
    // intentionally never read here — authority is the signature alone.
    if (call.requestedRole && ROLE_RANK[call.requestedRole] > ROLE_RANK[caps.role]) {
      return { allowed: false, reason: "authority elevation denied", capabilities: caps };
    }
    return { allowed: true, capabilities: caps };
  }
}
