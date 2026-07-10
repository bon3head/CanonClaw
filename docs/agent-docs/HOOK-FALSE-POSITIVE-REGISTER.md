# Hook False-Positive Register

Append-only log of hook denials that blocked LEGITIMATE operations, with evidence and fix candidates.
True positives do NOT belong here. Fixes to hooks are production changes — spec + red test first.

## FP-1 — protect-facts.sh:88 co-occurrence rule (6 hits, 2026-07-04 session) — **FIXED 2026-07-04**

> **Resolution:** red allow-case test added (`tests/tier5/hooks/protect-facts.test.ts`, watched red 13/1),
> then `echo`/`awk` removed from the line-88 verb list (their only mutation paths — redirects and tee — are
> covered by the target-anchored rules). Post-fix: **14 pass / 0 fail** including ALL deny-cases
> (no-circumvention proof), and the exact 6-hit command shape (`echo "---"` + read-only `.facts` grep)
> verified allowed live. Segment-scoping of the remaining verbs stays open as a hardening follow-up.

**Rule as written:** deny when BOTH match anywhere in the (normalized) command string, independently:
- verb regex: `(tee|echo|awk|cp|mv|dd|python|python3|node|perl)` followed by whitespace
- path regex: `\.(facts|facts\.staging)` with word boundary

No check that the verb's *target or output* is the protected file. Result: any compound command that
`echo`es a separator AND mentions `.facts` read-only is denied.

**Session evidence (all read-only, all denied with "mutation verb against .facts/.facts.staging"):**
| # | Command shape | Verb hit | .facts context |
|---|---|---|---|
| 1 | `ls -la .facts .facts.staging; echo "---"; grep -in "…" .facts \| head` | `echo "---"` | ls args + grep source |
| 2 | `grep "command:" .facts \| sed … \| awk '{…}' \| sort \| uniq -c` | `awk` (pipe FILTER of grep output) | grep source |
| 3 | `grep … package.json; echo "---"; grep "command: cd" .facts \| sort \| uniq` | `echo "---"` | grep source |
| 4 | `grep bundle_hash tests/…; echo "---"; grep "readFileSync.*\.facts" scripts/` | `echo "---"` | regex literal |
| 5 | `cat >> docs/CONTEXT.md <<EOF…EOF; git status -- … ; echo …; git log -1` (with `.facts.staging` pathspec) | `echo` | git pathspec |
| 6 | `git status --short -- …; echo "---"; git diff --stat -- .facts.staging; …` | `echo` | git pathspec (diff is read-only) |

**Impact:** agents are pushed away from the ledger — the file the whole Tier-5 system says to consult.
Reads of `.facts` had to be routed through the Read tool or stripped-down single greps by trial and error.

**Fix candidate (no protection loss — spec-ready):**
1. **Drop `echo` and `awk` from line 88's verb list.** Neither can mutate a file except via redirect or
   `tee` — and redirects to `.facts*` are already caught by the target-anchored universal redirect rule
   (line 77), `tee` by its own listing. (GNU `awk -i inplace` edge: keep a specific
   `awk[[:space:]]+.*-i[[:space:]]*inplace` + path check if desired.)
2. **Segment-scope the remainder:** for `tee|cp|mv|dd|python|python3|node|perl`, require the protected
   path to appear in the SAME simple-command segment as the verb (split `NORM` on `;`, `&&`, `||`, `|`)
   rather than anywhere in the compound command.
3. Red tests: deny-cases (`cp x .facts`, `echo y >> .facts`, `tee .facts.staging`) must still deny;
   allow-cases (rows 1–6 above verbatim) must pass.

**Workaround until fixed (agent discipline):** never combine `echo`/separator noise with a `.facts`
mention in one Bash call; prefer the Read tool for `.facts*` content; keep `.facts` greps single-purpose.

## FP-2 — tdd-guard-wrapper.sh deny output is not harness-parseable (every deny, 2026-07-04) — **FIXED 2026-07-04**

> **Resolution + root cause:** tdd-guard's CLI itself emits clean one-line JSON (`dist/cli/tdd-guard.js:34`);
> the corruption is stdout leakage from the model-judge child process landing ahead of it. Wrapper now
> captures guard stdout, emits ONLY the last JSON-object line, and fail-closed denies (official
> `hookSpecificOutput` shape, reason attached) if non-empty output has no parseable decision. Test seam
> `TDD_GUARD_ENTRY_OVERRIDE` + red-first test in `tests/tier5/hooks/tdd-guard-wrapper.test.ts` (1/1 green).
> Verdict logic untouched. Companion setting change (operator-authorized 2026-07-04): `ignorePatterns` =
> upstream defaults + `**/.claude/hooks/**` in `.claude/tdd-guard/data/config.json` — the model judge cannot
> map `.sh`→bun-test linkage (denied a legitimate green-phase write twice against fresh red state); hook
> scripts remain covered by their own red-first bun suite. `guardEnabled` stays `true`; judge unchanged for
> all TS/JS/py code. Also codified: refresh guard state via `bun run tdd-guard:report <scoped path>` at each
> red/green transition so verdicts never run against stale `test.json`.

Not a false positive in the DECISION (all its blocks this session were correct policy) but in the
REPORTING: tdd-guard emits prose to stdout, so the harness surfaces
`Error during validation: JSON Parse error: Unexpected identifier "There"` and the actual reason is
swallowed. Contrast `protect-facts.sh:31-41`, which emits the documented
`hookSpecificOutput.permissionDecision` JSON shape.

**Fix candidate:** wrapper captures tdd-guard's stdout/exit and re-emits it wrapped in the official JSON
deny shape (reason = captured text). Do NOT relax the guard itself (`tdd_guard_strict_policy`).

## FP-3 — TDD-guard judge crashes surfaced as JSON-parse denials (post-compact window, 2026-07-04) — **FIXED 2026-07-04**

> **Resolution + root cause:** `Error during validation: JSON Parse error: Unexpected identifier "There"` is
> NOT the FP-2 wrapper defect (live repro proved wrapper stdout is one clean JSON line, exit 0, empty stderr).
> It is tdd-guard `validation/validator.js:16`'s catch-all: the judge MODEL (upstream default
> `claude-sonnet-4-0`, a year old) answered the verdict prompt in prose, `parseModelResponse` threw, and the
> guard failed closed with the error text as the block reason. Intermittent → became a crash-loop (3 consecutive
> denials incl. a trivial import-line edit). Fix in the wrapper (guard-ignored path, red-first where possible):
> (1) payload captured for replay + ONE bounded retry only when `.reason` starts with the reserved failure
> strings `Error during validation:` / `No response from model` (`validator.js:14-16`) — real verdicts are never
> retried, a second crash surfaces as the deny (fail-closed); (2) judge pinned
> `TDD_GUARD_MODEL_VERSION=claude-sonnet-5` (operator-overridable env). Since the fix the judge has returned
> coherent real verdicts on every call (multiple correct over-implementation denials observed).
> `tests/tier5/hooks/tdd-guard-wrapper.test.ts` 2/2; the retry test's red-watch was compromised (the crash-loop
> itself blocked the prerequisite import edit) — deviation recorded here, behavior pinned by the test.
> Candidate upstream issue: validator has no retry and swallows the raw model text (dispatch atom R2c).

## FP-4 — protect-facts.sh:77 redirect rule matches `->` arrow in a quoted commit message (1 hit, 2026-07-08) — FIXED 2026-07-10

> **FIXED red-first (Fable):** allow-case test added to `tests/tier5/hooks/protect-facts.test.ts`
> ("allows arrow-in-quoted-text mentioning .facts") — watched fail 15/1 against the old rule, then
> the minimal fix candidate below applied verbatim (`(^|[^-])>+…`): 16/16 green, all deny-cases
> still deny (`>> .facts`, `bash -c` wrapper, tee, sed -i, git-mutation). tdd-guard report primed
> at both red and green. Residual known-limit: regex-on-unparsed-string remains heuristic
> (quoted real redirects, heredocs, `$VAR` targets) — tokenizer/segment-scoping stays the
> long-term candidate per FP-1 §fix-candidate item 2.

**Rule as written (line 77, "Universal redirect catch"):**
`>+[[:space:]]*[\"\']?[^[:space:]\"\']*\.(facts|facts\.staging|facts\.evidence)([[:space:]]|$|[\"\'])`
matches anywhere in the normalized command. It cannot tell a shell redirect operator from a `>`
that is *inside a quoted string argument*.

**Session evidence (legit op, denied "redirect to .facts/.facts.staging detected"):**
A single `git add .facts … && git commit` where the commit message was built inline with
`printf '...staging -> .facts + evidence...' > "$MSG"`. The redirect (`> "$MSG"`) targeted the
message file, NOT `.facts` — but the message *text* `-> .facts` supplied a `>` (from `->`),
a space, then `.facts`, satisfying the regex. The actual git operations (`git add`, `git commit -F`)
are not blocked by any rule in this hook; only the incidental arrow-in-message tripped it.

**Impact:** any Bash command whose text contains the substring `> .facts` (or `->.facts`,
`-> .facts.staging`, etc.) — including commit messages, echoed docs, or heredocs describing the
promote flow — is denied even when no redirect touches the ledger.

**Fix candidate (spec + red test first):** the redirect rule should only fire on a redirect
*operator*, i.e. require the `>` to be preceded by start-of-segment / whitespace / a fd digit and
NOT be part of `->`. Minimal: exclude a preceding `-` (`(^|[^-])>+…`). Better: tokenize/segment-scope
as in FP-1 §fix-candidate item 2 so quoted-string content is never scanned as shell syntax.
Deny-cases (`cmd > .facts`, `>> .facts.staging`) must still deny; allow-cases (message text
`staging -> .facts`) must pass.

**Workaround used (agent discipline, no substance change):** write the commit message via the Write
tool to a file, then `git commit -F <file>`; phrase prose as "staging into .facts" rather than
"staging -> .facts". The `->` was incidental phrasing, not the operation.

## Non-entries (true positives, recorded to prevent re-litigation)
- `hookify.block-tdd-bypass` denying Bash `cp` of a `.ts` into the tree — by design; git content-restore
  is the sanctioned recovery path for tracked bytes (used successfully for the mirror regression).
- TDD Guard rejecting multi-test writes, bulk `.skip` stubs, and red→`.skip` conversion — intentional
  strict policy; resolved via spec-embedded test handoff (see 2026-07-04 Phase-7 spec §Red-first).
- protect-facts denying `sed -i` on the HOOK FILE itself (replacement text mentioned `.facts`) and `mv` of a
  tmpdir fixture path ending in `.facts` — rule-shape true positives of the target-blind co-occurrence rules;
  sanctioned workarounds: Edit tool for hook edits, `bun -e` for fixture setup. Segment-scoping the rules to the
  verb's own command segment remains the open hardening follow-up (FP-1 §fix-candidate item 2).
- TDD-guard judge over-implementation denials (4× this window: sync-script branches, migration fail-closed
  throws, CLI guard branches, span-parse rework without a driving red test) — all procedurally correct; each
  denied branch was subsequently driven by its own red test. Working as designed.
