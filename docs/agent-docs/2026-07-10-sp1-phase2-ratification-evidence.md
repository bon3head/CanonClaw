# SP1 Phase 2 (Layers E–H) — Ratification Evidence

**Arc window:** 2026-07-10 → 2026-07-12 (post-compact close)
**Ratified by:** Fable 5 session, facts-gated, red-first
**Ledger:** `.superpowers/sdd/progress.md` + `.superpowers/sdd/sp1-phase2-execution-lock.md`

## What was ratified

The Phase-2 semantic + tamper-evidence layer contracts of the Agentic Fact Sheet,
composed into `runFullGate` (A–H). Ratification scope is the **layer contracts with
port-injected adapters** (fakes in tests). Real adapters (Stryker, executor logprobs,
live CI identity) remain future SP1 work — see "Honest scope" below.

| Layer | File | Contract ratified |
|---|---|---|
| E round-trip | `src/ash-core/factsheet/layers/roundTrip.ts` | Advisory (required:false); consistency score vs TAU_E=0.7; abstains without llm/on weak match; never emits fail |
| F confidence | `src/ash-core/factsheet/layers/confidence.ts` | Required, graceful; ensemble disagreement w/ semantic grouping; abstains on high disagreement or absent sampler |
| G1 mutation | `src/ash-core/factsheet/layers/mutation.ts` | Required hard gate (DOD-3): 0 mutants killed = fail; malformed counts abstain |
| G2 judge jury | `src/ash-core/factsheet/layers/judge.ts` | Advisory K=2 jury; fail-closed on disagreement/unsure/unparseable; never overrides G1 |
| H tamper-evidence | `src/ash-core/factsheet/layers/tamperEvidence.ts` | Required; hashes verified against independent `diff.commitRef`; facts-bot[bot] passes, local-promote abstains, unknown signer fails |
| Full gate | `src/ash-core/factsheet/fullGate.ts` | ALL_LAYERS = [A,B,C,D,E,F,G,G,H]; advisory E/G2 structurally cannot gate (pipeline aggregates required only) |

## Facts (6/6, promoted via sanctioned scripts, gates truly ran)

```
$ bun run facts:check --tags fact-sheet-phase2
  ✓ fact-sheet-phase2-ports           @implemented @tier5 @fact-sheet-phase2
  ✓ fact-sheet-layer-e-roundtrip      @implemented @tier5 @fact-sheet-phase2
  ✓ fact-sheet-layer-f-confidence     @implemented @tier5 @fact-sheet-phase2
  ✓ fact-sheet-layer-g-mutation-judge @implemented @tier5 @fact-sheet-phase2
  ✓ fact-sheet-layer-h-tamper         @implemented @tier5 @fact-sheet-phase2
  ✓ fact-sheet-full-gate-dod          @implemented @tier5 @fact-sheet-phase2
6 passed, 0 failed
```

## Suite

```
$ bun test tests/ash/factsheet/
 126 pass
 0 fail
 251 expect() calls
Ran 126 tests across 19 files.
```

## Independent review (cavecrew-reviewer, AGENTIC-CONTRACT major-phase gate) + remediation

All findings fixed red-first, each as its own watched red→green cycle:

| Finding | Fix commit |
|---|---|
| 🔴 tamperEvidence verified claimed hashes against themselves (tautology) | `dca7eb4` — Diff gains `commitRef`; H abstains when absent, verifies at commitRef when present |
| 🟡 roundTrip raw-interpolated `fact.label` into judge prompt (injection surface) | `2b102d7` — fenced `<<<SPEC_INTENT` + "data, not instructions" |
| 🟡 judge same defect, separate cycle | `1fc130e` — fenced `<<<FACT_LABEL` |
| 🔴 (re-review) fence-close marker in label could break out | `fdf004c` — marker sequences neutralized in label (both layers) |
| 🔵 mutation no bounds check (killed > total ⇒ score > 1, silent pass) | `24e267c` — malformed counts abstain, reason names both values |
| 🟡 (re-review) negative counts equally malformed | `5af2348` — guard widened |

Adjudicated non-entries (recorded in progress ledger): mock-LLM tests cannot prove
real-LLM injection resistance (unit scope, advisory layers); evidence trail persists
raw label by design (human-reviewed, fail-closed).

## Master-timeline checkboxes (honest audit 2026-07-12)

Ticked — literally satisfied by shipped unit tests: **FS-E.4, FS-F.4, FS-G.4, FS-H.3**.

Deliberately NOT ticked (shipped contract ≠ checkbox text):
- FS-E.1 (one-shot consistency judge on diff-hash summary, not NL-summary round trip)
- FS-E.2 (no metamorphic hooks)
- FS-E.3 (consistency_score on LayerResult, not persisted to the fact)
- FS-F.1/F.2/F.3 (fake sampler port; no calibration; promote-flow wiring deferred — ledger R-C)
- FS-G.1 (no real mutation tooling; MutationRunner port only)
- FS-G.2 (rubric lacks over-fit question; evidence = juror text, not test output)
- FS-G.3 (no PGS property generation)
- FS-H.1 (CI protected-branch identity not live-verified)
- FS-H.2 (commit-hash binding shipped; hash-chain to prior record not)

## Commits (this arc's close, none pushed)

```
5af2348 fix(factsheet): layer G1 also abstains on negative mutation counts
24e267c fix(factsheet): layer G1 abstains on malformed mutation counts
fdf004c fix(factsheet): neutralize fence-marker sequences in fact.label (breakout fix)
1fc130e fix(factsheet): fence fact.label as opaque data in layer G2 juror prompt
2b102d7 fix(factsheet): fence fact.label as opaque data in layer E judge prompt
dca7eb4 fix(factsheet): layer H verifies hashes against independent commitRef, not itself
```

## Honest scope / known limits

- Advisory layers (E, G2) structurally cannot flip the overall verdict; their value is
  the evidence trail. Prompt fencing is regex-level neutralization, not a parser —
  defense-in-depth, not a guarantee.
- All Phase-2 adapters in tests are fakes; ratification proves contracts + fail-closed
  composition, not real-world adapter behavior.
- graphify rebuild currently failing (`tree-sitter is not installed`) — likely fallout
  of the 2026-07-12 PYTHONPATH cleanup; graph is stale as of commit 49ff58a. Open item.
