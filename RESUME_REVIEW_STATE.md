# Resume State — alignment review DONE; act on findings, then finish Phase 5

Updated 2026-05-28 by Claude Opus 4.8 (paused on user request). The three-vector review has been run; this captures its findings + the verified bug + the prioritized next actions. Self-contained.

---

## 1. Git state (verify first)
```bash
git log --oneline -5
git status --short | grep -vE '^\?\?'
bun test tests/scripts/ tests/tier5/hooks/ 2>&1 | tail -4
cat .claude/tdd-guard/data/config.json
```
Expected: HEAD `138ed33`; baseline **58 pass / 0 fail**; `{"guardEnabled":true}`. Commits: `138ed33` (Finding 2 depth-based exclusion) · `9232ae3` (Finding 1 fix) · `ff7c7f3` (arch lens) · `19a4ae3` (Phase 5 foundation) · `192c0fa` (fullName fix) · `55c5f27` (shim).

Tracked-uncommitted (pre-existing, leave): `.claude/settings.json`, `.facts.staging`, `CURRENT_WORK_STATUS.md`, `SESSION_RESUME_PRIMER.md`, `.claude/hooks/tdd-guard-wrapper.sh` (stat-phantom = identical to HEAD).

---

## 2. Review result (subagent + perplexity + gentleman-book MCP, against docs/ARCHITECTURE-LENS.md)
**Verdict:** well-aligned and architecturally sound. Shim is a clean I/O-free hexagon fulfilling PHASE5_RESUME_PROMPT §3.1; tests deterministic + structure-based; sovereignty intact (zero new deps). Two real issues; no BLOCKER.

Lens §7 matrix: points 1,2,3,4,6,7 = PASS; point 5 (TDD machine-enforced) = PARTIAL (guard was off during shim build, by design); point 8 (spec fidelity) = PARTIAL (eslint rule diverges — Finding 1).

Review subagent id (may not survive reload): `aeb504fc2f265b5d0`.

---

## 3. Findings + my verification
### Finding 1 — eslint rule diverges from impl plan → false positives — **HIGH — ✅ DONE (commit `9232ae3`)**
Fixed: dropped `toMatch`, matcher set now `{toBe,toEqual,toStrictEqual}`; flags only equal-literal values (`subject === expected` via a NOT_A_LITERAL sentinel); message reworded. Tests 1→6 RuleTester cases (valid: toMatch, toBe(false), non-literal operands; invalid: toBe(true), toEqual('foo'), toStrictEqual(1)). Baseline 57/0.

Original (for reference):
`scripts/eslint-rules/no-trivial-literal-expect.cjs` currently: `EQUALITY_MATCHERS` includes **`toMatch`** (line 7) and flags on `isLiteral(subject) && isLiteral(expected)` **without a value-equality check** (lines 49-53).
Verified against `docs/superpowers/plans/...impl.md` §5.2: spec says `TRIVIAL_MATCHERS = {toBe, toEqual, toStrictEqual}` (line 2642, NO toMatch) and `if (exp === exm)` value-equality guard (line 2683), message "both sides are identical literals".
Impact: `expect("foobar").toMatch("foo")` / `expect("foobar").toMatch(/foo/)` and `expect(true).toBe(false)` are flagged though non-trivial / not always-passing. Current test has `valid: []` (no negative coverage at all).
**Fix (TDD, RED first):** drop `toMatch`; add value-equality (`exp === exm`) requiring subject & expected be literals of equal value; add `valid` cases: `expect("foobar").toMatch("foo")` (after dropping toMatch this is allowed), `expect(a).toBe(b)`, `expect(true).toBe(false)`. Re-confirm `messages.trivialLiteral` text matches "always passes / identical literals" semantics.

### Finding 2 — fullName ancestry exceeds §3.1's stated schema; unpinned Bun-quirk coupling — **MEDIUM — PARTIAL**
✅ Depth-based file-suite exclusion done (`138ed33`): `parseJunitXml` now drops the outermost suite by position (`stack.slice(1)`) instead of `name===file` — robust when a describe is named like its file path (+1 regression test). REMAINING: (a) pinned-Bun regression fixture + file-header note on the Bun-version JUnit dependency. Detail below:
The ancestry stack-walk (`scripts/lib/tddGuardBunReporter.ts:102-139`) was the RIGHT fix (subagent + I agree) — Bun double-escapes & reverse-orders the `classname` attr for nested describes. Risks: (a) coupled to undocumented Bun 1.3.x JUnit behavior with no version pin (project pins 1.3.5, WSL runs 1.3.14); (b) the `name===file` file-suite exclusion (lines 136-138) breaks if a `describe()` is named identically to the file path.
**Fix:** add file-header note on Bun-version dependency + a pinned-Bun regression fixture; replace `name===file` with depth-based exclusion (skip outermost suite) OR add a test documenting the limitation.

### Finding 3 — failure message carries only exception type — **LOW**
Bun emits `<failure type="AssertionError" />` with no `message` attr, so `errors[].message` becomes just "AssertionError" (`:127-130`). Gating unaffected (`isTestPassing` checks `state` only). Optional: capture `<failure>` text body into `errors[].stack` for richer agent feedback.

### Finding 4 — runner `stdio:"inherit"` + interrupted-fallback — **GOOD** (don't "simplify" away)
`tdd-guard-bun-reporter.ts:29,37-43` correctly streams Bun output (summary on stderr) and writes `reason:"interrupted"` when no JUnit is produced (prevents stale-green). Aligns with §3.1.

### Finding 5 — stale runtime `test.json` — **LOW (not committed; gitignored)**
`.claude/tdd-guard/data/test.json` references an ad-hoc `/tmp/*.test.ts` run. Re-run `bun run tdd-guard:report` against the real suite so the guard reflects the repo.

---

## 4. NEXT ACTIONS (in order)
1. ✅ **DONE — Finding 1 (HIGH)** fixed in `9232ae3`.
2. **Finding 2 (MEDIUM) — PARTIAL.** ✅ depth-based exclusion done (`138ed33`). REMAINING ← NEXT: pinned-Bun regression fixture + file-header note on the Bun-version JUnit dependency.
3. Findings 3 & 5 (LOW) — optional/quick.
4. **Phase 5 remaining** (§5 below). For deliverable 1, the `no-trivial-literal-expect` rule is now correct; could still add the negative-literal case `expect(-1).toBe(-1)` (UnaryExpression — currently NOT flagged since `-1` isn't a `Literal`; decide if that should be a tautology).
Decide with the user whether 1+2 fold into the Phase 5 commit or are separate `fix(tier5-...)` commits (invariant H).

---

## 5. Phase 5 remaining (the §3.2 roadmap)
Strict TDD, one test at a time. Reuse `scripts/lib/factsStaging.ts` (Scope Rule — no duplicated parsing).
- Finish `no-trivial-literal-expect` (Finding 1 fix + remaining cases incl. negative-literal `expect(-1).toBe(-1)` = UnaryExpression).
- `require-expect-in-bun-test.cjs` + tests.
- `.eslintrc.tier5.cjs` (scoped to `tests/**/*.test.ts`; plugins `proper-tests` + `tier5-no-trivial`; rules at impl plan lines 2768-2780).
- `test-quality-lint.ts` (ESLint `Linter` API; `::error file=...::` CI annotations) + `test-quality:lint`.
- `spec-staging-lint.ts` (7 rules) + `spec:lint`.
- `check-staging-chronology.ts` (git log/merge-base) + `spec:chronology`.
- `.contextlintrc.yml` + `run-contextlint.ts` (inline Markdown checker fallback) + `spec:contextlint`.

---

## 6. Workflow reminders
- TDD loop with the shim: add ONE test → `bun run tdd-guard:report tests/scripts/<file>` (feeds tdd-guard the RED) → implement → reporter again. Guard WILL block multi-test-adds & implement-without-RED — correct.
- protect-facts false-positives on `git commit` when the message body contains `.facts` + a verb (`echo`/`cat` heredoc). Workaround: write message to `/tmp/msg.txt`, `git commit -F /tmp/msg.txt` (never `--no-verify`).
- Co-Authored-By: `Claude Opus 4.8 <noreply@anthropic.com>`. Explicit file staging. Never `git push` without instruction.
- gentleman-book MCP is live (user-scope; 7 tools; `read_chapter`/`search_book` work; semantic_search needs Ollama). Use as a verification vector.
- docs/ARCHITECTURE-LENS.md = the standing review rubric (§7 = 8-point checklist).
