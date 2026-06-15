# OpenSpec × `.facts` Integration (Corrected & Verified)

**Authoritative.** Audited 2026-06-15 (Opus 4.8) against the real OpenSpec docs
(`@fission-ai/openspec` README + `docs/opsx.md`) and the live `.facts` tooling
(`@avcodes/facts@0.6.0`). Supersedes the prior `OPENSPEC_FACTS_WORKFLOW.md`
Step 2 and any plan proposing `scripts/add-facts-entry.ts` or direct `.facts`
writes.

## Principle (unchanged — this part the prior plan got right)

OpenSpec is an **additive pre-implementation proposal layer**. `.facts` stays the
authority. OpenSpec produces structured proposals/specs/tasks; it **never writes
`.facts` or `.facts.staging`**. The bridge is the sanctioned `facts:stage` script.

## What the prior plan got WRONG (do not repeat)

| Claim | Reality |
|---|---|
| `.facts` entries look like `[id]\nstatus:/description:/command:` | Real format is `@avcodes/facts` YAML: `- label: … / id: … / command: … / tags: [implemented\|spec]` |
| `scripts/add-facts-entry.ts` / `openspec-to-facts.sh` append to `.facts*` | **Corrupts the ledger** (`parseStaging()` can't read raw lines) and **bypasses** the trust model at runtime (protect-facts guards agent tool-calls, not a script's own `writeFileSync`). Removed/neutralized. |
| Reference `ci.yml`, `facts-driven-tests.yml`, `facts-consistency.yml`, `recompute_facts_baselines.ts` | **None exist on `feature/tier5-agent-integration`** (they live on `test/facts-ci-demo`). Real gates: `spec-staging-lint.yml`, `test-quality-lint.yml`. |
| "305 facts" | Stale baseline. |
| init creates `explorations/` + `initiatives/` | Real `openspec init` creates `changes/` + `specs/` (+ `changes/archive/`). `config.yaml` is authored, not auto-created in non-interactive mode. |

## The verified setup (already applied in this repo)

1. `bun add -d @fission-ai/openspec` → `@fission-ai/openspec@1.4.1` (devDep).
2. `openspec init --tools claude` → 5 skills + `/opsx:*` commands in `.claude/`.
   Slash commands: `/opsx:propose`, `/opsx:apply`, `/opsx:explore`,
   `/opsx:archive`, `/opsx:sync` (also `verify/new/continue/ff` in the expanded
   workflow).
3. `openspec/config.yaml` authored with ASH context + `rules` that mandate the
   `facts:stage` sub-task (see that file).

## The integrated lifecycle

1. **`/opsx:propose <name>`** → `openspec/changes/<name>/{proposal,specs/,design,tasks}.md`.
   Per `config.yaml` rules, `tasks.md` includes an explicit staging sub-task:
   ```
   bun run facts:stage --id <id> --label "<claim>" \
     --command "bun test tests/ash/<module>/<name>.test.ts" \
     --tags "spec,<cluster>" --spec openspec/changes/<name>/specs/<x>.md
   ```
   The `--spec` back-ref can be the change's own spec file — it satisfies
   spec-staging-lint rule 3/4 (back-ref required + file must exist).
2. **Review `tasks.md`** before applying (OpenSpec's "agree before you build").
3. **`/opsx:apply`** → agent implements TDD-red-first, writes the test, then runs
   the `facts:stage` command (→ `.facts.staging`, tag `spec`).
4. **Promote** (separate step, after the test passes): `bun run facts:promote <id>`.
   Canonical `.facts` is ultimately ratified by the **CI bot** (Tier 5 Phase 7).
   Never hand-edit a tag from `spec` → `implemented`.
5. **Local gates** mirror CI: `bun run spec:lint` · `spec:chronology` ·
   `spec:contextlint` · `test-quality:lint` — all must exit 0.
6. **`/opsx:archive`** → moves the change under `openspec/changes/archive/`.

## The bridge helper (preview-only)

`scripts/openspec-to-facts.sh <change>` now **only prints** the `facts:stage`
commands authored into `tasks.md` for review — it writes nothing. The sanctioned
`facts:stage` (which validates schema, requires an existing `--spec`, and dedupes
ids) is the only writer.

## CI (additive, optional)

An "incomplete `tasks.md` blocks merge" check is reasonable, but attach it to the
**real** `spec-staging-lint.yml` (or a new `openspec-lint.yml`) — not the
non-existent `facts-driven-tests.yml`. Do not reference `recompute_facts_baselines.ts`.

## Invariants

- `.facts`/`.facts.staging` are written ONLY by `facts:stage/promote/demote`.
- OpenSpec writes ONLY `openspec/**` markdown.
- protect-facts blocks agent Write/Edit/redirects to `.facts*`; the discipline in
  `config.yaml` (plus the preview-only bridge) is the guard against runtime writes.
