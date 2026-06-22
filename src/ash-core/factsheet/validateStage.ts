export interface CandidatePatch { id: string; normalized: string; provider?: string; }
export interface ValidateDeps {
  runRegression: (patch: CandidatePatch) => Promise<number>;   // count of trusted-regression-test failures
  runReproduction: (patch: CandidatePatch) => Promise<boolean>; // reproduction test now passes ("Issue resolved")
}
export interface ValidationResult {
  winner: CandidatePatch | null;
  eligibleCount: number;
  voteBreakdown: Record<string, number>;
  /** D1 consensus-collapse guard: distinct providers in the winning bloc. Used as a
   *  tie-break (a multi-provider bloc beats a single-provider bloc on equal votes)
   *  because models share biases and can agree on the same wrong patch. */
  winnerProviderCount: number;
}

// Agentless-derived selection. The (minReg && repro) gate is the PRIMARY consensus
// signal (test-behavior equivalence — group by which tests pass). Among the eligible
// set, vote-blocs collapse by EXACT normalized-text equality, NOT fuzzy similarity:
// lexical similarity falsely merges semantically-opposite code patches
// (`if(x>0)` vs `if(x<0)`; `return 5` vs `return 9`) — see SP3-CODE-REVIEW-LEDGER R2-X.
// Tie-break: vote count, then provider diversity (D1), then earliest index.
// Real test-running is injected.
export async function validateStage(
  candidates: CandidatePatch[],
  deps: ValidateDeps,
): Promise<ValidationResult> {
  if (candidates.length === 0)
    return { winner: null, eligibleCount: 0, voteBreakdown: {}, winnerProviderCount: 0 };

  const annotated: { p: CandidatePatch; reg: number; repro: boolean }[] = [];
  for (const p of candidates) {
    annotated.push({ p, reg: await deps.runRegression(p), repro: await deps.runReproduction(p) });
  }

  const minReg = Math.min(...annotated.map((a) => a.reg));
  let eligible = annotated.filter((a) => a.reg === minReg && a.repro);
  if (eligible.length === 0) eligible = annotated.filter((a) => a.reg === minReg);

  // Exact-equality vote-blocs over the ELIGIBLE set (insertion-ordered).
  const blocs = new Map<string, number[]>();
  eligible.forEach((a, i) => {
    const arr = blocs.get(a.p.normalized);
    if (arr) arr.push(i);
    else blocs.set(a.p.normalized, [i]);
  });

  const distinctProviders = (idxs: number[]): number => {
    const set = new Set<string>();
    for (const i of idxs) {
      const prov = eligible[i].p.provider;
      if (prov) set.add(prov);
    }
    return set.size;
  };

  const voteBreakdown: Record<string, number> = {};
  let winnerIdxs: number[] | null = null;
  let bestVote = -1;
  let bestProviders = -1;
  let bestIdx = Infinity;
  for (const [key, idxs] of blocs) {
    voteBreakdown[key] = idxs.length;
    const pc = distinctProviders(idxs);
    const firstIdx = idxs[0];
    if (
      idxs.length > bestVote ||
      (idxs.length === bestVote && pc > bestProviders) ||
      (idxs.length === bestVote && pc === bestProviders && firstIdx < bestIdx)
    ) {
      bestVote = idxs.length;
      bestProviders = pc;
      bestIdx = firstIdx;
      winnerIdxs = idxs;
    }
  }

  const winner = winnerIdxs ? eligible[winnerIdxs[0]].p : null;
  const winnerProviderCount = winnerIdxs ? distinctProviders(winnerIdxs) : 0;

  return { winner, eligibleCount: eligible.length, voteBreakdown, winnerProviderCount };
}
