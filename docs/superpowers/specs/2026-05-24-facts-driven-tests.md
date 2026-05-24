# Spec: Facts-Driven Tests CI Layer (Phase 1)

- **Status:** Approved — pending implementation plan
- **Date:** 2026-05-24
- **Owner:** bon3head
- **Repo:** CanonClaw / ASH
- **Scope:** Phase 1 (bash-parser + approval-gate + bridge clusters)
- **Brainstorming source:** `/superpowers:brainstorming` session 2026-05-24, 8-question matrix (Q1–Q8) + 3-decision matrix (D1–D3). See §Appendix A for the locked decision table.

## 1. Background

The `.facts` ledger is the canonical machine-readable spec for ASH. Each Shape A
fact carries a `command:` field whose exit-zero result *is* the truth of the
claim — `.facts` is, in effect, a per-claim executable contract.

Today, the repo enforces this contract only indirectly:

- `.github/workflows/ci.yml` runs the entire `tests/ash` Bun suite and the
  `stack/ai-hub-manager` Python suites on every push and PR. If those suites
  pass, the *aggregate* state is healthy. But CI never asks "which specific
  `@implemented` fact's `command:` exited 0?" — only "did the suite as a whole
  exit 0?".
- `.github/workflows/facts-consistency.yml` enforces that the baseline
  documents (`FACTS_STATE_BASELINE.md`,
  `PROJECT_ORGANIZATION_CHECKPOINT.md`) are in sync with `.facts` via
  `scripts/recompute_facts_baselines.ts --check`. It does not execute any
  fact-backing test.

This leaves a class of regressions invisible to CI:

1. **Lying facts.** A fact tagged `@implemented` whose `command:` actually
   fails — either because the underlying code regressed, or because the fact
   was promoted aspirationally and the test was never written or has since
   been renamed/deleted.
2. **TDD bypass at promotion.** A PR can change a fact's tags from
   `[spec, …]` to `[implemented, …]` without any mechanical link to a
   passing test run for that specific fact.
3. **Broken pointers.** A fact's `command:` can reference a test file that
   doesn't exist on disk (e.g., after a file move or rename). The aggregate
   `bun test tests/ash` run wouldn't notice, because the run discovers tests
   by directory glob, not by reading `.facts`.

This spec defines a **separate, additive CI layer** — *facts-driven-tests* —
that closes this gap for an explicit, named set of clusters, gives reviewers
per-fact attribution via GitHub annotations on `.facts` lines, and mechanically
enforces that `@spec → @implemented` promotions carry passing evidence.

It does NOT replace `ci.yml` or `facts-consistency.yml`. The three layers are
complementary:

| Layer | What it enforces |
|---|---|
| `ci.yml` | Aggregate suite pass/fail across the whole repo. |
| `facts-consistency.yml` | `.facts` ↔ baseline-docs synchronization (counts, tables). |
| **`facts-driven-tests.yml` (NEW)** | Per-fact truthfulness for an explicit cluster set, plus TDD promotion gating. |

## 2. Goals

- **G1 — Per-fact attribution.** When CI fails, the reviewer sees which fact
  (by label, `.facts` line, and section) is implicated, not just which suite.
- **G2 — Lying-fact detection.** Catch `@implemented` facts whose tests fail
  OR whose `command:`-referenced test files don't exist.
- **G3 — Shape discipline.** Hard-fail any Shape A `@implemented` fact that
  lacks a `command:` field, on the principle that executable claims must
  carry executable evidence.
- **G4 — TDD promotion gate.** Block PRs that transition a fact from `@spec`
  to `@implemented` in the cluster scope unless that fact's command exists,
  points at a real file, and exits 0 in this job's run.
- **G5 — Reviewer UX.** Surface failures as GitHub workflow annotations on
  the relevant `.facts` line — the line is the human source of truth, so the
  signal should land there.
- **G6 — Local reproducibility.** A developer can run the exact same checks
  with one command (`bun run scripts/facts_driven_tests.ts`) before opening
  the PR.

## 3. Non-goals

- **NG1.** This layer does NOT run every test in the repo. `ci.yml` already
  does that. Re-running everything here would be redundant and wasteful.
- **NG2.** It does NOT auto-demote failing `@implemented` facts back to
  `@spec`. Demotion is a deliberate human action (per
  `FACT_WORKFLOW_PATTERN.md`).
- **NG3.** It does NOT enforce that Shape B prose `@implemented` facts carry
  a `command:`. Shape B exists precisely for definitional/architectural claims
  that aren't single-command testable; the authoring guide explicitly allows
  this.
- **NG4.** Phase 1 does NOT cover the vault cluster, line 845's
  `bun test tests/ash` whole-subtree command, or line 877's Playwright chain
  half. These are deferred to Phase 2.
- **NG5.** It does NOT do diff-aware selective re-run. Whenever the trigger
  fires, the full Phase 1 cluster set runs (decision Q5-b — simplicity over
  selectivity, given that the full set is ~5 commands).
- **NG6.** It does NOT replace or modify `facts-consistency.yml`'s
  responsibilities. Doc drift remains owned by `recompute_facts_baselines.ts`.
- **NG7.** Phase 1 does NOT perform shell-syntax linting of `command:`
  fields. That class of warning is deferred to Phase 2.
- **NG8.** Phase 1 explicitly excludes gate/gap sections (e.g.,
  `## e2e_harness_gates`, lines 672–696 in the current `.facts`) and any
  Shape-B-only clusters from the enforcement scope. These will be considered
  in later phases once the core clusters (bash-parser, approval-gate, bridge)
  are stable. Shape B prose `@implemented` facts that lack `command:` remain
  tolerated repo-wide and surface only as `::notice::` annotations per F9
  / §5.7 — they are not "out of scope" in a blocking sense, just
  informational.

## 4. Requirements

### 4.1 Functional

| ID | Requirement |
|---|---|
| F1 | The job MUST trigger on `pull_request` events targeting `main` when the PR diff touches `.facts` OR any in-scope test path (see §5.2). |
| F2 | The job MUST parse `.facts` via a single shared parser module (`scripts/lib/parseFacts.ts`), refactored out of the current `recompute_facts_baselines.ts` heuristic logic. The recompute script MUST be updated to consume the same module so the two CI layers never disagree on what counts as `@implemented`. |
| F3 | The job MUST hard-fail (exit non-zero, `::error::` annotation) for every Shape A `@implemented` fact whose `command:` field is empty or missing. |
| F4 | The job MUST hard-fail for every `@implemented` fact (Shape A) whose `command:` references a test file path that does not exist on disk, after best-effort extraction of the file path from the command string. **Phase 1 MUST support these command shapes for path extraction: `bun test <path>`, `<runtime> pytest <path>` (with or without `-q`, `-k`, etc.), and `cd <dir> && <inner-command>` wrappers around the above. More complex shapes (`grep -q "..." <path>`, multi-stage shell chains, anything unrecognized) MAY be handled in Phase 2; in Phase 1 they emit a `::notice::` "broken-pointer check deferred — unrecognized command shape" and do NOT fail the job.** |
| F5 | The job MUST run the canonical bash-parser command (`bun test tests/ash/safety/bash-parser`) exactly once per invocation. Pass/fail of this run determines the truthfulness of all in-scope bash-parser cluster facts collectively. **Phase 1 uses coarse attribution: on failure, emit one `::error::` annotation per in-scope bash-parser fact line; do NOT attempt to map individual test failures to specific facts. Per-fact attribution within the canonical run is deferred to Phase 2 (likely via JUnit XML reporter parsing).** |
| F6 | The job MUST run each in-scope bridge fact's `command:` verbatim, capturing exit code and the first ~30 lines of combined stdout+stderr. Initial scope: `.facts` lines 868, 871, 874. Line 877 (Playwright chain) is deferred. |
| F7 | The job MUST run the approval-gate fact's `command:` (`bun test tests/ash/safety/bash_gate.test.ts`, `.facts` line 857) verbatim, with the same capture as F6. |
| F8 | The job MUST perform a transition gate: compute the diff of `.facts` between the PR base ref (`origin/main`) and `HEAD`; for every fact whose tags went from including `spec` (but not `implemented`) to including `implemented` (but not `spec`), AND whose tags include any in-scope cluster tag, require all three: (i) non-empty `command:`, (ii) the referenced file exists (per F4 extraction rules), (iii) the corresponding cluster execution (F5/F6/F7) exited 0 for that fact. Any failure is a hard fail with a dedicated `::error::` annotation calling out the fact's ID/label and the violated condition. |
| F9 | The job MUST emit GitHub workflow annotations targeting `.facts` lines: `::error::` for F3/F4/F5/F6/F7/F8 failures; `::notice::` for Shape B prose `@implemented` facts that lack `command:` (allowed but informational); `::notice::` for successful promotion-gate passes; `::notice::` for any Phase 1 broken-pointer skip caused by an unrecognized command shape (per F4). |
| F10 | The job MUST emit a Markdown table to `$GITHUB_STEP_SUMMARY` listing every in-scope fact: line, label, lifecycle tag, command, exit code, duration, and a per-fact status icon. |
| F11 | The job MUST be invocable locally with no GH environment present: `bun run scripts/facts_driven_tests.ts`. Annotations MUST degrade gracefully to plain stdout lines when not running under GitHub Actions (detected via `process.env.GITHUB_ACTIONS === 'true'`). |

### 4.2 Non-functional

| ID | Requirement |
|---|---|
| NF1 | Total wall-clock under 2 minutes on `ubuntu-latest` (cold cache). The Phase 1 set is ~5 commands; cold-start dominates. |
| NF2 | Deterministic: given identical repo state and `.facts` contents, the job MUST produce identical exit code and annotation set. No order-dependent behavior, no time-based skips. |
| NF3 | Read-only with respect to repo state. The job MUST NOT mutate `.facts`, any baseline doc, any test file, or any source. |
| NF4 | CRLF-tolerant. The repo is Windows-friendly; `.facts` and scripts MUST be parsed correctly regardless of line ending. |
| NF5 | No new third-party runtime dependencies. The script MUST use only Bun stdlib and what `recompute_facts_baselines.ts` already uses (`node:fs`, `node:path`, `node:child_process`). **Where JS/TS tests are required, the job SHOULD prefer Bun-native commands. Existing `npx`-based commands in `.facts` (e.g., `npx vitest run …`, `npx playwright test`) are supported for parsing and execution as-is, but the orchestrator and this spec SHOULD NOT introduce new `npx`-based invocations in Phase 1; new test commands SHOULD use Bun where the runtime supports it.** |
| NF6 | Path-fragility-resistant: when a fact's `command:` references a test file, the existence check MUST handle the Phase 1 supported runtimes per F4. Unsupported shapes degrade gracefully via the F9 `::notice::` mechanism rather than crashing the orchestrator. |

## 5. Design

### 5.1 Parser refactor (foundation)

`scripts/recompute_facts_baselines.ts` currently embeds a heuristic
`parseFacts()` (lines ~36–116). Bug observation: its Shape A branch is gated
on `line.includes("  label:")`, which never matches because Shape A facts
begin with `- label:` (single space, then `- ` prefix, then `label:`). Many
Shape A facts are therefore parsed as Shape B, dropping their `tags:` and
`command:` fields silently. The current `facts-consistency.yml` check passes
mainly because most existing Shape A facts are NOT yet `@implemented`, so
the lifecycle distribution counts happen to remain stable.

This spec REQUIRES a refactor:

1. Extract a corrected parser into `scripts/lib/parseFacts.ts` exporting a
   typed `Fact` record:
   ```ts
   export interface Fact {
     section: string;       // e.g., "ash stage 2.4 — sha-256 payload binding"
     label: string;         // verbatim, before any tag stripping
     id?: string;           // if explicit; else undefined
     command?: string;      // verbatim, may include `cd ... && ...` chains
     tags: string[];        // full tag list, lowercased, deduplicated
     shape: 'A' | 'B';      // YAML mapping vs prose suffix
     line: number;          // 1-based, of the `- label:` line (A) or the `- ...@<lifecycle>` line (B)
     file: string;          // absolute path to .facts
   }
   ```
2. Make `recompute_facts_baselines.ts` consume `parseFacts.ts`. This is a
   pre-requisite of the new job; landing it MUST regenerate the baseline
   tables. **This MUST be committed as a separate, clearly-labeled commit
   (suggested message: `facts: refactor parser into scripts/lib + regenerate
   baselines`). The commit MUST contain ONLY (a) the new
   `scripts/lib/parseFacts.ts`, (b) the recompute-script refactor to consume
   it, (c) the `--check`-driven regeneration output applied to the baseline
   docs. No facts-driven-tests script or workflow may land in the same
   commit.** This isolation is mandatory so a future archaeologist can read
   the diff and immediately understand "this commit was a parser fix; any
   surfaced count drift is latent state revealed by the fix, not new claims
   about the world."
3. New `facts-driven-tests.yml` consumes the same module. There is exactly
   one parser implementation in the repo from this point forward.

#### 5.1.1 Anticipated drift (RECORD)

Fixing the Shape A parsing bug will cause `recompute_facts_baselines.ts
--check` to detect a non-empty diff in the managed blocks of
`FACTS_STATE_BASELINE.md` and possibly `PROJECT_ORGANIZATION_CHECKPOINT.md`
on first run. This is **expected, latent drift** revealed by the parser fix,
not a regression. The current managed-block counts (LIFECYCLE_DISTRIBUTION,
SUBSYSTEM_SUMMARY, SUMMARY) were computed under the old heuristic that
silently re-classified Shape A facts as Shape B. The correct counts —
visible only post-refactor — will likely show:

- A higher `@implemented` count (Shape A `@implemented` facts at lines
  461, 717–748, 752–786, 828–877 that were previously miscounted).
- A higher `@spec` count for the same reason in the spec corpus.
- Possibly a lower `untagged` count.

**Acceptance criterion for the parser-refactor commit:** the
recompute-script `--check` run that follows the refactor MUST pass
*after* the baseline docs are regenerated within the same commit. The
diff displayed in the PR for this commit is the canonical record of
how much drift the old parser was masking.

This subsection exists specifically because the brainstorming session
identified the parser as buggy but did not run it post-fix to quantify
the drift. The numbers will be observable for the first time when the
implementation plan is executed; recording the expectation here gives
the implementation reviewer something to compare against.

### 5.2 Trigger

```yaml
on:
  pull_request:
    branches: [main]
    paths:
      # The ledger itself
      - '.facts'
      # In-scope TEST paths
      - 'tests/ash/safety/bash-parser/**'
      - 'tests/ash/safety/bash_gate.test.ts'
      - 'tests/ash/bridge/**'
      - 'stack/ai-hub-manager/tests/backend/test_ash_bridge.py'
      - 'stack/ai-hub-manager/tests/backend/test_ash_router.py'
      - 'tests/integration/**'
      # In-scope SOURCE paths (per V2(b) — closes the Walkthrough D gap:
      # a code-only PR that breaks a backing test without touching .facts
      # or the test paths must still re-run facts-driven-tests)
      - 'src/ash-core/safety/bash-parser/**'
      - 'src/ash-core/safety/approval-gate.ts'
      - 'src/ash-core/bridge/**'
      - 'stack/ai-hub-manager/backend/services/ash_bridge.py'
      - 'stack/ai-hub-manager/backend/routers/ash.py'
      # The orchestrator itself
      - 'scripts/facts_driven_tests.ts'
      - 'scripts/lib/parseFacts.ts'
      - '.github/workflows/facts-driven-tests.yml'
```

Per D2: PR-only. No `push:` trigger for Phase 1.

**Rationale for the source-path triggers (V2(b)):** Phase 1 intentionally
triggers on `.facts`, in-scope tests, AND in-scope source paths, so that any
change that may invalidate an in-scope `@implemented` fact re-runs
facts-driven-tests even if `.facts` itself is unchanged. Without this
expansion, a code-only PR that regresses a backing test would only be caught
by `ci.yml`'s aggregate suite — the lying-fact would not get an inline
annotation on its `.facts` line until the next `.facts`-touching PR. This is
the logical extension of Q7's "trigger on in-scope test paths" decision:
any code path that can invalidate an in-scope fact deserves the same
attribution.

**Note on `tests/integration/**`:** This is intentionally broad in Phase 1
because line 874 (`uv run pytest ../../tests/integration -q`) addresses the
integration tree as a unit. When the bridge integration surface is more
precisely scoped (Phase 2 — likely to specific file globs), this trigger
path SHOULD be narrowed to match the actual files line 874's command
exercises.

**Note on Python runtime setup:** The job's bridge step SHOULD reuse the
same `astral-sh/setup-uv@v3` action that `ci.yml`'s `hub-manager-backend`
and `bridge-integration` jobs already use. Diverging Python environment
setup between the two workflows would be a source of bugs that are easy
to introduce and hard to diagnose. The implementation plan should call
this out as a single-source-of-truth concern.

### 5.3 Cluster registry (extension point)

The in-scope cluster set is encoded as a single declarative registry inside
`scripts/facts_driven_tests.ts`, designed for easy Phase 2 expansion:

```ts
type ClusterMode = 'canonical' | 'per-fact';
interface Cluster {
  name: string;                                  // 'bash-parser' | 'approval-gate' | 'bridge'
  tagPredicate: (tags: string[]) => boolean;     // selector over Fact.tags
  mode: ClusterMode;
  canonicalCommand?: string;                     // required if mode === 'canonical'
  excludeLines?: number[];                       // facts to skip even if predicate matches
}
```

Phase 1 registry contents:

| Cluster | Tag predicate | Mode | Canonical command | Excluded lines |
|---|---|---|---|---|
| bash-parser | `implemented ∧ safety ∧ bash-parser` | canonical | `bun test tests/ash/safety/bash-parser` | 845 (whole-subtree) |
| approval-gate | `implemented ∧ safety ∧ approval-gate` | per-fact | n/a | — |
| bridge | `implemented ∧ bridge` (intentionally without requiring `safety`; some bridge facts carry it, some do not) | per-fact | n/a | 877 (Playwright chain) |

Phase 2 candidates (NOT in registry yet): vault cluster, the Playwright half
of line 877, an `e2e` cluster slice, the line 845 whole-subtree fact.

### 5.4 Execution order

```
1. parse .facts                          (via parseFacts.ts)
2. shape lint                            (F3) — collect violations, do NOT exit yet
3. broken-pointer scan                   (F4) — collect violations + notices, do NOT exit yet
4. canonical bash-parser run             (F5)
5. per-fact approval-gate run            (F7)
6. per-fact bridge runs (868, 871, 874)  (F6)
7. transition gate                       (F8) — needs results from 4–6
8. emit step summary                     (F10)
9. emit annotations                      (F9)
10. exit non-zero if any of 2/3/4/5/6/7 produced a hard-fail violation
```

Shape lint and broken-pointer violations do NOT short-circuit cluster
execution. The job runs everything, then reports everything. This matches
the user expectation that one CI run gives a complete picture.

### 5.5 Broken-pointer detection (F4 detail)

Phase 1 supported command shapes for path extraction:

| Runtime prefix | Path extraction rule | Phase |
|---|---|---|
| `bun test <path>` | `<path>` is the next non-flag token. | **Phase 1** |
| `<runtime> pytest <path> [-q] [-k ...]` | `<path>` is the next non-flag token after `pytest`. Strip flags. | **Phase 1** |
| `<runtime> pytest ../../<path>` | Resolve `..` segments relative to the preceding `cd` directory. | **Phase 1** |
| `cd <dir> && <inner-command>` | Apply the rule for `<inner-command>` with `<dir>` as the resolution base. | **Phase 1** |
| `npx vitest run <path>` | `<path>` is the next non-flag token after `run`. | Phase 2 |
| `npx playwright test [...]` | Skip — Playwright discovers via config; pointer check is N/A. | Phase 2 |
| `grep -q "..." <path>` | `<path>` is the last non-flag token. | Phase 2 |
| Anything else | Emit `::notice::` "broken-pointer check deferred — unrecognized command shape" and do NOT fail. | **Phase 1** (degrade gracefully) |

A path is considered "existing" if `fs.existsSync(<absoluteResolvedPath>)`
returns true. No glob expansion; no `--collect-only` invocation; pure
string-and-stat work.

For Phase 1 in-scope clusters (bash-parser, approval-gate, bridge), every
`@implemented` fact's `command:` falls under one of the Phase 1 supported
shapes — so the gracefully-degrading "anything else" branch is a safety net
for the transition-gate scan, not a regular path.

### 5.6 Transition gate (F8 detail)

```
1. Fetch base ref:  git fetch --depth=50 origin <base-branch>
2. Read .facts at  HEAD                  → parseFacts() → factsAfter
3. Read .facts at  origin/<base-branch>  → parseFacts() → factsBefore
4. Match facts: prefer `id` when both before and after have non-empty,
   matching `id` fields. Fall back to `(section, label)` tuple matching
   when either side lacks `id`. (Phase 1 corpus has very few `id:` fields,
   so label matching dominates; Phase 2 will tilt toward id-first as `id:`
   adoption grows.)
5. For each pair:
     wasSpec  = before.tags ∋ 'spec'        ∧ before.tags ∌ 'implemented'
     nowImpl  = after.tags  ∋ 'implemented' ∧ after.tags  ∌ 'spec'
     inScope  = any cluster's tagPredicate(after.tags) is true
     transition = wasSpec ∧ nowImpl ∧ inScope
6. For each transitioned fact:
     a. command non-empty?                          → else ::error:: "promotion blocked: missing command"
     b. command's extracted path exists?            → else ::error:: "promotion blocked: command points at missing file"
     c. cluster run for this fact exited 0?         → else ::error:: "promotion blocked: backing test failed"
7. Also detect new facts (in factsAfter but not factsBefore) that are
   @implemented and in-scope — same three checks (treats new @implemented
   identically to a promotion).
```

When both `id` and `(section, label)` are available, the gate uses `id` as
the primary match key — this matters whenever a PR also edits a fact's
label or moves it across sections in the same diff.

### 5.7 Failure semantics and annotations (F9 detail)

| Condition | Annotation | Job exit |
|---|---|---|
| Shape A `@implemented` missing `command:` | `::error::` on the fact's line | non-zero |
| `@implemented` `command:` points at missing file (Phase 1 supported shape) | `::error::` on the fact's line | non-zero |
| `@implemented` `command:` uses unsupported shape (Phase 1 degrade) | `::notice::` on the fact's line, "broken-pointer check deferred" | zero |
| Canonical bash-parser run exits non-zero | `::error::` on EACH in-scope bash-parser fact's line (coarse attribution — see F5) | non-zero |
| Per-fact (approval-gate, bridge) command exits non-zero | `::error::` on that fact's line | non-zero |
| Transition gate violation (a/b/c) | `::error::` on the transitioned fact's line, dedicated message | non-zero |
| Shape A `command:` parseable but shell-malformed | (Phase 2) | (Phase 2) |
| Shape B `@implemented` without `command:` | `::notice::` on the prose line | zero |
| Successful `@spec → @implemented` promotion (transition gate green) | `::notice::` on the fact's line with command + duration | zero |
| Everything else green | No annotations needed | zero |

### 5.8 Step Summary (F10 detail)

Emitted to `$GITHUB_STEP_SUMMARY` regardless of pass/fail. Single table:

```
| Line | Cluster | Lifecycle | Label (truncated) | Command (truncated) | Status | Duration |
|------|---------|-----------|-------------------|---------------------|--------|----------|
| 828  | bash-parser | impl  | corpus integrity… | bun test … corpus-integrity.test.ts | ✓ (via canonical) | — |
| 857  | approval-gate | impl | bash_gate denies … | bun test … bash_gate.test.ts | ✓ | 124ms |
| 868  | bridge | impl     | sidecar boots …    | bun test … sidecar.test.ts | ✗ exit 1 | 312ms |
| 877  | bridge | impl     | router+UI roundtrip| (Playwright half) | ⊘ deferred (Phase 2) | — |
```

Plus a trailing "Transition Gate" sub-section listing each
`@spec → @implemented` promotion in the PR and its verdict.

## 6. Integration

### 6.1 With `docs/agent-docs/FACTS_CI_WORKFLOW_GUIDE.md`

Add a new section `## 6. Facts-Driven Tests (Phase 1)` to that guide,
covering:

- What clusters are in scope.
- Local invocation: `bun run scripts/facts_driven_tests.ts`.
- How to interpret annotations on `.facts` lines.
- How to resolve a failed promotion gate (fix the test OR demote the fact
  per `FACT_WORKFLOW_PATTERN.md`).
- How to add a new cluster (point at the registry in §5.3).

The existing `## 1. The Core Loop` and `## 2. Guardrails` sections remain
unchanged; the new section is additive.

### 6.2 With `docs/prompts-and-agent-specs/FACT_AUTHORING_GUIDE.md`

Two edits:

- **§1 (Shape Selection):** Append a callout: "When promoting a Shape A fact
  to `@implemented` in an in-scope cluster (currently bash-parser,
  approval-gate, bridge), the `command:` field is mandatory and its
  referenced test file must exist. Enforced by `facts-driven-tests.yml`."
- **§6 (Pre-Commit Checklist):** Add one bullet: "**Facts-Driven Tests:**
  Did you run `bun run scripts/facts_driven_tests.ts` locally and see all
  in-scope facts green?"

### 6.3 With `.github/workflows/ci.yml`

Unchanged. The new job is additive. Both jobs will execute on PRs touching
in-scope test paths — this is intentional redundancy: `ci.yml` confirms the
aggregate suite still passes; `facts-driven-tests.yml` confirms each named
fact still holds.

### 6.4 With `.github/workflows/facts-consistency.yml`

Unchanged. It continues to enforce doc-drift only. The shared parser refactor
(§5.1) is the ONLY touch this spec implies on its execution path, and that's
a transparent change.

### 6.5 With branch protection on `main`

The new check name (`facts-driven-tests`) MUST be added to the required-status
list for `main`. This is a one-time GitHub UI / settings change, called out
in the implementation plan, not the spec.

### 6.6 With Phase 2 (forward-compatibility)

Designed-in extension points:

- **New clusters:** add a row to the §5.3 registry.
- **Per-fact bash-parser attribution:** flip the bash-parser cluster entry
  from `mode: 'canonical'` to `mode: 'per-fact'` and (optionally) wire JUnit
  XML reporter parsing for finer attribution. No spec changes outside the
  registry.
- **Playwright half of line 877:** new cluster `bridge-ui` with mode
  `per-fact`, plus a `webServer:` setup step in the workflow.
- **Vault cluster:** new registry row, predicate `implemented ∧ vault`.
- **Diff-aware re-run:** add a `--changed-only` flag to the orchestrator that
  consults `git diff` to skip unchanged facts. Architecture unchanged.
- **`spec_failed` lifecycle tag:** the parser already returns the full tag
  list; lifecycle handling becomes a 4-way switch instead of 3-way.
- **Narrowed `tests/integration/**` trigger:** once the bridge integration
  surface is precisely scoped, replace the wildcard with a specific file
  glob (§5.2 note).
- **Phase 1 → Phase 2 pointer extractor:** extend §5.5 with `npx vitest`,
  `grep`, and additional shapes as new cluster types come into scope.

## 7. Open questions deferred to implementation

These are intentionally out of scope for this spec but should be
re-litigated when writing the implementation plan:

- **OQ1.** Should the orchestrator post a PR comment with the Step Summary
  table on first run / on failures? (Annotations may suffice.)
- **OQ2.** **(Resolved in §5.2 note)** The bridge pytest steps SHOULD reuse
  `astral-sh/setup-uv@v3` for parity with `ci.yml`. Closed; carry into the
  implementation plan as a constraint.
- **OQ3.** When a fact's `command:` is `cd <dir> && pytest <path>` and the
  same `<dir>` recurs across multiple facts, should the orchestrator batch
  them into a single shell invocation for cold-start amortization?
- **OQ4.** **(Resolved per Q5.7)** Phase 1 uses coarse cluster-level
  attribution for the bash-parser canonical run; JUnit-based per-fact
  attribution is a Phase 2 enhancement. Closed.
- **OQ5.** Should the transition gate distinguish "promotion in this PR" vs.
  "newly-added `@implemented` fact in this PR" in its annotation wording,
  or treat them identically? (§5.6 currently treats them identically.)

## 8. Acceptance criteria

The spec is implemented when ALL of the following hold:

- `scripts/lib/parseFacts.ts` exists, has tests under `tests/scripts/`, and
  is consumed by both `recompute_facts_baselines.ts` and
  `facts_driven_tests.ts`.
- `scripts/facts_driven_tests.ts` exists and exits 0 locally against the
  current `.facts` (after the parser fix lands).
- `.github/workflows/facts-driven-tests.yml` exists, runs on the trigger
  defined in §5.2, and produces the annotations and step summary defined
  in §5.7–§5.8.
- A test PR that promotes any in-scope fact `@spec → @implemented` with a
  failing or missing command is blocked by the new check.
- The check is required by branch protection on `main`.
- `FACTS_CI_WORKFLOW_GUIDE.md` and `FACT_AUTHORING_GUIDE.md` carry the §6
  updates from this spec.
- The line 845 (whole-subtree), line 877 (Playwright), and vault cluster
  remain explicitly out of scope, with the registry documenting their
  Phase 2 paths.
- The parser-refactor commit (§5.1 step 2) landed separately, was labeled
  per the suggested message, and contained only the parser and baseline
  regeneration — no facts-driven-tests artifacts.

## Appendix A — Locked decisions from brainstorming (2026-05-24)

| ID | Decision | Choice |
|---|---|---|
| Q1 | bash-parser invocation strategy | Hybrid: canonical run + per-fact broken-pointer pre-flight |
| Q2 | Bridge line 877 (Playwright chain) | Split; pytest portion in scope, Playwright deferred to Phase 2 |
| Q3 | Adjacent `@implemented` facts | Include approval-gate (line 857); defer vault to Phase 2 |
| Q4 | Broken-pointer detection | Hard fail on missing test files for in-scope facts |
| Q5 | Cluster re-run cadence on `.facts` change | All in-scope clusters always; no diff-aware skipping |
| Q6 | New `@implemented` without `command:` | Hard fail Shape A; allow + notice for Shape B |
| Q7 | Trigger conditions | `.facts` OR in-scope test paths (PR to main only) |
| Q8 | TDD diff-gate enforcement | Both implicit cluster run AND explicit transition gate |
| D1 | Architecture | C: single orchestrator + GH annotations |
| D2 | Trigger cadence | PR-only (no push trigger in Phase 1) |
| D3 | Shape B notice severity | `::notice::` annotations |
| V1 | Walkthroughs A/B/C semantics | Approved as-specified |
| V2 | Walkthrough D (code-only PR gap) | (b) Expand triggers to include in-scope source paths |
| V3 | Additional exclusions | None beyond vault, line 845, line 877; gate/Shape-B exclusions clarified as NG8 |

## Appendix B — Phase 1 / Phase 2 boundary cheat-sheet

| Item | Phase 1 | Phase 2 |
|---|---|---|
| bash-parser cluster | ✓ (canonical run) | per-fact attribution via JUnit |
| approval-gate cluster | ✓ (single fact, per-fact) | — |
| bridge cluster (lines 868, 871, 874) | ✓ (per-fact) | — |
| bridge line 877 (Playwright chain) | ✗ | `bridge-ui` cluster |
| vault cluster | ✗ | new registry row |
| Line 845 (`bun test tests/ash` whole-subtree) | ✗ | TBD |
| Broken-pointer for `bun test`, `pytest`, `cd && …` | ✓ (hard fail) | — |
| Broken-pointer for `npx vitest`, `grep`, other shapes | ✗ (notice only) | hard fail |
| Shell-syntax linting of `command:` fields | ✗ | warn |
| Shape A `@implemented` missing `command:` | ✓ (hard fail) | — |
| Shape B prose `@implemented` missing `command:` | ✓ (notice) | — |
| Transition gate (`@spec → @implemented`) | ✓ (id-or-label match) | id-first preferred as adoption grows |
| Diff-aware selective re-run | ✗ | `--changed-only` flag |
| `spec_failed` lifecycle tag | ✗ | optional |
| PR comment with summary table | ✗ | OQ1 |
| Narrowed `tests/integration/**` trigger | ✗ (wildcard) | precise glob |

---

*End of spec.*
