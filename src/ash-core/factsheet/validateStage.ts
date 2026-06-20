export interface CandidatePatch { id: string; normalized: string; }
export interface ValidateDeps {
  runRegression: (patch: CandidatePatch) => Promise<number>;   // count of trusted-regression-test failures
  runReproduction: (patch: CandidatePatch) => Promise<boolean>; // reproduction test now passes ("Issue resolved")
}
export interface ValidationResult {
  winner: CandidatePatch | null;
  eligibleCount: number;
  voteBreakdown: Record<string, number>;
}

// Agentless-derived selection: min-regression && reproduction-passed, then majority vote
// over normalized patch text (tie-break: earliest index). Real test-running is injected.
export async function validateStage(
  candidates: CandidatePatch[],
  deps: ValidateDeps,
): Promise<ValidationResult> {
  if (candidates.length === 0) return { winner: null, eligibleCount: 0, voteBreakdown: {} };

  const annotated: { p: CandidatePatch; reg: number; repro: boolean }[] = [];
  for (const p of candidates) {
    annotated.push({ p, reg: await deps.runRegression(p), repro: await deps.runReproduction(p) });
  }

  const minReg = Math.min(...annotated.map((a) => a.reg));
  let eligible = annotated.filter((a) => a.reg === minReg && a.repro);
  if (eligible.length === 0) eligible = annotated.filter((a) => a.reg === minReg);

  const voteBreakdown: Record<string, number> = {};
  for (const a of eligible) voteBreakdown[a.p.normalized] = (voteBreakdown[a.p.normalized] ?? 0) + 1;

  let winner: CandidatePatch | null = null;
  let bestVote = -1;
  let bestIdx = Infinity;
  eligible.forEach((a, i) => {
    const v = voteBreakdown[a.p.normalized];
    if (v > bestVote || (v === bestVote && i < bestIdx)) {
      winner = a.p;
      bestVote = v;
      bestIdx = i;
    }
  });

  return { winner, eligibleCount: eligible.length, voteBreakdown };
}
