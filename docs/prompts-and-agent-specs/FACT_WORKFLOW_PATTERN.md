TITLE FACT WORKFLOW PATTERN ASH / CanonClaw

## Purpose

This document captures a reusable, SMALL-SCOPE workflow pattern for agents to:

- Promote a single fact from `@spec` → `@implemented`, OR
- Promote a single `[gate, …]` gap to `[spec, gate, …]`,

without blowing up scope or diverging from the MASTER ORGANIZATION BASELINES.

A run that follows this pattern should produce a tight, easily reviewable diff: at most one `.facts` line changed, at most a few `FACTS_STATE_BASELINE.md` counts adjusted, and a `DEMO_FACT_WORKFLOW_RUN`-style log appended for the audit trail. Nothing else.

## Preconditions

Before starting a run, you have:

- Read `docs/prompts-and-agent-specs/AGENT_START_BUNDLE_BASELINE.md`.
- Read `docs/agent-docs/HOW-TO-USE-FACTS.md` (also reachable at `docs/prompts-and-agent-specs/HOW-TO-USE-FACTS.md` per project setup).
- Read `docs/prompts-and-agent-specs/FACTS_STATE_BASELINE.md` end-to-end (it tells you which facts are candidates).
- Skimmed `docs/prompts-and-agent-specs/PROJECT_ORGANIZATION_CHECKPOINT.md` Next-Steps section.
- A clear idea which subsystem/section you are working in.
- Internalized that `.facts` is authoritative and that blanket `facts check` is forbidden.

You also have explicit user authorization to do a "facts-maintainer" edit. Default agent posture is read-only on `.facts`; this pattern requires the user to invoke it.

## Pattern Steps

### 1. Select a target fact

Pick ONE fact, and only one:

- **Option A (promote @spec → @implemented)**: a `@spec` fact whose `command:` already runs and is known green. The strongest candidates are facts called out in `FACTS_STATE_BASELINE.md` as quick-wins or in `AGENT_START_BUNDLE_BASELINE.md` priority tables as `QUICK WIN`.
- **Option B (triage a gate gap)**: one of the `[gate, …]`-only facts (no lifecycle tag) in a gap section like `## e2e_harness_gates`. The promotion is to add `spec` to its tags, optionally adding an aspirational `command:` pointing at the test file you intend to write later.

Record up front, in your scratchpad or response:
- Section path.
- Exact label (verbatim).
- Tags before.
- Command (if present).
- ID (if present; many CanonClaw facts have none, in which case the label hash is the implicit ID).
- Line number in `.facts`.

### 2. Plan the run

Write a 3–6 step mini-plan in your response. The shape is always:
1. Locate fact (file path + line, plus how you confirmed it).
2. Verify the backing test (Option A) or document the planned test (Option B).
3. Single-line `.facts` edit.
4. Minimal baseline adjustment.
5. Log the run.
6. Show diffs; do NOT commit unless the user asks.

### 3. Verify tests

For Option A:
- Run ONLY the test file named in the fact's `command:` field. Do not run the whole suite.
  - Bun: `bun test <relative path>`
  - Python: `cd stack/ai-hub-manager && uv run pytest <relative path> -q`
- Capture the output verbatim (pass count, time, any warnings).
- If the test fails or is flaky:
  - STOP.
  - Do NOT change `.facts`.
  - Document the failure in a `DEMO_FACT_WORKFLOW_RUN`-style log marked FAILED.
  - Open a separate session for debugging the test.

For Option B:
- No test to run yet. Confirm that the would-be test file path you plan to add to `command:` is sensible (matches the existing `tests/ash/<subsystem>/...` convention) and that no other fact already covers the same surface.

### 4. Edit the fact

Make the SMALLEST possible change to `.facts`:

- **Option A (@spec → @implemented)**: change the tag list. Remove `spec`, add `implemented`. Leave all other tags untouched. Leave `label`, `command`, and `id` (if any) untouched.
- **Option B ([gate, …] → [spec, gate, …])**: add `spec` to the tag list. Keep `gate` and any existing project tags. Optionally add a `command:` field if absent and you have a clear path. Do NOT change the label or ID.

Mechanics:
- If the fact has an `id:`, use `tools/facts-env.bat at <id> implemented` and `tools/facts-env.bat rt <id> spec` (or the equivalent for Option B).
- If the fact has no `id:`, use a direct file Edit anchored on the unique `command:` line or unique `label:` line just above the `tags:` line.

Forbidden:
- Editing more than one fact per run.
- Changing labels.
- Changing IDs.
- Adding new facts.
- Removing any fact.
- Mutating `.facts` to make a test pass instead of fixing the code.

### 5. Align baselines (if needed)

Open `docs/prompts-and-agent-specs/FACTS_STATE_BASELINE.md`. If any of the following are explicitly referenced and would now be wrong, update them:

- The Summary table count for `@implemented` (command-backed Shape A) and `@spec` (command-backed Shape A). Increment / decrement by 1. Add or remove tag-composition variants in the parenthetical notes.
- The per-section table row for the section your fact lives in. Adjust the distribution column ("All implemented", "N implemented, M spec", etc.).
- Any prose elsewhere that names this specific fact, line number, or quick-win status.

Do NOT edit `AGENT_START_BUNDLE_BASELINE.md`, `SESSION_RESUME_PRIMER_BASELINE.md`, `PROJECT_ORGANIZATION_CHECKPOINT.md`, or `FACTS_SCHEMA_BASELINE.md` in this pattern, even if they reference the fact. They are the reference; updates to them are a separate "MASTER ORGANIZATION PASS" workflow. Note in your run log which baseline lines are now stale so a future maintenance session can pick them up.

Keep all edits minimal and surgical. Do not do a full new analysis.

### 6. Log the run

Create a `DEMO_FACT_WORKFLOW_RUN`-style file (or append to it, if a multi-run log is desired). The standard structure is:

- **Context**: date, branch + push-status, option (A or B), target fact metadata.
- **Plan**: the mini-plan as actually executed.
- **Execution Log**: one section per plan step (discovery, test, edit, baseline adjustment) with commands and outputs verbatim.
- **Observations**: what went smoothly, what was awkward, any surprises.
- **Follow-ups**: 1–5 suggested next runs you did NOT do.

Reference the fact's section path, line number, and (if any) ID. Quote the test output verbatim. Show before/after tag lists.

### 7. Show diffs; do not commit unless asked

End the run by showing diffs for `.facts`, `FACTS_STATE_BASELINE.md`, and the new log files. Do not run `git commit` unless the user has explicitly asked for one. Per [[ash-push-policy]] / `ash_push_policy.md` memory, `git push` ALWAYS requires explicit user instruction.

## Constraints and Anti-Patterns

Do NOT:
- Edit more than one fact per run.
- Add new facts in this pattern (that is a separate "facts-discover/refine" workflow).
- Run `facts check` without scoping by `--tags`, `--section`, or `<id>`.
- Run the full test suite when a single test file is sufficient.
- Change labels or IDs without human approval.
- Edit `AGENT_START_BUNDLE_BASELINE.md`, `SESSION_RESUME_PRIMER_BASELINE.md`, `PROJECT_ORGANIZATION_CHECKPOINT.md`, or `FACTS_SCHEMA_BASELINE.md` in this pattern.
- Commit code changes alongside the fact promotion (this pattern is documentation-and-tags only).
- Push the branch (project rule).

ALWAYS:
- Treat `.facts` as the source of truth.
- Run the scoped test and quote its output verbatim before promoting.
- Keep each run self-contained and commit-scoped to one logical promotion.
- Update `FACTS_STATE_BASELINE.md` only where it would be materially stale from this single change.
- Note stale lines in other baselines for a future maintenance pass instead of silently fixing them here.
- Use the `tools/facts-env.bat` wrapper for any `facts` CLI invocation, not `facts.exe` directly.

## Example

The first concrete run of this pattern was captured in `DEMO_FACT_WORKFLOW_RUN.md` on 2026-05-24. Summary:

- **Option**: A (spec → implemented).
- **Target fact**: `## ash stage 2.4 — sha-256 payload binding`, `.facts` line 449–451; label "raw-string quote validators detect unbalanced quotes, malformed bracket tokens, and the trailing-backslash single-quote parser differential (ported from Claude Code shellQuote.ts)"; tags `[spec, safety, injection]`; command `bun test tests/ash/safety/quote_validators.test.ts`; no `id:` field.
- **Test command**: `bun test tests/ash/safety/quote_validators.test.ts` — `11 pass / 0 fail` in 476ms.
- **Edit**: `.facts` line 451 only: `[spec, safety, injection]` → `[implemented, safety, injection]`. Anchored on the unique `command:` line above. Label and ordering preserved.
- **Baseline adjustment**: `FACTS_STATE_BASELINE.md` summary counts (`~102` → `~103` implemented, `~95` → `~94` spec) and the `## ash stage 2.4` per-section table row updated.
- **Stale lines flagged for future pass**: `AGENT_START_BUNDLE_BASELINE.md` "QUICK WIN" priority row for line 451, and `PROJECT_ORGANIZATION_CHECKPOINT.md` next-step #3 "Promote stragglers" mention.
- **Tests not run**: anything outside `tests/ash/safety/quote_validators.test.ts`. No blanket `facts check`. No full bun suite re-run.
- **Outcome**: clean, reviewable diff; no commit (per workflow constraint); pattern proven end-to-end on a single small surface.
