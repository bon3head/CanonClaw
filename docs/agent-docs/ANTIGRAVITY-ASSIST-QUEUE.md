# Antigravity assist queue (weaker-model work, Fable audits then adopts)

**Standing rules for the assist agent (non-negotiable):**
- Write ONLY to `docs/antigravity-inbox/`. Never touch `src/**`, `tests/**`, `.claude/hooks/**`, `.facts`, `.facts.staging`, `.facts.evidence`, or anything TDD-Guard-gated.
- Never write a ledger verdict, never promote a fact, never commit to a shared branch, never push.
- Output is a **proposal**, not truth. Fable audits before adoption; nothing here is grounded until Fable verifies it (context7 / sde-corpus / live smoke).
- File:line pointers required for every claim about the codebase. "I recall" is a rejection.

## Selected: TOP 3 (pruned; research task #7 SKIPPED per operator)

Pruning rationale: the queued Fable cycles are B2-close and B4+B5 (both MACRO). Recon dossiers and fixtures feed those cycles directly and are verify-cheap. The review-package script removes a step Fable hand-rolled three times this session. Doc-consolidation and ledger proofreading are real but lower-leverage right now; research is banned this round (doc-derived claims were proven wrong twice — Stryker CLI shape and report root keys).

### A1 — B4+B5 recon dossier (`Diff` / `ChangedFile` construction sites)
Feeds the next MACRO cycle's implementer brief directly; saves a whole recon subagent phase.

**Prompt stub:**
> Repo: `~/projects/CanonClaw` (read-only for you). Produce `docs/antigravity-inbox/B4B5-DIFF-RECON.md`.
> Map every place the `Diff` and `ChangedFile` types (defined in `src/ash-core/factsheet/types.ts`) are DEFINED, CONSTRUCTED, or CONSUMED — production code and tests, separately. For each: `file:line`, the surrounding function/exported symbol, and what fields it populates or reads. Include: the promote-script path that builds the gate context (`scripts/facts-promote.ts` and anything in `scripts/lib/` it calls), every layer under `src/ash-core/factsheet/layers/` that reads `ctx.diff`, and every test fixture that fabricates a `Diff`.
> Then list, as a plain table, every field currently on `Diff` and `ChangedFile` and which call sites would need updating if optional fields `patchText`, `testExcerpt`, `testRunOutput` were added.
> Rules: file:line for every claim; do not propose designs; do not edit any file outside `docs/antigravity-inbox/`; do not touch `.facts*`.

### A2 — Test fixtures (pure data, weak-agent-safe, Fable verifies by running)
**Prompt stub:**
> Repo: `~/projects/CanonClaw`. Write fixture DATA ONLY into `docs/antigravity-inbox/fixtures/` (no test files, no code, no imports into the suite).
> 1. `mutation-report-sample.json` — a realistic StrykerJS mutation-testing-report-schema document: root `{"schemaVersion":..., "files": {"<path>": {"language":"typescript", "mutants":[...]}}}`, with mutants covering statuses `Killed`, `Survived`, `Timeout`, `NoCoverage`, `CompileError`, `RuntimeError`, `Ignored` (at least 2 of each of the first four). Match the real shape at `reports/mutation/mutation.json` if it exists; otherwise mirror the mutation-testing-elements schema.
> 2. `patch-samples.md` — 3 unified-diff samples (`git diff` format): one small pure-logic change, one that adds a test file, one containing adversarial text (fence markers, `SPEC_INTENT`/`FACT_LABEL`-looking strings, prompt-injection phrasing) for injection-hardening tests.
> 3. `evidence-chain-fixtures.md` — YAML samples of an evidence ledger: (a) intact 3-record chain with `prev_hash` linking each to its predecessor, (b) the same chain with record 2 mutated so its hash no longer matches record 3's `prev_hash`, (c) a mixed ledger: 2 legacy records with NO `prev_hash` followed by 2 chained records. Use the record shape found in `.facts.evidence` (READ it; do not modify it).
> Rules: data only; no code; nothing outside `docs/antigravity-inbox/`; never write to `.facts*`.

### A3 — `scripts/review-package` generator (mechanical, testable)
Removes a manual step from every future Iron-Law cycle.

**Prompt stub:**
> Repo: `~/projects/CanonClaw`. Write a PROPOSED script to `docs/antigravity-inbox/review-package-proposal/review-package.ts` (proposal location — do NOT place it in `scripts/`).
> Behavior: `bun run review-package <BASE> [<HEAD>] [-- <path>...]` writes a single uniquely-named file to a temp dir and prints its path. File contents, in order: (1) `== commits ==` + `git log --oneline BASE..HEAD`, (2) `== stat ==` + `git diff --stat BASE HEAD -- <paths>`, (3) `== diff -U10 ==` + `git diff -U10 BASE HEAD -- <paths>`. Paths default to the repo root but MUST be scopeable — an unscoped package on this repo sweeps unrelated working-tree dirt.
> Also handle the working-tree case (HEAD omitted ⇒ diff BASE against the working tree, as `git diff BASE -- <paths>` does).
> Include a short `README.md` beside it explaining usage and why scoping matters. Do NOT write tests into `tests/` and do NOT modify `package.json` — propose the script entry in the README instead.
> Rules: nothing outside `docs/antigravity-inbox/`; no `.facts*`; no commits.

## Deferred (not this round)
- Doc-consolidation supersession table (report-only inventory of stale root primers).
- Ledger/journal proofreading (verify sourceuris against corpus files, verify commit hashes exist in `git log`).
- Backlog specs from B3 review: conf-path concurrency (temp-dir-per-invocation) and FS-G.1 gate wiring / `mutation_score` in evidence.
- **BANNED this round:** research tasks (Stryker programmatic API, bun-runner status, flock patterns). Weak-agent research is hypothesis only and this arc already refuted two doc-derived claims by live smoke.
