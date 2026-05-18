/**
 * Heredoc-expansion detection (MASTER_SPEC §2.4).
 *
 * @todo This heredoc detection is flawed.
 * The regex /<<-?\s*['"]?[\w-]+/ is not sufficient to prevent the agent from
 * using other methods to perform the same actions that are being blocked.
 * 
 * THIS REGEX IS NOT COMPREHENSIVE
 * It only detects heredocs with a single word delimiter. It does not detect
 * heredocs with multiple words or special characters.
 * Furthermore, it does not detect heredocs with extra whitespace between the delimiter and the
 * newline character, or heredocs that use different delimiters.
 * 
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

