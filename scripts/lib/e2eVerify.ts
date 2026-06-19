// SP2 §8 e2e criterion logic: count DISTINCT provider:model pool identities in
// A0/KAME log text, to verify a live fleet run actually spread across >=2 pools.
//
// The live run (real A0 + real keys) is human-gated; this is the pure, format-agnostic,
// FAIL-CLOSED counter it feeds into. If the identity regex does not match the real log
// format, the count is UNDER-reported, so `meetsSpread` is conservatively `false` — the
// spread goal is never falsely reported as met (design §3 fail-closed spine).

/**
 * Identity pattern for KAME chat-pool log lines, VERIFIED against real agent-zero logs
 * (2026-06-19): "[KAME] Chat|<model> ✅ <keyid>". The chat model is the pool identity;
 * Util| lines are intentionally excluded. A mismatch still fails closed (under-counts).
 */
const DEFAULT_IDENTITY_RE = /Chat\|([^\s✅]+)/gi;

export function countDistinctPools(
  logText: string,
  identityRegex: RegExp = DEFAULT_IDENTITY_RE,
): { count: number; identities: string[] } {
  // matchAll requires a global regex; normalise without mutating the caller's value.
  const flags = identityRegex.flags.includes("g") ? identityRegex.flags : identityRegex.flags + "g";
  const re = new RegExp(identityRegex.source, flags);

  const found = new Set<string>();
  for (const m of logText.matchAll(re)) {
    const id = m[1]?.trim().toLowerCase();
    if (id) found.add(id);
  }
  return { count: found.size, identities: [...found] };
}

/** The §8 e2e spread criterion: a fleet run must exercise >=2 distinct provider:model pools. */
export function meetsSpread(logText: string, minPools = 2, identityRegex?: RegExp): boolean {
  return countDistinctPools(logText, identityRegex).count >= minPools;
}
