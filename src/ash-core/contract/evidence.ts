import { createHash } from 'node:crypto';

/**
 * Length-prefixed encoding: uint32BE(byteLength) ‖ utf-8 bytes.
 * Prevents field-boundary ambiguity when concatenating variable-length fields.
 */
function lengthPrefixed(value: string): Buffer {
  const body = Buffer.from(value, 'utf-8');
  const prefix = Buffer.alloc(4);
  prefix.writeUInt32BE(body.length, 0);
  return Buffer.concat([prefix, body]);
}

/**
 * Canonical evidence digest: SHA-256 over the length-prefixed concatenation of
 * (factId, tddArtifacts, auditSummary). Returns a 64-char lowercase hex string.
 */
export function evidenceDigest(
  factId: string,
  tddArtifacts: string,
  auditSummary: string,
): string {
  const canonical = Buffer.concat([
    lengthPrefixed(factId),
    lengthPrefixed(tddArtifacts),
    lengthPrefixed(auditSummary),
  ]);
  return createHash('sha256').update(canonical).digest('hex');
}
