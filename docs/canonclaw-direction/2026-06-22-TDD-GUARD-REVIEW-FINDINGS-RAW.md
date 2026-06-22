# TDD-Guard Deterministic Layer — ZERO-TRUST REVIEW FINDINGS (RAW)

**Reviewer:** adversarial / zero-trust. **Date:** 2026-06-22. **Stack verified:** ast-grep 0.43.0
(`~/.local/bin/ast-grep`), Bun 1.3.14, Zod 4, `bun:test`. All probes run live; outputs embedded.
Baseline: `28 pass / 0 fail` on the 5 TDD test files.

---

## 1. VERDICT

**The gate is NOT sound — it has at least one confirmed false-ALLOW (the sacred-invariant
catastrophe).** The counter is blind to several *real, runnable `bun:test` definitions*
(`test.failing`, `test.if`, `test.skipIf`, `test.todoIf`, jest `xtest/fit/xit`, vitest
`test.for`), none of which are in `TEST_PATTERNS`. I proved end-to-end that
`tddPreCheck({oldContent:"", newContent: 5×test.failing(...)})` returns **`{"decision":"allow"}`**
— five new tests waved through in one edit. The runner-up is a fail-OPEN-by-omission: a large but
plausible test payload (~80 KB / ~1500 small tests) makes ast-grep's JSON output exceed Node's 1 MB
`spawnSync` default `maxBuffer`, so `countTestDefinitions` **throws** a `SystemError` (ENOBUFS) that
`tddPreCheck` does **not** catch (its catch only handles `SgUnavailableError`) — the module violates
its own "return a Verdict" contract and delegates fail-closed behavior to an unwritten wrapper.
Compounding both: the Zod contract that is supposed to "force compliance" is **dormant** — nothing on
the (future) runtime path calls `parsePreCheckInput`/`safeParsePreCheckInput`, and `tddPreCheck` takes
the raw, unvalidated interface. The worst finding is C1 (`test.failing` undercount → silent ALLOW).

---

## 2. FINDINGS TABLE (Critical → Minor)

| # | Pillar | file:line | Trigger | Severity | Fix (concrete) |
|---|--------|-----------|---------|----------|----------------|
| C1 | P3/P1/P4 | `tddTestCounter.ts:27-40` | Edit adds N tests via `test.failing(...)`, `test.if(...)`, `test.skipIf(...)`, `test.todoIf(...)`, `it.failing`, `test.for`, or jest `xtest/fit/xit/fdescribe` — all unlisted. Counter returns 0; `tddPreCheck` → **allow**. | **Critical** | Add patterns for every `bun:test`/jest/vitest variant (`.failing`,`.if`,`.skipIf`,`.todoIf`,`.runIf`,`.for`,`xtest`,`xit`,`fit`,etc.). Better: stop enumerating member-callees — match any callee whose *root identifier* ∈ {`test`,`it`} (e.g. ast-grep relational/`kind` pattern on `call_expression`), so unknown future variants count too. Add a fail-closed assertion that unknown `test.*`/`it.*` callees still count. |
| C2 | P2 | `tddTestCounter.ts:68-71` + `tddPreCheck.ts:29-39` | `newContent` ≈ ≥1500 small tests / ≥~80 KB → ast-grep JSON > 1 MB → `spawnSync` sets `res.error.code==="ENOBUFS"` (not ENOENT) → `throw res.error`. `tddPreCheck` catch handles only `SgUnavailableError`, so it **re-throws** (`tddPreCheck.ts:38`). No Verdict returned; fail-closed depends on unwritten wrapper. | **Critical** | (a) Pass `{ maxBuffer: 64*1024*1024 }` to `spawnSync`. (b) In `tddPreCheck`, make the catch **total**: any error that is not a clean result → `block` (fail-closed), never re-throw. Treat ENOBUFS / signal / nonzero-status explicitly as block. |
| C3 | P2/P3 | `tddTestCounter.ts:72-76` | Any ast-grep invocation that exits nonzero with **empty stdout while `res.error` is null** (genuine failure, e.g. a future internal sg error, or a per-pattern parse failure) is treated as no-match (`continue`) → contributes 0 → **undercount**. Code comment explicitly refuses to branch on `res.status`. | **Critical** | Branch on `res.status`: ast-grep emits `[]` (non-empty) on a clean no-match, so *empty stdout + nonzero status* is an anomaly → throw/`block`, not `continue`. Distinguish status 0/1 (ok) from ≥2 (sg error). |
| I1 | P5/P7 | `tddContracts.ts:31-39` vs `tddPreCheck.ts:21` | The "Zod forces compliance / single source of truth" claim is false on the runtime path: `tddPreCheck` accepts the hand-written `PreCheckInput` interface and runs **zero** Zod validation. `parsePreCheckInput`/`safeParsePreCheckInput` have **no callers** outside their own file + tests. Untrusted hook JSON would reach the logic unvalidated. | **Important** | Make `tddPreCheck` (or the wrapper that feeds it) call `parsePreCheckInput(raw)` first and `block` on `ZodError`. Delete the duplicate `PreCheckInput` interface in `tddPreCheck.ts:13` and import the `z.infer` type from `tddContracts.ts`. |
| I2 | P2/P5 | `tddContracts.ts:57-65` | `toPermissionDecision` has no `default`/exhaustiveness guard; returns **`undefined`** for out-of-contract input (proved: `('explode')→undefined`, `(undefined)→undefined`). Combined with I1 (no upstream validation), a malformed verdict yields `permissionDecision: undefined`, which a wired hook likely treats as non-blocking (fail-OPEN). | **Important** | Add `default: return "deny";` (fail-closed) + an `assertNever(decision)` exhaustiveness check, so an unmapped value blocks rather than emits `undefined`. |
| I3 | P3 | `hookify.block-tdd-bypass.local.md:5` | Denylist misses trivial **non-interpreter** bypasses NOT in the rule's "honest scope" note: `true > src/x.ts`, `: > src/x.ts`, any non-`echo/printf/awk/cat` command with `>`/`>>` to a source file; missing extensions `.mts/.cts/.mjs/.cjs`; case-sensitive (`.TS` evades); `sponge`, `ex/ed`, `gawk` is caught only incidentally. | **Important** | Documented as defense-in-depth, but the bare-redirect (`cmd > file.ext`) hole is broad. Match `(^|[|;&]|\s)\S+\s.*>>?\s*\S*\.(ext)` for ANY command, add `mts|cts|mjs|cjs`, and make ext matching case-insensitive (`(?i)`). Real fix remains a permissions allowlist (already stated). |
| M1 | P1/P7 | `tddRules.ts:41-53` | `stubOnlyAllowed` (and thus the `needs-human-review`→`ask` branch) is **dead on the runtime path** — only `oneNewTestOnly` is wired into `tddPreCheck`. The 3-state verdict / `ask` mapping can never fire from the actual pipeline. | **Minor** | Either wire stub-detection into `tddPreCheck` or document it as future/aspirational. Otherwise the "we escalate to human, not AI" guarantee is vacuous in practice. |
| M2 | P7 | `tddTestCounter.ts:23`, `tddRules.ts:8-9`, `tddPreCheck.ts:13` | Source-of-truth drift: `TddLang`, `Decision`, `Verdict`, `PreCheckInput` are each declared twice (hand-written union/interface in the logic modules **and** `z.infer` in `tddContracts.ts`). The "schemas are the single source of truth, cannot drift" comment is false; only `Verdict` has a drift guard test. | **Minor** | Define each type once in `tddContracts.ts` via `z.infer` and import it everywhere; delete the hand-written duplicates. Add drift tests for `TddLang`/`PreCheckInput` too. |
| M3 | P6 | `tests/scripts/tdd*.test.ts` | No test covers the actual bypass classes: `test.failing` undercount (C1), ENOBUFS/large-file (C2), genuine-error-vs-no-match (C3), Zod-on-runtime-path (I1), or `toPermissionDecision` totality (I2). "Very large file" / failure paths from P4/P2 are unexercised. | **Minor** | Add red-first tests for each Critical above; assert `block` (or throw→block) for large input and for variant-call test additions. |

---

## 3. EVIDENCE (per Critical / Important)

**C1 — `test.failing` (and friends) → silent ALLOW.** I confirmed at runtime that `bun:test`
exposes these as callable test-registering methods:
`test.* variants: {"skip":"function","only":"function","todo":"function","each":"function","failing":"function","if":"function","skipIf":"function","todoIf":"function","concurrent":"function"}`.
None of `failing/if/skipIf/todoIf` are in `TEST_PATTERNS` (`tddTestCounter.ts:27-40`). End-to-end:
`countTestDefinitions(5×"test.failing(...)","ts") → 0`; and
`tddPreCheck({oldContent:"", newContent: 5×test.failing}) → {"decision":"allow","reason":"no net-new test (refactor/removal)"}`.
Mixed payload (1 visible `test` + 3 hidden `test.failing`) → `{"decision":"allow","reason":"single new test"}`.
`test.if`, `test.skipIf`, `test.concurrent.each` likewise count 0. This is a direct violation of the
sacred invariant: real new tests are added and the gate allows.

**C2 — maxBuffer ENOBUFS throw, not fail-closed.** With `n` `test(...)` blocks, ast-grep's
`--json=compact` is extremely verbose (n=1000 → ~798 KB stdout from ~51 KB input, ~18× amplification).
At **n≈1500 (~80 KB input)** output crosses 1 MB and `spawnSync` returns
`error.code="ENOBUFS" errno=-105, status=null, signal=SIGTERM, stdout=truncated 1.46 MB (malformed)`.
`tddTestCounter.ts:68-70`: `res.error` is set, code≠ENOENT → `throw res.error` (plain `SystemError`).
`tddPreCheck.ts:29-39`: catch matches only `instanceof SgUnavailableError`; everything else hits
`throw err` (line 38). So `tddPreCheck` throws instead of returning a Verdict. The module's own
docstring promises a Verdict and "fail-closed"; here it does neither. Largest current repo test file
is ~20 KB (4× headroom), but the input is a *proposed edit's `newContent`*, and an adversary can
deliberately inflate it to force the throw. Fail-closed therefore rests entirely on wrapper code that
does not yet exist.

**C3 — status-blind no-match conflation.** `tddTestCounter.ts:72-76` deliberately ignores
`res.status`. Probe: a child exiting nonzero with empty stdout and `res.error===undefined` (e.g.
`false`) yields `status=1, stdout="", error=undefined`; the loop treats it as no-match (`continue`)
and contributes 0. ast-grep's *clean* no-match emits `[]` (non-empty), so empty-stdout-with-nonzero-exit
from sg would be a *genuine* error — yet it is swallowed as 0 (undercount). Invalid-lang reproduces the
shape (`exit=2, stdout=[], stderr="...is not supported"`); it's currently unreachable only because
`TddLang` typing constrains `-l`, and that typing is itself unenforced at runtime (see I1).

**I1 — dormant Zod contract.** `grep` across `scripts/` and `.claude/` for
`parsePreCheckInput|safeParsePreCheckInput|toPermissionDecision|countTestDefinitions|tddPreCheck`
finds **no runtime caller** outside `scripts/lib/` and `tests/`. `tddPreCheck(input: PreCheckInput,...)`
uses the hand-written interface (`tddPreCheck.ts:13`), not the schema. So the T5 claim ("any payload
entering the deterministic logic is runtime-validated first") is unmet: validation is defined, not
wired. The schema itself is *correct* (extra keys stripped per Zod 4 default; `isTestFile:"false"`/`0`
rejected; `lang:"TS"` rejected; missing `isTestFile` rejected) — the defect is that it's never invoked.

**I2 — `toPermissionDecision` non-total at runtime.** No `default` (`tddContracts.ts:58-64`). Probe:
`('explode')→undefined`, `(undefined)→undefined`. With I1 (no validation upstream), a malformed
`decision` reaches this and emits `permissionDecision: undefined`. Under Claude Code's PreToolUse
contract (deny>ask>allow), a missing/undefined decision is not a deny → effectively fail-open. TS
exhaustiveness protects only the typed call sites.

**I3 — denylist evasions (proved via Python `re`).** Blocked=True/unblocked=False:
`true > src/evil.ts → False`, `: > src/evil.ts → False`, `echo x > src/a.mts → False`,
`echo x > src/a.cjs → False`, `echo x > src/A.TS → False`, `cmd | sponge src/a.ts → False`,
`ex -sc ... src/a.ts → False`. (Interpreter writes `python3 -c`/`node -e` are honestly disclaimed.)
The bare-redirect class (`<anything> > file.ext`) is the notable gap not covered by the rule's own
scope note. ReDoS: **disproved** — timing is linear (50 KB input → 2–4 ms; no catastrophic
backtracking).

---

## 4. NON-ISSUES / DISPROVED SUSPICIONS

- **ReDoS on the denylist:** disproved. 1 K→50 K char inputs run in 0.05→3.6 ms, linear. Python `re`
  shows no exponential backtracking on the alternations.
- **Lone-surrogate / invalid-UTF-8 from a JS string:** disproved as a bypass. A `\uD800` in
  `newContent` is sanitized to U+FFFD when `spawnSync` re-encodes to UTF-8, so the stream stays valid
  and counting is correct (5×test with embedded surrogate still counts 5). The "stream did not contain
  valid UTF-8" error path exists for ast-grep but is **unreachable** via the `string` API
  (`oldContent`/`newContent` are typed `string`; JS strings can't emit invalid UTF-8 bytes downstream).
- **byteOffset dedup collapsing distinct tests:** disproved. `test`+`test.skip` → 2, three crammed on
  one line → 3, `test.each` → 1, `test.only`+`it.todo` → 2. The C1-noted "byteOffset not line" dedup is
  correct and does NOT under-count distinct tests.
- **No-match handled as error:** disproved. ast-grep no-match emits `[]` (exit 1); `JSON.parse("[]")`
  → empty array → 0 added. Correct.
- **`JSON.parse` try/catch `continue` as a runtime undercount:** mostly disproved for *normal* inputs
  (sg emits valid JSON or `[]`), BUT it is the same swallow-path as C2/C3 if sg ever emits truncated
  JSON with `res.error` unset — folded into C2/C3 rather than rated separately.
- **`oneNewTestOnly` delta math:** correct. delta>1→block; delta∈{1,0,negative}→allow. Removal/refactor
  (`2→1`, `2→2`) allowed as designed; `0→1` first test allowed.
- **Zod extra-key injection / prototype poisoning:** disproved. Zod 4 strips unknown keys; output
  `data` contains only the 4 declared keys; no coercion of `isTestFile`/`lang`.

---

## 5. COVERAGE NOTE (pillars exercised)

- **P1 Correctness:** ✅ exercised. Verified count→rule→decision for single/double/crammed/each/nested/
  template/empty inputs; delta math at all boundaries. Found C1, C3, M1.
- **P2 Fail-closed / error handling:** ✅ exercised live. Probed ENOENT (throws SgUnavailableError →
  block, correct), ENOBUFS (C2), ETIMEDOUT (re-thrown, same defect as C2), nonzero-exit-empty-stdout
  (C3), invalid-lang/parse-error output channels.
- **P3 Bypass / security:** ✅ exercised. Drove the counter to undercount via `test.failing`/`test.if`/
  `test.skipIf` (C1); enumerated denylist evasions incl. bare redirect (I3). No arg-injection vector
  found (patterns are constant; lang is positional, type-narrowed).
- **P4 Edge cases:** ✅ exercised. empty file (0), describe-only (0), `test.each`→1, two/three on one
  line→2/3, tsx/jsx (I2 test passes), very large file (C2 — fails), CRLF/non-ASCII via surrogate probe
  (non-issue), removal/refactor delta≤0 (allow, correct).
- **P5 Zod contract integrity:** ✅ exercised. Confirmed schema is correct but **dormant** (I1);
  `toPermissionDecision` non-total at runtime (I2); parse vs safeParse both present but uncalled;
  extra-key strip behavior verified.
- **P6 Test quality:** ✅ assessed all 28 tests. They assert real behavior (no tautologies; failure
  paths for SgUnavailable + invalid Zod covered), but miss every Critical bypass class (M3).
- **P7 Maintainability:** ✅ assessed. Source-of-truth drift across 3 files (M2); "single source of
  truth" comment is inaccurate; dead `stubOnlyAllowed` path (M1).

**Probe artifacts:** all ad-hoc probe scripts were run from `/tmp` and deleted after use. No project
files modified except this report.
