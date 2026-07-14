# SP1 Phase 2B — Grounded Validation Ledger

**Date:** 2026-07-13 · **Arc:** post-ratification hardening validation (NO production code this arc)
**Method:** `/grounded-architecture-validation` full — local recon → sequentialthinking → sde-corpus/context7 → cited verdict
**Anchor:** `docs/agent-docs/2026-07-10-sp1-phase2-ratification-evidence.md` (honest-scope section = backlog)
**Verdicts:** ✅ validated as-is · 🔧 gap confirmed, spec atom written · ⬜ blocked/abstained (recorded, not guessed)

| Atom | Question | Verdict | Crux | Source |
|---|---|---|---|---|
| B1 | Phase-2 ports satisfy dependency rule? | ✅ | imports all inward; ports domain-owned; IO constructor-injected | gentleman/ch07.md:p58,p60 · ch19.md:p116,p91 |
| B2 | FS-H.2 hash-chain spec | 🔧 | gap real: per-record tamper-evidence, nothing binds record N to N-1; spec atom written (prev_hash chain, same writer) | ddia/ch12.md:p265,p269,p283,p195 |
| B3 | FS-G.1 Stryker under bun via MutationRunner port | 🔧 | port fine, NO domain change; existing adapter's CLI shape + stdout parse both mismatch real StrykerJS; bun via command runner (doc-proven), bun-specific op needs live smoke | context7 /stryker-mutator/stryker-js (configuration.md, README, verify.js.snap) |
| B4 | FS-G.2 rubric v2 | 🔧 | real gap is juror INPUT (they judge a hash), not just the missing over-fit question; spec atom written | gentleman/ch19.md:p110,p86,p109 |
| B5 | FS-E.1 true NL round-trip | 🔧 | no Summarizer port needed (LlmClient suffices); missing input is diff CONTENT; corpus silent on the pattern itself (abstention recorded) | gentleman/ch19.md:p86,p116 · ddia/ch12.md:p195,p269 (adjacent principles) |

---

## Atom details

(appended incrementally — one section per atom as validated)

### B1 — Ports/adapters dependency-rule audit — ✅ VALIDATED

**Local evidence (mechanical, primary):** full import audit of `src/ash-core/factsheet/**` (rg, non-test):
- `layers/*` import ONLY `../types` + `../semanticConsensus` (pure, deterministic, documented clean-room — its header forbids code-patch use, R2-X).
- `adapters/{strykerMutationRunner,openAiSampler,tscTypeChecker}.ts` import ONLY `../types` — concrete IO is **constructor-injected** (`run: Run`, `fetchFn: typeof fetch`), so even adapters carry zero `node:`/vendor imports. Direction: adapter → domain, never reverse.
- No layer imports an adapter. Composition happens only in `index.ts` (barrel) and gate composers.
- Ports (`TypeChecker`, `LlmClient`, `Sampler`, `MutationRunner`, `GitProvenance`) are domain-owned interfaces in `types.ts` with tech-neutral names.

**Book yardstick (cited):**
- Domain rule — "the domain is autonomous and should not depend on anything beyond itself… other layers must adapt and serve the domain" — `gentleman/ch07.md:p58`; flow direction `gentleman/ch07.md:p60`.
- "LLMs are external infrastructure. Your domain must be pure… AI adapters live in infrastructure. **Never let the model make business decisions without domain validation**" — `gentleman/ch19.md:p116`. Phase 2's advisory-E/G2-cannot-gate design is precisely this rule enforced structurally (pipeline aggregates required layers only).
- Recommended structure (domain/ports as interfaces; infrastructure/llm adapters) — `gentleman/ch19.md:p91`; our `types.ts` ports + `adapters/` folder mirror it.

**Reasoning trace / correction found (Fable provenance):** the ratification evidence doc claimed "no real mutation tooling; MutationRunner port only" — WRONG: `adapters/strykerMutationRunner.ts` exists (fail-closed parse, injected runner), as do `openAiSampler` + `tscTypeChecker`. Lesson: honest-scope sections must be import-audited, not recalled. This correction re-shapes B3 from "can the port adapt Stryker?" to "does the existing adapter's CLI shape + stdout parse match real StrykerJS?"

**Minor observation (not a gap):** orchestrators (`pipeline.ts`, `fullGate.ts`) share the package with domain types rather than a separate application/ ring (`gentleman/ch19.md:p91` separates them). Acceptable at current scale; revisit only if the package grows adapters beyond the current three.

### B2 — FS-H.2 hash-chain — 🔧 GAP CONFIRMED, SPEC ATOM

**Local evidence:** layer H (post-dca7eb4) verifies impl/test hashes at an independent `commitRef` and checks `promotedByIdentity` — but each `.facts.evidence` record `{bundle_hash, promoted_at, promoted_by, test_file_shas}` stands alone. Nothing binds record N to record N−1: rewriting an OLD evidence entry (with recomputed self-consistent bundle_hash) is undetectable. Tamper-evidence is per-record, not ledger-wide. Exactly the FS-H.2 "chain to prior record" clause left unticked.

**Book grounding (cited):**
- Auditing = "checking the integrity of data… have a way of finding out if data has been corrupted" — `ddia/ch12.md:p265`.
- "Trust, but verify… self-validating or self-auditing systems that continually check their own integrity, rather than relying on blind trust" — `ddia/ch12.md:p269`. The facts ledger IS the system of record for agent claims; blind trust in old records is the current posture.
- Mechanism: "Cryptographic auditing and integrity checking often relies on Merkle trees… certificate transparency… to check validity" — `ddia/ch12.md:p283`; adoption trajectory `p284`.
- End-to-end argument: per-hop checks (git object hashes) don't catch corruption at the application layer — "you also need end-to-end checksums" — `ddia/ch12.md:p195`. Answers "why isn't git's Merkle DAG enough": git protects COMMITTED bytes; the evidence file mutates on an unpushed branch between commits, and a rewrite+recommit produces a valid new git object. The ledger needs its own end-to-end chain.

**Spec atom (no code this arc):**
1. Each `.facts.evidence` record gains `prev_hash` = SHA-256 of the canonical serialization of the predecessor record (genesis = `sha256("ash-evidence-genesis-v1")`).
2. Writer stays the SAME sanctioned facts scripts — ADR-0008 "no new object, no new writer" holds; this is a field, not a writer.
3. Verification: extend layer H (a chain-consistency check inside H, NOT a new layer id) — walk head→genesis on promote/check; any break ⇒ `fail` ("evidence chain broken at fact-N"), absent `prev_hash` on legacy records ⇒ `needs-human-review` (fail-closed migration posture).
4. Threat model honestly stated: protects against silent rewrite of historical evidence on the local/unpushed branch and gives git-independent detection; does NOT protect against an adversary who rewrites the entire chain from the tampered record forward (that requires an external anchor — CI bot countersignature at ratification, already the Phase-7 trust boundary).

**Fable provenance note:** initial instinct was "git already Merkle-chains everything, skip this" — the end-to-end argument (`p195`) is the counter and worth retaining: layer-below integrity does not substitute for end-to-end integrity at the artifact layer.

### B3 — FS-G.1 Stryker under bun — 🔧 ADAPTER FIX SPEC'D, PORT UNCHANGED

**Local evidence:** `adapters/strykerMutationRunner.ts` exists WITH unit tests (fake-injected `run` — never exercised against real Stryker). Its two external assumptions were checked against live docs (context7 `/stryker-mutator/stryker-js`, High reputation, 535 snippets):

1. **CLI shape — WRONG.** Adapter builds `npx stryker run --mutate ${target} -- ${testCmd}`. Real surface: `npx stryker <command> [options] [configFile]` (README) — a trailing `-- <testCmd>` positional is not CLI surface; the test command belongs in config: `testRunner: "command"` (the DEFAULT) + `commandRunner: { command: "<testCmd>" }` (configuration.md). `--mutate <glob|file:lines>` is real (incremental.md).
2. **Output parse — WRONG.** Adapter regexes stdout for `killed`/`total`. The json report metrics are `{"killed": N, …, "totalMutants": N, "totalValid": N}` (e2e verify.js.snap) — bare-`total` regex `total["\s:]+\d` cannot match `totalMutants` (letter follows "total"), so a real run parses to null ⇒ perpetual fail-closed `{0,0}` ⇒ layer G would FAIL genuinely strong test suites. Fail-closed held (no false pass) but the adapter is unusable as-is.

**Bun verdict:** `bun test` via command runner is doc-proven (command runner executes any shell command; it is the default runner). Bun-SPECIFIC operation (mutant-switch env propagation through bun) is NOT explicitly documented — honest residual: live smoke required before FS-G.1 can tick.

**Spec atom:** adapter v2 — write ephemeral `stryker.conf.json` `{testRunner:"command", commandRunner:{command:testCmd}, mutate:[target], reporters:["json"]}`, invoke `npx stryker run <conf>`, parse `reports/mutation/mutation.json` metrics (`killed`, `totalValid`) instead of stdout regex; keep fail-closed posture verbatim; `MutationRunner` port signature `(testCmd, target)` unchanged — dependency rule intact (B1).

**Fable provenance note (error+practice):** the unit tests pass because they inject the fake — a green adapter suite proved the PARSING CONTRACT, not the VENDOR CONTRACT. Practice: every adapter needs one recorded live-smoke gate before its FS checkbox ticks; fakes validate our side of the seam only. Also: evidence doc's "no real Stryker" claim (corrected in B1) came from trusting a summary over an import audit.

### B4 — FS-G.2 rubric v2 — 🔧 GAP CONFIRMED (deeper than the checkbox says), SPEC ATOM

**Local evidence:** `judge.ts` rubric asks (a) test meaningful/non-tautological + (b) impl satisfies requirement — FS-G.2 also demands (c) over-fit. But the deeper defect found by recon: jurors receive only the fenced label + `implHash`/`testHash`/file count — **they judge a hash**. Questions (a) and (c) are unanswerable from that input; any verdict on them is vibes, exactly what the checkbox forbids ("require evidence (test output) not vibes").

**Book grounding (cited):**
- LLM-as-judge is a recognized evaluation pattern — `gentleman/ch19.md:p110`.
- "Never, ever, put critical business logic in an LLM… Your domain layer must validate EVERYTHING that comes from the agent" — `gentleman/ch19.md:p86`. Confirms the shipped split: G1 (deterministic mutation gate) holds the verdict power; G2 stays advisory. Rubric v2 must NOT promote G2 to required.
- Evaluate structure over exact content with fixed inputs — `gentleman/ch19.md:p109` — supports one-token VERDICT contract per rubric item.

**Spec atom:**
1. Rubric v2 = three questions (meaningful / satisfies / over-fit), each answered in one parseable token line (`VERDICT_A:pass|fail|unsure` …), fail-closed on any unparseable/unsure/disagreement — same jury discipline as today.
2. Juror INPUT enrichment: fenced test-source excerpt + fenced captured test output. Every foreign string gets the fence treatment from this arc's 🟡 cycles (marker + neutralization) — larger injection surface acknowledged and mitigated the proven way.
3. Plumbing decision DEFERRED to build arc, two candidates named: (i) `Diff` gains optional `testExcerpt`/`testRunOutput` fields (small domain change, populated by the promote script which already runs the gate command), or (ii) a `ctx.artifacts` read-only port. Choice gated on operator preference; (i) is simpler and keeps ports count flat.
4. Evidence field: record juror verdict tokens + the input-bundle sha256, not full prose — bounds evidence-trail pollution (ties to the 🟡 non-entry from ratification review).

**Fable provenance note (finding):** checkbox said "add question (c)"; recon showed the input starvation is the real defect — a third question on hash-only input would manufacture confident nonsense. Practice: when a rubric underperforms, audit its INPUTS before its QUESTIONS.

### B5 — FS-E.1 true NL round-trip — 🔧 SPEC ATOM (corpus abstention on the pattern, recorded)

**Local evidence:** `roundTrip.ts` "implementation diff summary" = `implHash` + file count — the judge rates a label against noise. FS-E.1 demands: generate NL summary of the IMPL, compare to spec. Missing capability is the INPUT (diff content), not a port: `LlmClient.complete` covers both the summarize and compare calls. Launch hypothesis "likely a Summarizer port" — REFUTED by port audit (fewer ports, B1 rule intact). `ChangedFile` carries `{path, lang}` only; no patch text anywhere in `Diff`.

**Corpus:** one shaped query (`specification implementation divergence natural language summary compare`) — no relevant passages; the round-trip/IdentityChain pattern is not in this corpus's vocabulary. **Abstention recorded; verdict grounded on adjacent cited principles:** domain validates model output (`gentleman/ch19.md:p86,p116`), end-to-end verification over layer-below trust (`ddia/ch12.md:p195`), self-auditing systems (`ddia/ch12.md:p269`).

**Spec atom:**
1. `Diff` gains optional `patchText?: string` (unified diff, bounded — cap at N KB, truncation marker), populated by the promote script from `git diff <commitRef>^..<commitRef>` at gate time.
2. roundTrip v2 two-step: call 1 summarizes fenced `patchText` into NL ("what does this change do"); call 2 compares fenced summary against fenced spec label → `MATCH:<score>`; threshold + advisory semantics unchanged.
3. `patchText` absent ⇒ abstain `needs-human-review` ("no impl content — cannot round-trip") — the same fail-closed-abstention shape layer H uses for missing `commitRef` (proven this arc, dca7eb4).
4. ALL foreign strings (patch, summary, label) get the fence+neutralize treatment (fdf004c pattern).

**Build-order rationale:** B5 shares the `Diff`-enrichment plumbing with B4 (testExcerpt/testRunOutput vs patchText) — implement the `Diff` field additions as ONE cycle so the shape is decided once.

---

## ARC STATE + BUILD ORDER (authoritative resume point, written at 92% session limit 2026-07-13)

**All 5 atoms carry cited verdicts.** B1 ✅ · B2 🔧 · B3 🔧 · B4 🔧 · B5 🔧 (corpus abstention on B5's pattern recorded honestly).

**OPERATOR AUTHORIZED THE BUILD** mid-session (verbatim intent: "Continue CODING! as long as you have /grounded-architecture-validation and sde info as the linkable basis, same style as factsheet crypto provenance"). Build = red-first TDD, facts-staged first, each cycle cites its ledger atom.

**Build order (rationale in each atom):**
1. **B3 adapter v2** — self-contained (adapters/strykerMutationRunner.ts + its test, port untouched). Stage fact first (`facts:stage`). Red: conf-file invocation + json-report parse. Then LIVE smoke vs real `npx stryker` (bun command-runner) before FS-G.1 ticks.
2. **B2 hash-chain** — `prev_hash` field via sanctioned facts scripts + chain check inside layer H. Spec atom §B2 items 1-4 are the contract. Stage fact first.
3. **B4+B5 shared Diff enrichment** — ONE cycle decides `patchText`/`testExcerpt`/`testRunOutput` shape (option (i) preferred: Diff fields, no new port), then roundTrip v2 and rubric v2 as separate red-green cycles.
4. FS checkboxes tick ONLY on true gate pass (+ live smoke for adapters).

**Not done yet:** none of the build cycles started. NO production code written this arc (boundary honored; authorization arrived at session end).

### B3 BUILD STATUS (2026-07-13 evening, budget-gated stop)

Implemented red-first (SPECCED tier, 1 implementer + 1 reviewer-fixer on unbiased diff): adapter v2 + 6 v2 tests (9 refuted-contract tests replaced), factsheet suite 123/123. Fact `fact-sheet-stryker-adapter-v2` STAGED, **not promoted** — reviewer findings pending fold-in. Reviewer (diff-only): 4🟡 1❓ →
1. `writeFile` throw escapes fail-closed contract — **FIX NEXT (red-first), before promote**.
2. Fixed CONF_PATH/REPORT_PATH race under concurrent runs — latent (no concurrent caller); backlog.
3. Negative/`killed>totalValid` pass-through — non-entry: layer G1 clamps malformed counts to needs-human-review (24e267c/5af2348).
4. ❓ report root shape: reviewer independently reproduced this ledger's smoke question — mutation.json may be schema-document (files/mutants) with aggregates computed client-side, NOT root `{killed,totalValid}`. **Live smoke decides; adapter may need schema-walk parse as red-first follow-up. FS-G.1 stays unticked until smoke.**

**B3 CLOSED (same evening).** Fixer folded all findings red-first (9/9 adapter tests, suite 126/126): #1 writeFile/run try/catch → fail-closed; #4 CONFIRMED by live smoke — real json reporter writes the mutation-testing-report-schema document (root `files{}.mutants[]`, NO root killed/totalValid) → schema-walk fallback added (killed=Killed+Timeout; total=+Survived+NoCoverage; CompileError/RuntimeError/Ignored excluded); smoke also found `.venv` symlinks abort Stryker's sandbox copy → optional `ignorePatterns` factory option. LIVE SMOKE: real `npx stryker run` via command-runner+bun succeeded (bun residual answered — mutant activation propagates); real 256KB report fed through the actual adapter → `{mutantsTotal:61, mutantsKilled:45}`. Fact `fact-sheet-stryker-adapter-v2` PROMOTED via true gate pass. FS-G.1 annotated NOT ticked (gate wiring + mutation_score recording + go/rust tooling outstanding). #2 conf-path race stays backlog. NEXT: B2 hash-chain @ MACRO tier — fresh budget only.

### B2 BUILD STATUS — CODE LANDED, **FACT NOT PROMOTED** (2026-07-14, budget-gated)

MACRO tier ran: 1 implementer → 2 independent auditors (unbiased diff file only, zero narrative) → 1 fixer (diff + both findings lists + scope rulings). Auditors returned 1🔴+3🟡+1❓ and 3 critical+3 important+1 minor; overlap on the ordering/locking defects, non-overlap elsewhere — the two-auditor tier paid for itself. Fixer folded everything in-scope red-first. Suite **333/333** (factsheet + scripts). Commit below.

**Three honest gaps keep the fact STAGED (do NOT promote until closed):**
1. **Re-audit not run.** Iron Law requires re-audit after a 🔴 fix; operator halted on budget. **FIRST ACTION on resume: re-audit `/home/justin/.claude/jobs/e02514ae/tmp/b2-review-package-v2.diff` (regenerate vs BASE `f3a42f8` if stale), then promote if clean.**
2. **Not wired:** no production caller populates `ctx.evidenceChain` — the walk is dead code at runtime (same pre-existing posture as `ctx.git`). Wiring = its own SPECCED cycle.
3. **No backfill:** 54 legacy `.facts.evidence` records lack `prev_hash`; every one lands on the specced `needs-human-review` branch until a migration ships (deliberately not written — it would be a `.facts.evidence` writer).
Also deferred: concurrent-promote locking (no I/O seam to test cheaply).

**Non-obvious defects the audit caught (carry as knowledge):** JS object key order is NOT ledger order — integer-like fact ids enumerate first, and re-assigning an existing id (crash-recovery re-promote) does not move it to the tail; both silently mis-chain. Fix: order derived from the raw YAML node's `.items`, ledger carried as a `Map` end-to-end (`toJS({mapAsMap:true})` recursively Map-ifies each RECORD too and breaks property access — read values via `.toJSON()`).

### B4+B5 — NOT STARTED (next cycle, MACRO tier)
Shared `Diff` enrichment: ONE cycle decides `patchText`/`testExcerpt`/`testRunOutput` shape (option (i): Diff fields, no new port), then roundTrip v2 and rubric v2 as separate SPECCED-tier cycles. Specs in §B4/§B5 above are complete and cited.

**Fable practices distilled this arc (carry forward):** adapter fakes prove parsing contract not vendor contract — live-smoke gate mandatory · audit rubric INPUTS before QUESTIONS · end-to-end integrity beats layer-below trust (git ≠ evidence chain) · honest-scope claims must be import-audited, not recalled · corpus abstentions are recorded verdicts, not failures.
