import { groupSimilar } from "./semanticConsensus";

export interface CandidatePatch { id: string; normalized: string; provider?: string; }
export interface ValidateDeps {
  runRegression: (patch: CandidatePatch) => Promise<number>;   // count of trusted-regression-test failures
  runReproduction: (patch: CandidatePatch) => Promise<boolean>; // reproduction test now passes ("Issue resolved")
}
export interface ValidationResult {
  winner: CandidatePatch | null;
  eligibleCount: number;
  voteBreakdown: Record<string, number>;
  /** D1 consensus-collapse guard: distinct providers in the winning bloc. A
   *  single-provider bloc is weaker evidence than a multi-provider one (models
   *  share biases and can agree on the same wrong patch). 0 when no provider set. */
  winnerProviderCount: number;
}

// Agentless-derived selection: min-regression && reproduction-passed gate FIRST,
// then a majority vote over SEMANTIC vote-blocs (near-duplicate patches collapse
// into one bloc via hybrid similarity; tie-break: earliest index). The gate runs
// before any consensus, so similarity can never admit a patch the tests reject.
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

  // Semantic vote-bloc collapse over the ELIGIBLE set only.
  const groups = groupSimilar(eligible.map((a) => a.p.normalized));

  const voteBreakdown: Record<string, number> = {};
  let winnerGroup: number[] | null = null;
  let bestVote = -1;
  let bestIdx = Infinity;
  for (const g of groups) {
    const repIdx = g[0]; // earliest index = bloc representative
    voteBreakdown[eligible[repIdx].p.normalized] = g.length;
    if (g.length > bestVote || (g.length === bestVote && repIdx < bestIdx)) {
      bestVote = g.length;
      bestIdx = repIdx;
      winnerGroup = g;
    }
  }

  const winner = winnerGroup ? eligible[winnerGroup[0]].p : null;

  let winnerProviderCount = 0;
  if (winnerGroup) {
    const providers = new Set<string>();
    for (const idx of winnerGroup) {
      const prov = eligible[idx].p.provider;
      if (prov) providers.add(prov);
    }
    winnerProviderCount = providers.size;
  }

  return { winner, eligibleCount: eligible.length, voteBreakdown, winnerProviderCount };
}
