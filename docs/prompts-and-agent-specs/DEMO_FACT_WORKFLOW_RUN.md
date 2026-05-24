TITLE DEMO FACT WORKFLOW RUN ASH / CanonClaw

## Context

- Date: 2026-05-24
- Branch: `feature/ash-bridge-v1`, local-only (not pushed)
- Option: A (spec → implemented)
- Target fact:
  - Section: `## ash stage 2.4 — sha-256 payload binding`
  - Label: `raw-string quote validators detect unbalanced quotes, malformed bracket tokens, and the trailing-backslash single-quote parser differential (ported from Claude Code shellQuote.ts)`
  - Tags (before): `[spec, safety, injection]`
  - Command: `bun test tests/ash/safety/quote_validators.test.ts`
  - ID: *(none — derived from label hash by `facts` CLI)*
  - Line number in `.facts`: 449–451

## Plan

Mini-plan, as executed:

1. Confirm `tests/ash/safety/quote_validators.test.ts` exists in the repo.
2. Run `bun test tests/ash/safety/quote_validators.test.ts` from the repo root and capture the result.
3. If the result is green, edit `.facts` to change the single tag list `[spec, safety, injection]` → `[implemented, safety, injection]` for this fact only.
4. Update `FACTS_STATE_BASELINE.md` to reflect the one-count shift (Shape A `@implemented` count and Shape A `@spec` count, plus the `## ash stage 2.4` table row).
5. Capture this run in `DEMO_FACT_WORKFLOW_RUN.md`.
6. Abstract the workflow into `FACT_WORKFLOW_PATTERN.md`.
7. Show diffs; do NOT commit.

## Execution Log

### Step 1 — Fact discovery

The fact is well-known from the baselines:

- `FACTS_STATE_BASELINE.md` table row: `## ash stage 2.4 — sha-256 payload binding | 5 | 4 implemented, 1 spec (quote validators, line 451) | ASH safety`.
- `AGENT_START_BUNDLE_BASELINE.md` priority table: `## ash stage 2.4 quote validators (line 451) | 1 spec | tests/ash/safety/quote_validators.test.ts exists (passes 11/11 per inventory) but the fact still tagged @spec | QUICK WIN — likely just needs a lifecycle promotion`.
- `outputs/project-state-inventory.md` line for `Safety (Quotes) | safety/quote_validators.test.ts | 11 | ✅ PASS`.

Located the fact directly by reading `.facts` lines 449–451 (already in conversation context from the prior MASTER ORGANIZATION PASS read). No `facts` CLI invocation was needed for discovery on this small surface; for larger searches the wrapper command would be `.\tools\facts-env.bat ll --tags "spec and safety and injection"`.

Confirmed via Glob: `tests/ash/safety/quote_validators.test.ts` exists at the expected path.

### Step 2 — Test run(s)

Command run from `C:/PROJECTS/Loom-Dev/CanonClaw`:

```
bun test tests/ash/safety/quote_validators.test.ts
```

Outcome:

```
bun test v1.3.5 (1e86cebd)
 11 pass
 0 fail
 13 expect() calls
Ran 11 tests across 1 file. [476.00ms]
```

Green. 476ms wall-clock. No flakiness, no warnings. The test file is the exact one named in the fact's `command:` field, so promoting `@spec` → `@implemented` is justified by direct evidence.

Per locked rule, NO blanket `facts check` was run.

### Step 3 — Fact edit

Single-line edit to `.facts`. Old block (line 449–451):

```yaml
- label: raw-string quote validators detect unbalanced quotes, malformed bracket tokens, and the trailing-backslash single-quote parser differential (ported from Claude Code shellQuote.ts)
  command: bun test tests/ash/safety/quote_validators.test.ts
  tags: [spec, safety, injection]
```

New (line 451 only changed):

```yaml
- label: raw-string quote validators detect unbalanced quotes, malformed bracket tokens, and the trailing-backslash single-quote parser differential (ported from Claude Code shellQuote.ts)
  command: bun test tests/ash/safety/quote_validators.test.ts
  tags: [implemented, safety, injection]
```

Performed via direct file Edit (anchored on the unique `command:` line + the tags line) rather than `facts at … implemented` + `facts rt … spec`, because the fact has no explicit `id:` field. Either form is equivalent per `HOW-TO-USE-FACTS.md`; direct edit is simpler when there's no ID and the anchor is unique. Label and ordering preserved exactly.

### Step 4 — Baseline adjustments

`FACTS_STATE_BASELINE.md` had two specific items that referenced the now-stale count or the line-451 detail and would have become wrong:

1. **Summary table**, Shape A counts:
   - `@implemented` (command-backed Shape A): `~102` → `~103`, with parenthetical note about the 2026-05-24 promotion and the new `[implemented, safety, injection]` composition appearing in the variants list.
   - `@spec` (command-backed Shape A): `~95` → `~94`, with `[spec, safety, injection]` removed from the variants list because no command-backed fact carries that tag combination anymore.
2. **Per-section table**, row for `## ash stage 2.4 — sha-256 payload binding`:
   - `5 | 4 implemented, 1 spec (quote validators, line 451) | ASH safety` → `5 | All implemented (quote validators line 451 promoted 2026-05-24) | ASH safety`.

No other counts shifted enough to matter (the `~138` total implemented tolerance band of ±5 still holds at `~139`). `AGENT_START_BUNDLE_BASELINE.md` and `PROJECT_ORGANIZATION_CHECKPOINT.md` also reference this fact (the "QUICK WIN" priority row and the "Promote stragglers" next-step), but per the workflow constraint the baselines were NOT edited; they remain the reference and a future maintenance pass should update those two stale lines.

## Observations

What went smoothly:
- The fact was easy to locate because both `FACTS_STATE_BASELINE.md` and `AGENT_START_BUNDLE_BASELINE.md` already pointed at line 451 by name and called it a quick win. The baselines paid off on their first real exercise.
- The test took 476ms and produced clean output with no warnings or flake markers. Promotion evidence was unambiguous.
- The fact has no `id:` field, but the unique `command:` line above the `tags:` line was a perfectly stable Edit anchor.
- The change is fully reversible — one `tags:` line in `.facts`, two small edits in `FACTS_STATE_BASELINE.md`, and two new files. No code touched.

What was awkward or brittle:
- The "two equivalent paths to HOW-TO-USE-FACTS.md" situation (CLAUDE.md says `docs/prompts-and-agent-specs/...`; the actual file is at `docs/agent-docs/...`) means an agent following CLAUDE.md literally hits a 404 on first try. The user confirmed both paths read the same file, but this should be reconciled in a future maintenance pass.
- The baselines have multiple cross-references to "line 451" and the QUICK WIN status; this run could only legally update `FACTS_STATE_BASELINE.md`. The other baselines now have stale lines (`AGENT_START_BUNDLE_BASELINE.md` priority table, `PROJECT_ORGANIZATION_CHECKPOINT.md` next-step #3). This is by design for a small-scope demo, but it shows the cost of having lifecycle counts duplicated across multiple human-readable docs. A parser-driven regeneration would solve it.
- No `id:` on the target fact meant `facts at <id> implemented` was not directly applicable. For larger maintenance sessions it would be worth deciding whether to start adding `id:` fields uniformly or to rely on the label hash.

Surprises:
- None — the run matched the plan exactly. The 11/11 test count in the 2026-05-21 inventory was still accurate, which is itself notable given how many things have drifted in that file.

## Follow-ups

Suggested next runs (do NOT implement here):

1. **Repeat the pattern** on another well-anchored quick-win fact, if one exists in another `## ash stage 2.x` section. A scoped `tools/facts-env.bat ll --tags "spec and safety"` would surface candidates.
2. **Triage one `[gate, …]` adversarial-audit finding** from `## e2e_harness_gates` (lines 672–696) — promote it to `[spec, gate, …]` and add an aspirational `command:` pointing at the (yet-unwritten) test path. This is the Option-B variant of the same workflow.
3. **Update the stale priority/next-step lines** in `AGENT_START_BUNDLE_BASELINE.md` and `PROJECT_ORGANIZATION_CHECKPOINT.md` in a separate maintenance commit.
4. **Reconcile the `HOW-TO-USE-FACTS.md` path** between CLAUDE.md and the actual file location (either symlink, copy, or update CLAUDE.md).
5. **Wire scoped `facts check` into CI** as roadmap item #7 in `PROJECT_ORGANIZATION_CHECKPOINT.md` suggests — start with `--tags "implemented and safety"` as a safe first job.
