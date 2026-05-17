/**
 * Cryptographic Identity Anchor types (MASTER_SPEC §2.1).
 *
 * Authority in ASH is never a boolean flag. It is the capability set carried
 * by a token whose Ed25519 signature has verified against the local JWKS.
 */

export type Role = "OWNER" | "OPERATOR" | "SUBAGENT";
export type ProvenanceKind = "user" | "inter_session";

/** Permitted tools, encoded as a bitmask in the SUBAGENT_TOKEN. */
export const Tool = {
  ReadFile: 1 << 0,
  WriteFile: 1 << 1,
  ShellExec: 1 << 2,
  NetworkFetch: 1 << 3,
  SpawnSubagent: 1 << 4,
  ApproveHITL: 1 << 5,
} as const;
export type Tool = (typeof Tool)[keyof typeof Tool];

/** The signed claim set inside a SUBAGENT_TOKEN. */
export interface TokenClaims {
  sub: string;
  role: Role;
  /** Permitted-tool bitmask. */
  tools: number;
  /** The single task this token is bound to. */
  taskId: string;
  /** InputProvenance — distinguishes a user instruction from an inter-session one. */
  provenance: ProvenanceKind;
  iat: number;
  jti: string;
}

/** A verified capability set. Note: there is deliberately no `isOwner` flag. */
export interface Capabilities {
  readonly sub: string;
  readonly role: Role;
  readonly tools: number;
  readonly taskId: string;
  readonly provenance: ProvenanceKind;
}

/** Monotonic role ranking — used to detect authority-elevation attempts. */
export const ROLE_RANK: Record<Role, number> = {
  SUBAGENT: 0,
  OPERATOR: 1,
  OWNER: 2,
};

export class AuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AuthError";
  }
}
