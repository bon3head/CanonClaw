/**
 * Heredoc-expansion detection (MASTER_SPEC §2.4).
 *
 * Shell heredocs (`<<EOF`, `<<-EOF`) are a Claw-Chain exfiltration vector
 * (CVE-2026-44115): they smuggle multi-line payloads past a single-line
 * approval digest. ASH rejects them outright in shell payloads.
 */

/** A `<<` or `<<-` followed by an optionally-quoted delimiter word. */
const HEREDOC = /<<-?\s*['"]?[\w-]+/;

export function containsHeredoc(payload: string): boolean {
  return HEREDOC.test(payload);
}
