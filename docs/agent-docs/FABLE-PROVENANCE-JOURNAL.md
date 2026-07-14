# Fable Provenance Journal

Persistent per-task record of **what was done, how, errors + corrections, findings, and
distilled practices**. One entry per closed task/cycle, written in the same turn as the
task's commit (untracked = lost on `git clean`). Newest entries at the bottom of each arc.

Why this exists: compaction destroys reasoning traces; git records outcomes, not the dead
ends or corrections. This journal is what lets a future Fable session skip re-deriving the
same mistakes. Companion memory: `fable_provenance_docs.md` (WSL project memory store).

Entry shape:

```
### <date> — <task>
- **Approach:** how it was actually done (tools, sequence, tier)
- **Errors → corrections:** what went wrong and the fix (omit if truly none)
- **Findings:** non-obvious things learned
- **Practice:** the distilled rule a future session should apply
```

---

## Arc: SP1 Phase 2B build (2026-07-13 → ), under Altitude Iron Law

Contract: build cycles B3 → B2 → B4+B5 from
`docs/agent-docs/2026-07-13-SP1-PHASE2B-VALIDATION-LEDGER.md` (foot section = build
order + operator authorization). Review rigor fixed by altitude: MACRO = 1 implementer +
2 independent auditors + 1 fixer; SPECCED = 1 implementer + 1 reviewer-fixer; auditors
receive the unbiased review-package diff only.

### 2026-07-13 — STEP 0: lock the Altitude Iron Law
- **Approach:** replaced 30-min durable cron 69ba4029 with 15-min checkpoint 309c7636
  (7 gates incl. LAW COMPLIANCE — auditor-input purity is auditable); wrote memories
  `altitude_review_iron_law.md` + `fable_provenance_docs.md` (+ MEMORY.md pointers);
  appended "Altitude-based review tiers" section to
  `.claude/skills/grounded-architecture-validation/SKILL.md`; created this journal.
- **Errors → corrections:** none; operator interrupted once to reinforce the provenance
  rule (third occurrence) — escalated it from ledger-notes habit to standing rule with
  its own memory + this committed journal.
- **Findings:** provenance rule given 3× across sessions means ledger-foot notes alone
  were insufficient persistence — a committed, append-only journal survives both
  compaction and `git clean`, memory alone does not survive repo-side archaeology.
- **Practice:** journal entry lands in the SAME turn as the cycle's commit; per-atom
  notes go in the arc's validation ledger, per-task notes go here — both, not either.

### 2026-07-13 — B3 stryker adapter v2 (partial: implement + review done; fix/smoke/promote pending)
- **Approach:** SPECCED tier. Whole cycle pre-designed in ONE task-brief file (complete
  test + impl code, TDD Guard choreography); ONE general-purpose implementer (sonnet)
  ran all 6 red-green micro-cycles internally with guard reports; reviewer got the
  unbiased diff file only. Budget: brief-driven single dispatch replaced ~12 builder
  ping-pong dispatches.
- **Errors → corrections:** first facts:stage rejected — staged facts REQUIRE a `spec`
  tag in --tags. Old test suite asserted the refuted vendor contract; replaced wholesale
  red-first rather than patched.
- **Findings:** diff-only reviewer independently re-derived the mutation.json root-shape
  doubt (❓) with zero spec prose — unbiased-diff isolation produced a genuinely
  independent signal, validating the iron law's premise. Reviewer also caught a real
  fail-closed hole (writeFile throw) the spec'd test list missed.
- **Practice:** when budget is tight, move the TDD ping-pong INTO one implementer with
  Bash + a complete brief; keep reviewer isolation absolute; adjudicate reviewer
  findings against downstream guards before dispatching fixes (finding #3 was already
  covered by layer G1's clamp — cite the commit, don't re-fix).

### 2026-07-13 — B3 CLOSED: smoke-first fixer fold-in, promote, honest FS annotation
- **Approach:** ran live smoke BEFORE the fixer dispatch so one dispatch folded review
  finding #1 AND both smoke findings (schema-walk parse, ignorePatterns) in three
  red-green cycles; then fed the real 256KB report through the actual adapter
  (`bun -e`) → {61 total, 45 killed} as the final smoke gate; promoted only after.
- **Errors → corrections:** smoke attempt 1 died on `.venv/lib64` symlink during
  Stryker's sandbox copy — vendor copies the WHOLE repo; retry with `ignorePatterns`
  succeeded (4s run). Ledger's B3 spec said "parse root killed/totalValid" — vendor
  truth is the schema document; smoke caught the spec error before promote.
- **Findings:** context7 snippets (verify.js.snap metrics) showed COMPUTED metrics, not
  report shape — doc snippets can describe derived views; only a live run proves file
  format. `bun test` under Stryker's command runner just works (mutant activation
  propagates through bun).
- **Practice:** order = smoke BEFORE fixer (one dispatch folds everything); tick a
  master-timeline checkbox only when its FULL sentence is satisfied — annotate partial
  progress instead (adapter real ≠ gate wired).

### 2026-07-14 — B2 evidence hash-chain (MACRO tier; code landed, fact deliberately unpromoted)
- **Approach:** first full MACRO run of the Iron Law. Implementer (brief file only) →
  review-package regenerated and **scoped** (`git diff BASE -- scripts src tests`; the
  unscoped package swept 1872 lines of unrelated session dirt) → TWO auditors in
  parallel, diff path only, zero spec/narrative → ONE fixer receiving diff + both
  findings lists + explicit orchestrator scope rulings (fix these / do-not-fix these /
  out-of-scope / optional-if-cheap).
- **Errors → corrections:** implementer self-reported a TDD process deviation (one
  minimal-impl edit covered two behaviors, so two tests never got an independent red) —
  disclosed, not hidden. Fixer hit and fixed a real trap: `yaml.toJS({mapAsMap:true})`
  Map-ifies each RECORD too, breaking `.bundle_hash` access; correct move is order from
  the raw node's `.items` + values via `.toJSON()`.
- **Findings:** the two auditors overlapped on ordering/locking but diverged everywhere
  else (one found the crash-recovery re-promote chain snap; the other found the CI
  writer never computing prev_hash and the 54-record legacy backfill wall). Both were
  reachable ONLY from the diff — the isolation rule produced genuinely independent
  signal twice in one session. Scope rulings in the fixer's input mattered as much as
  the findings: without them the fixer would have "fixed" the specced legacy ⇒
  needs-human-review posture into a fail-open.
- **Practice:** always scope the review package to the task's paths — an unscoped diff
  buries the auditors in session dirt and costs tokens on both ends. Give the fixer
  rulings, not just findings: adjudicate specced-behavior findings BEFORE dispatch, or
  the fixer will helpfully undo your design. When budget forces a stop mid-tier, the
  fact stays STAGED and the missing tier step is written into the ledger as the
  first action on resume — never promote on an incomplete tier.
