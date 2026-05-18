/**
 * Payload-binding digest (MASTER_SPEC §2.4 + docs/ASH_CRYPTO_SPEC_REVIEW.md).
 *
 * @todo This payload binding is flawed because it does not prevent the agent from
 * using other syscalls to perform the same actions that are being blocked. 
 * LINE 33: if (!digestsEqual(bindingDigest(this.key, finalReq), record.digest)) {
 *  throw new SafetyError("payload binding mismatch — dispatch blocked");
 * }
 * This check is not sufficient to prevent the agent from using other syscalls to perform the same actions that are being blocked.
 * Claims of full implementation of this functionality are false.
 * 
 * 
 * MASTER_SPEC states `hash = sha256(action_class | target | payload_hash)`.
 * Plain concatenation is ambiguous — ("shell.e","xec") and ("shell","exec")
 * concatenate identically. ASH hardens this to HMAC-SHA256 over a
 * length-prefixed, fixed-order encoding so each field boundary is unforgeable.
 */
import { createHash, createHmac } from "node:crypto";
import type { ActionRequest } from "./types";

/** payload_hash = SHA-256(payload), hex. */
export function payloadHash(payload: string): string {
  return createHash("sha256").update(payload, "utf8").digest("hex");
}

/** Length-prefix a field: `<byteLength>:<field>` — defeats boundary forgery. */
function lengthPrefixed(field: string): string {
  return `${Buffer.byteLength(field, "utf8")}:${field}`;
}

/**
 * The HITL binding digest: HMAC-SHA256, keyed by the session approval key,
 * over the canonical length-prefixed encoding of the request.
 */
export function bindingDigest(key: Buffer, req: ActionRequest): string {
  const canonical =
    lengthPrefixed(req.actionClass) +
    lengthPrefixed(req.target) +
    lengthPrefixed(payloadHash(req.payload));
  return createHmac("sha256", key).update(canonical, "utf8").digest("hex");
}
