# Phase 5 Resume Prompt — Tier 5 Agent Integration Framework

Drop this into a fresh WSL Claude session (launch via `cgc` from any PowerShell or zsh prompt). Self-contained: no other docs need to be open before reading.

---

## TL;DR

You are resuming **Tier 5 Phase 5** (local lint scripts) on the `feature/tier5-agent-integration` branch. Phase 5 was paused mid-stream after discovering a `tdd-guard` ↔ `bun:test` tooling gap. The unblocking subphase is **build a bun:test → tdd-guard reporter shim** (already scoped, schema ground-truthed, awaiting implementation). Once the shim ships, resume Phase 5 with strict per-test TDD.

The session is wrapped in `tmux` by `claude-auto-retry` — work survives rate limits. Memory is fully ported. Project context loads automatically from `cgc`'s landing CWD.

---

## §1 — Verification gate (run these three first, no exceptions)

```bash
git log --oneline -8
git status --short | head -20
bun test tests/scripts/ tests/tier5/hooks/ 2>&1 | tail -5
cat .claude/tdd-guard/data/config.json
pwd
```

**Expected:**

| Check | Expected value |
|---|---|
| HEAD | `e99047e` — Revert "fix(tier5-phase-1): advisory tdd-guard wrapper..." |
| Branch | `feature/tier5-agent-integration` |
| Tests | **42 pass / 1 fail** (the 1 fail is the intentional RED in `tests/scripts/eslint-rules.test.ts`) |
| TDD Guard config | `{"guardEnabled":false}` — INTENTIONAL; do NOT re-enable until shim is wired |
| pwd | `/home/justin/projects/CanonClaw` |

If any diverges → STOP, read `SESSION_RESUME_PRIMER.md` before any action.

If `pwd` shows `/mnt/c/...` you launched from the wrong CWD — exit and use `cgc` (function in PowerShell `$PROFILE` and WSL `~/.zshrc`). Details: `[[wsl2_claude_launcher]]` memory entry.

---

## §2 — Where I left off (audit of the in-flight state)

Committed work (chronological):

| SHA       | Phase  | Description |
|-----------|--------|-------------|
| `f4f1af7` | 0      | canonical PRD + supersede linear plan |
| `67ad5d8` | 1      | Layer 3 hooks (Bash + PowerShell) |
| `c16bab2` | 1-fix  | HOTFIX_LOG_PATH env var — test isolation |
| `0591af8` | 1-fix  | jq path resolution + POSIX ERE regex fix |
| `610affb` | 2      | staging ledger + facts:stage/promote/demote (codex Phase 2) |
| `bde04a0` | 3      | SPEC templates + agent role docs (Union scope) |
| `1af1b3f` | 4      | agent skill files (spec-authoring + tdd-implementer) |
| `98f9c1f` | 1-fix? | advisory tdd-guard wrapper — **REVERTED below** |
| `e99047e` | revert | undid `98f9c1f`; strict tdd-guard restored |

Uncommitted state (intentionally preserved — DO NOT clean up):

| Path | Status | Why |
|---|---|---|
| `SESSION_RESUME_PRIMER.md` | M | The authoritative primer (you should read it after this) |
| `CURRENT_WORK_STATUS.md` | M | Stale snapshot from earlier session; can be ignored |
| `bun.lock`, `package.json` | M | ESLint + parser + proper-tests devDeps from Phase 5 §5.1 — will be folded into the Phase 5 commit |
| `tests/scripts/eslint-rules.test.ts` | ?? | First Phase 5 test, one case (`expect(true).toBe(true)`). Intentional **assertion-level RED** |
| `scripts/eslint-rules/no-trivial-literal-expect.cjs` | ?? | Stub rule (no logic). Returns empty visitor map; the RED above is "rule didn't report" |
| `docs/agent-docs/{Claude-AutoRetry-README,Claude-AutoRetry-Implementation-Report,WSL2_PORT_CHECKLIST,PERPLEXITY_MCP_SETUP,MCP-SETUP-LEGACY}.md` | ?? | Reference docs, keep as-is |
| `docs/prompts-and-agent-specs/TRANSCRPT.txt` | ?? | Codex Phase 2/3 transcript — already mined |
| `.claude/settings.json.windows-orig` | ?? | Backup of pre-port settings, do not modify |
| `.probe_tmp/*.sh` | ?? | Scratch scripts from the WSL2 port + tmux/CLAUDE.md fixes; safe to delete or keep |
| 106 `D` entries on `stack/`, `.gemini/` paths | hidden via `git update-index --skip-worktree` | Intentional rsync exclusions; not part of Tier 5 work |

---

## §3 — Phase 5 plan (locked decisions; do not relitigate)

### §3.1 The subphase: bun:test → tdd-guard reporter shim

**Why first:** TDD Guard upstream supports Vitest/Jest/pytest/etc. but NOT `bun:test`. Without a reporter, tdd-guard has no test-state signal and blocks heuristically on every Write/Edit. Codex's Phase 2 worked around this by toggling `guardEnabled: false` per task — an anti-pattern explicitly rejected (see `[[tdd_guard_strict_policy]]`). Right answer: build the shim, re-enable guard, resume Phase 5 with proper red/green cycles.

**Ground truth — tdd-guard JSON schema** (verified from `node_modules/tdd-guard/dist/contracts/schemas/reporterSchemas.js`):

```typescript
{
  testModules: [{
    moduleId: string,                      // file path, forward slashes
    tests: [{
      name: string,                        // "flags expect(true).toBe(true)"
      fullName: string,                    // "describe > test"  (REQUIRED)
      state: 'passed' | 'failed' | 'skipped',
      errors?: [{ message: string, stack?: string }]
    }]
  }],
  unhandledErrors?: [{ name, message, stack }],
  reason?: 'passed' | 'failed' | 'interrupted'
}
```

Target file: `.claude/tdd-guard/data/test.json`. `isTestPassing()` returns true iff every test.state !== 'failed' AND at least one test exists.

**Ground truth — Bun JUnit output** (verified empirically; see `/tmp/sample-junit.xml` and `/tmp/sample-failed.xml` from prior session — recreate via `bun test <fixture> --reporter=junit --reporter-outfile=...` if gone):

```xml
<testsuites>
  <testsuite file="tests/scripts/X.test.ts" ...>     <!-- one per file; has file= attr -->
    <testsuite name="describeBlockName" ...>          <!-- one per describe() -->
      <testcase name="test name" classname="describe" file="tests/..." line="N" />
      <testcase name="failed test" ...><failure type="AssertionError" /></testcase>
      <testcase name="skipped test" ...><skipped /></testcase>
    </testsuite>
  </testsuite>
</testsuites>
```

Key facts: each `<testcase>` carries its own `file=` (no XML ancestry walk needed); passed = no child element; failed = `<failure>`; skipped = `<skipped>`. XML escapes `&apos;`, `&lt;`, `&gt;`, `&amp;`, `&quot;`. Bun 1.3.x has no JSON reporter — only `junit` and `dots`.

**Shim — 4 deliverables, single commit:**

1. `scripts/lib/tddGuardBunReporter.ts` — pure transform library:
   - `parseJunitXml(xml: string): JunitDoc` — hand-rolled regex parser, ~30 lines, zero new deps
   - `buildTddGuardReport(junit: JunitDoc): TestResult` — maps to tdd-guard schema; normalizes Windows backslashes → forward slashes
   - `writeTddGuardReport(report, path?): void` — atomic write (tmp + rename), `mkdir -p`

2. `scripts/tdd-guard-bun-reporter.ts` — runner:
   - Spawns `bun test <args> --reporter=junit --reporter-outfile=<tmp>.xml`
   - Tees Bun's stdout/stderr so devs still see normal test output
   - Reads tmp xml, transforms, writes `.claude/tdd-guard/data/test.json`
   - Forwards Bun's exit code

3. `tests/scripts/tddGuardBunReporter.test.ts` — strict per-test TDD:
   - One test per behavior. Sample JUnit XML fixtures inline.
   - Cases: parses passed, parses failed, parses skipped, normalizes paths, computes fullName, atomic write

4. `package.json` script entry:
   ```json
   "tdd-guard:report": "bun run scripts/tdd-guard-bun-reporter.ts"
   ```

**Commit:** `feat(tier5-tdd-guard): bun:test reporter integration` — Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>.

**After commit:**
```bash
# Re-enable strict tdd-guard
echo '{"guardEnabled":true}' > .claude/tdd-guard/data/config.json
# Populate fresh state
bun run tdd-guard:report
cat .claude/tdd-guard/data/test.json | jq '.testModules | length, .reason'
```

### §3.2 Resume Phase 5 ESLint TDD

Strict per-test discipline. Picks up where the in-flight RED left off.

| Step | File | Status before | After |
|---|---|---|---|
| Continue `no-trivial-literal-expect` | `tests/scripts/eslint-rules.test.ts` (1 test) + `scripts/eslint-rules/no-trivial-literal-expect.cjs` (stub) | RED on `expect(true).toBe(true)` | Implement minimal rule, GREEN, add next case (`expect('foo').toEqual('foo')`), RED, generalize, GREEN, repeat. 4 cases total per plan. |
| Add `require-expect-in-bun-test` | new `scripts/eslint-rules/require-expect-in-bun-test.cjs` | not started | One test per behavior: flags empty test body, allows test with expect, doesn't fire on vitest imports |
| Wire `.eslintrc.tier5.cjs` | new | not started | Scoped to `tests/**/*.test.ts` only. Plugins: `proper-tests` + `tier5-no-trivial`. |
| `test-quality-lint.ts` runner | new `scripts/test-quality-lint.ts` + test | not started | Uses ESLint `Linter` API (NOT CLI). Emits `::error file=...,line=...,col=...::` annotations in CI. Add `test-quality:lint` package.json script. |
| `spec-staging-lint.ts` | new + test | not started | 7 rules (no `implemented` tag, requires `spec` tag, spec back-ref, spec file exists, command file exists, id uniqueness, chronology pending warning). Add `spec:lint` package.json script. |
| `check-staging-chronology.ts` | new (no unit tests this phase) | not started | git log + git merge-base for retroactive-backfill detection. Phase 9 acceptance covers it. Add `spec:chronology` script. |
| `.contextlintrc.yml` + `run-contextlint.ts` | new | not started | Per Perplexity finding: `contextlint` npm publication unconfirmed → **inline Markdown section checker fallback** (required-sections + no-placeholders + cross-refs). Add `spec:contextlint` script. |

**Phase 5 commit (single commit, explicit file staging):**
```bash
git add scripts/eslint-rules/ \
        scripts/spec-staging-lint.ts \
        scripts/test-quality-lint.ts \
        scripts/check-staging-chronology.ts \
        scripts/run-contextlint.ts \
        .eslintrc.tier5.cjs \
        .contextlintrc.yml \
        package.json bun.lock \
        tests/scripts/eslint-rules.test.ts \
        tests/scripts/spec-staging-lint.test.ts \
        tests/scripts/test-quality-lint.test.ts

git commit -m "feat(tier5-phase-5): local lint scripts (staging + chronology + test-quality + contextlint)

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>"
```

Pre-commit smoke (must both exit 0 — fix any in-tree violations before staging):
```bash
bun run spec:lint
bun run test-quality:lint
```

---

## §4 — File pointers (in approximate order of relevance)

### Authoritative state
- `SESSION_RESUME_PRIMER.md` — supersedes all prior primers. Read after the verification gate.
- `docs/superpowers/plans/2026-05-25-tier5-agent-integration-impl.md` — full implementation plan (Phase 5 starts ~line 2506).
- `docs/superpowers/specs/2026-05-25-tier5-agent-integration-design.md` — design spec (Layer 3 = soft; Layer 4 = hard).
- `docs/prompts-and-agent-specs/SPEC-GoldenClaw Agent Integration Framework  Facts-Enforced, TDD-Aligned Pipeline Design.md` — canonical PRD.

### Mandatory pre-reads (workflow policy — read BEFORE writing any code or touching .facts)
- `docs/prompts-and-agent-specs/AGENT_START_BUNDLE_BASELINE.md` — 11 operational rules; Rule 1 is "read this and HOW-TO-USE-FACTS before implementing anything"; Rule 8 mandates Perplexity calls before lib selection.
- `docs/agent-docs/HOW-TO-USE-FACTS.md` — operational contract for `.facts` interaction; surgical scoping rules; blanket `facts check` is forbidden.
- `docs/prompts-and-agent-specs/FACT_WORKFLOW_PATTERN.md` — reusable promote/demote workflow pattern; §Preconditions lists what must be read before any facts-maintainer edit.
- `docs/prompts-and-agent-specs/FACT_AUTHORING_GUIDE.md` — correct shape, tag taxonomy, and section placement for new/edited `.facts` entries.
- `docs/prompts-and-agent-specs/FACTS_STATE_BASELINE.md` — current `.facts` distribution (305 facts: 141 @implemented / 130 @spec / 34 untagged); identifies staging candidates and counts that must stay consistent.
- `CLAUDE.md` (project root) — Co-Authored-By model name for commits; facts automation table (being extended in Phase 8); project-level invariants auto-loaded by Claude Code.
- `HOTFIX_LOG.md` — audit trail for `[skip-tdd]` commit markers; format defined by `.claude/hooks/commit-msg-hotfix-audit.sh`; empty now but policy is active.

### Phase 5 in-flight files (continue from here)
- `tests/scripts/eslint-rules.test.ts` — 1 test, asserts trivial-literal detection
- `scripts/eslint-rules/no-trivial-literal-expect.cjs` — stub rule
- `package.json` + `bun.lock` — ESLint deps already installed (eslint@10.4.0, @typescript-eslint/parser@8.60.0, eslint-plugin-proper-tests@2.1.0)

### Phase 1+2 context (already shipped — read-only for Phase 5)
- `scripts/lib/factsStaging.ts` — `parseStaging`, `validateEntry`, `serializeStaging`. The 7-rule lint reuses this.
- `scripts/lib/evidenceBundle.ts` — SHA-256 bundle hash, sorted-field canonicalization
- `scripts/facts-stage.ts` / `facts-promote.ts` / `facts-demote.ts` — Layer 2 CLIs
- `.claude/hooks/protect-facts.sh` — keel-pattern Layer 3 hook (working post-hotfix `0591af8`)
- `.claude/hooks/tdd-guard-wrapper.sh` — wraps tdd-guard with `[skip-tdd]` bypass
- `.claude/hooks/commit-msg-hotfix-audit.sh` — audits `[skip-tdd]` to `HOTFIX_LOG.md`
- `.claude/hooks/post-tool-{facts-check,test-quality}.sh` — PostToolUse re-runs
- `.claude/hooks/stop-throttled-check.sh` — Stop hook (60s throttle)
- `.facts` — 305 facts; 141 @implemented / 130 @spec / 34 untagged
- `.facts.staging` — schema-v1 header, empty body (no entries yet)
- `HOTFIX_LOG.md` — audit trail (empty so far)

### Phase 3+4 outputs (read-only)
- `docs/superpowers/specs/templates/GATE-SPEC-TEMPLATE.md`
- `docs/superpowers/specs/templates/FEATURE-SPEC-TEMPLATE.md`
- `docs/superpowers/specs/templates/INTEGRATION-SPEC-TEMPLATE.md`
- `docs/superpowers/specs/templates/SPEC-FRONTMATTER-SCHEMA.md`
- `docs/superpowers/specs/templates/STAGED-FACT-TEMPLATE.md`
- `docs/superpowers/specs/templates/SPEC-REVIEWER-TEMPLATE.md`
- `docs/agent-docs/AGENT-ROLES.md`
- `docs/superpowers/skills/facts-spec-authoring.md`
- `docs/superpowers/skills/facts-tdd-implementer.md`

### Reference / environment
- `docs/agent-docs/Claude-AutoRetry-Implementation-Report.md` — tmux setup + the `cgc` launcher fix (see §5 of that report)
- `docs/agent-docs/WSL2_PORT_CHECKLIST.md` — full port playbook + asset inventory
- `docs/agent-docs/PERPLEXITY_MCP_SETUP.md` — tokenless mode docs

### Memory entries (auto-loaded by Claude when relevant)
- `~/.claude/projects/-home-justin-projects-CanonClaw/memory/MEMORY.md` — index (12 entries)
- `~/.claude/projects/-home-justin-projects-CanonClaw/memory/tdd_guard_strict_policy.md` — **PRIMARY JUSTIFICATION** for why `guardEnabled:false` is only temporary and why the advisory wrapper (`98f9c1f`) was explicitly rejected by the user. Read this before touching `config.json` or re-enabling the guard.
- `.../facts_ledger_workflow.md`, `ash_push_policy.md`, `ash_baseline_docs.md` — facts + git policy + baseline docs
- `.../wsl2_dual_dev_environment.md`, `wsl2_path_setup.md`, `wsl2_port_remedies.md`, `wsl2_claude_launcher.md` — WSL setup context
- `.../justin_collaboration_style.md` — argue-then-choose, evidence-first, cross-env parity

### Memory mirrors (Windows side, kept in sync)
- `C:\Users\Justin Poli\.claude\projects\C--PROJECTS-Loom-Dev-CanonClaw\memory\` — same 12 entries

---

## §5 — Environment context (what you're running in)

### claude-auto-retry watcher

This session is wrapped in tmux by `claude-auto-retry`:

- Launched via `cgc` shell function (PowerShell `$PROFILE` and WSL `~/.zshrc`) → `wsl --cd ~/projects/CanonClaw zsh -ic claude`
- The `claude()` zsh function (in `~/.zshrc` lines 35-46) forwards to `node /usr/lib/node_modules/claude-auto-retry/src/launcher.js`
- Launcher creates/attaches to a tmux session, spawns Claude in a pane, starts a background monitor (`monitor.js`) that polls `tmux capture-pane` every 5s
- On rate-limit detection ("5-hour limit reached - resets ...") the monitor parses the reset time, waits `reset + 60s margin`, verifies `claude` is the foreground process via `tmux display-message`, then sends `tmux send-keys "continue"`
- **Survives:** SSH disconnect, terminal close, laptop sleep — tmux keeps the pane and the monitor alive
- **Status / logs:** `claude-auto-retry status` (monitor health) · `claude-auto-retry logs` (real-time tail) · log files in `~/.claude-auto-retry/logs/YYYY-MM-DD.log` (rotate daily, 7-day retention)
- **Mouse scroll:** active via `~/.tmux.conf` `set -g mouse on` (also: 100K scrollback, vi keys in copy mode, true-color). To enter copy mode: prefix-`[` or just scroll the wheel.
- **If the monitor lies:** the tool reverifies foreground process before sending keys, so it won't accidentally type into vim/bash/etc.
- See `docs/agent-docs/Claude-AutoRetry-Implementation-Report.md` for the full architecture (sections 1-5).

### MCP servers in this session

Configured in `~/.claude.json` (user scope) and the project `.claude/settings.json` (project scope):

| Server | Scope | Config | Tools available |
|---|---|---|---|
| `perplexity` | user (`~/.claude.json`) | `npx -y perplexity-web-api-mcp` (tokenless) | `perplexity_search` (links + snippets), `perplexity_ask` (AI answer with citations). Research/Reason modes need tokens; see `docs/agent-docs/PERPLEXITY_MCP_SETUP.md`. |
| `typescript` | project (`.claude/settings.json`) | `node_modules/.bin/typescript-mcp` (Linux path; was `.exe` on Windows) | TS symbol navigation, definitions, diagnostics, references, type queries, refactors |
| `tree-sitter` | project (`.claude/settings.local.json` — original Windows perms) | needs Linux equivalent if you use it: `.venv/bin/python -m mcp_server_tree_sitter` (venv already created) | AST inspection across the codebase |
| `playwright` | project | unchanged from Windows; works via `bunx playwright` | Browser automation for E2E (not needed for Phase 5) |

**Trigger when to use Perplexity:** library/API decisions, CVE lookups, recent toolchain changes, anything where training data may be stale. The Phase 5 plan mandates Perplexity calls before lib selection (per `AGENT_START_BUNDLE_BASELINE.md` Rule 8). Both perplexity calls for this phase were ALREADY made in the prior session and recorded in `SESSION_RESUME_PRIMER.md` §"Phase 5 in-flight state":
- ESLint custom-rule authoring → confirmed: legacy `.eslintrc.cjs` + `Linter.defineRule` still works in ESLint 10.x; `eslint-plugin-jest` is wrong (we target `bun:test`).
- contextlint npm publication → unconfirmed → **inline Markdown section checker fallback** is the path.

### Layer 3 hooks active (in `.claude/settings.json`)

These fire on tool calls in your session. If something seems blocked, this is why:

- **PreToolUse `.*`:** `bash .claude/hooks/protect-facts.sh` — blocks any Write/Edit/MultiEdit/NotebookEdit to `.facts` or `.facts.staging`, plus Bash redirects (`>>`, `tee`, `sed -i`, `awk`, `cp`, `mv`, `dd`, `git mv/checkout/restore/switch`) and `git --no-verify`. Use `bun run facts:stage/promote/demote` instead.
- **PreToolUse Write|Edit|MultiEdit:** `bash .claude/hooks/tdd-guard-wrapper.sh` — strict TDD Guard. Currently has no test-state signal because `.claude/tdd-guard/data/config.json = {"guardEnabled":false}` (intentional during the shim build). After shim ships, re-enable and tdd-guard will see real test state.
- **PostToolUse Write|Edit|MultiEdit|NotebookEdit:** runs `facts:check` if `.facts*` touched, runs `test-quality-lint` if a `tests/**/*.test.ts` touched.
- **Stop:** throttled `facts:check + facts:tests` with `SKIP_STOP_HOOK=1` bypass for autonomous loops.

---

## §6 — Non-negotiable invariants

A. `.facts` is authoritative ledger. Never touch directly. Use `facts:stage/promote/demote`. Never blanket `facts check` — always scope (`--section`/`--tags`/`<id>`).

B. **Never `git push`** without explicit user authorization (per `[[ash_push_policy]]`). Commits are fine; pushes are not, ever.

C. **Never `git add -A` / `git add .`** — explicit file lists per task.

D. **Never `--no-verify`** on commits. If a hook fails, fix the root cause.

E. **One phase = one commit.** Hotfixes for completed phases are committed as `fix(tier5-phase-N): ...`.

F. **Strict TDD Guard** for agent-authored work. Never re-introduce the advisory wrapper (`98f9c1f` was reverted by `e99047e` after explicit user direction; see `[[tdd_guard_strict_policy]]`).

G. **Co-Authored-By line** uses current session model per project CLAUDE.md (this session: `Claude Opus 4.7 <noreply@anthropic.com>` if unchanged).

H. **Don't touch master-org docs** without a separate workflow: `AGENT_START_BUNDLE_BASELINE.md`, `SESSION_RESUME_PRIMER_BASELINE.md`, `PROJECT_ORGANIZATION_CHECKPOINT.md`, `FACTS_SCHEMA_BASELINE.md`. (None exist in repo currently but policy stands.)

---

## §7 — First actions for this session (in order)

1. **Run the verification gate (§1).** Paste the four command outputs.
2. **Read `SESSION_RESUME_PRIMER.md`.** Confirms state matches gate.
3. **Acknowledge the TL;DR understanding** in one short message: "I see HEAD at e99047e, 42/1, guardEnabled false; resuming with shim subphase."
4. **Build the shim** per §3.1 — strict per-test TDD, single commit `feat(tier5-tdd-guard): bun:test reporter integration`. The `guardEnabled:false` flag means tdd-guard won't block your writes during this build; do NOT toggle it true mid-build.
5. **After shim commit:** re-enable `guardEnabled:true`, run `bun run tdd-guard:report` once to populate fresh state, verify `cat .claude/tdd-guard/data/test.json | jq '.reason'` returns `"passed"` or `"failed"` (depending on the existing eslint-rules RED).
6. **Resume Phase 5** per §3.2. The first thing to do is take the existing in-flight RED in `tests/scripts/eslint-rules.test.ts` from RED → GREEN by implementing the rule body in `scripts/eslint-rules/no-trivial-literal-expect.cjs`.
7. **Stop and verify** at every Phase 5 sub-deliverable. `bun test ... | tail -3` after each rule, `bun run spec:lint && bun run test-quality:lint` before the commit.

---

## §8 — If something goes sideways

- **CWD shows `/mnt/c/...`:** exit, re-launch with `cgc` (PowerShell or zsh). See `[[wsl2_claude_launcher]]`.
- **`bun: command not found` in spawnSync subprocess:** the `/usr/local/bin/bun` symlink should fix it. See `[[wsl2_path_setup]]`.
- **CRLF noise in `git status`:** see `[[wsl2_port_remedies]]` issue #1.
- **TDD Guard blocks even single-test additions:** check `.claude/tdd-guard/data/config.json` — should be false until the shim is wired. If it's true and you haven't built the shim, that's the bug.
- **MCP server failed to connect on first probe:** first `npx -y ...` is downloading. Re-issue the call; it'll work.
- **You think a memory says X but the code says Y:** trust the code, then update the memory. Memories decay; code is current.
- **Rate limit hit mid-work:** do nothing. `claude-auto-retry` will send `continue` automatically after the reset window. Check progress in another window with `claude-auto-retry logs` or `tmux attach`.

---

## §9 — Author's note (handoff signature)

This prompt was authored 2026-05-28 by Claude Opus 4.7 at the end of a long session that:
- completed Phases 0-4 commits
- discovered the tdd-guard/bun:test gap
- explored the advisory-wrapper detour and reverted it on user direction
- ported the entire project to WSL2 (`/home/justin/projects/CanonClaw`) with all 5 branches + Phase 5 in-flight state intact
- wired `cgc` launchers + tmux mouse scrolling + user-level CLAUDE.md
- left Phase 5 paused at exactly the spot §3.2 describes

The bun:test reporter shim is the single unblocking action. Once it's in, the rest of Phase 5 is mechanical TDD against a known plan. The plan itself (`docs/superpowers/plans/2026-05-25-tier5-agent-integration-impl.md` §"Phase 5: Local Lint Scripts") has full file-by-file content for each script — you're filling in, not designing.

Go.
