# ASH Phase 3 Plan — Context Ingestion of Gemini's AST Lab + Architectural Correction

**Status:** APPROVED. Ready for execution.
**Branch:** `stage3-hub-manager` (not pushed).
**Date:** 2026-05-22.
**Approved by:** user, with 3 resolved decisions (see bottom).

> **Resume note for next session after `/clear`:**
> 1. Read this file in full.
> 2. Read `SESSION_RESUME_PRIMER.md` (operational state — hooks, statusline, untracked files).
> 3. Read `CURRENT_WORK_STATUS.md` (Phase 2 closure summary).
> 4. Begin at "Step 1" below.

---

## Context

Phase 2 (bash AST parser) closed last session: backend `src/ash-core/safety/bash-parser/{bashParser,parse-result,security-extract,index}.ts` is built, tested (25/25 parser tests, 332/333 ASH suite), facts at `@implemented`. While Claude was rate-limited, the user worked with Gemini to build an **AST Laboratory** in the frontend (`stack/ai-hub-manager/frontend/`) — a side-by-side WASM-oracle-vs-pure-TS-port benchmark + drift-engine + Intelligence Verdict. The lab is visible in the AST-LAB tab of the hub manager UI and (per screenshot) currently reports `EXACT_CLONE` / `FIDELITY: PERFECT` on small inputs.

Gemini also wrote `GEMINI_TEST_FINDINGS.md` proposing three **"fast-path regex" optimizations** to inject into `bashParser.ts`: `BARE_VAR_UNSAFE_RE`, `PROC_ENVIRON_RE`, `STDBUF_LONG_RE`.

This plan ingests that work, corrects an architectural mistake in Gemini's proposal, and lays out the right Phase 3 sequence.

---

## Findings (positive and negative)

### POSITIVE — what Gemini built that we should keep

1. **AST Lab is genuinely valuable as a fidelity quality-gate.** The Stable-Key diff (`type:start:end:textHash`) + virtual scroller + 50k-node budget + 500ms watchdog + Intelligence Verdict (`EXACT_CLONE` / `OPTIMIZED_CLONE` / `REGRESSION` / `UNSAFE_OPTIMIZATION`) is a much better dev workbench than backend `bun test` for visual debugging. **Worth preserving and using during Phase 3.**

2. **100-iteration micro-benchmark** correctly bypasses browser timer quantization (`performance.now()` resolution = 100µs–1ms in modern browsers). 6-decimal-precision averaging is the right move for sub-ms work. **Sound methodology.**

3. **The screenshot proves small-input fidelity** (29 nodes, `# Enter bash script here\nif [ "$1" == "test" ]; then\n  echo "Success"\nfi`): EXACT_CLONE, FIDELITY_LOCKED, ORACLE/PORT both 0.0000ms (below timer floor — fine, the lab is honest about that with 29M nodes/ms ÷-by-zero placeholder values).

### NEGATIVE — architectural misalignments to correct

1. **CRITICAL: Gemini's 3 "parser optimizations" don't belong in `bashParser.ts`.**
   In CC's `ast.ts` (blob `fc2eca88`, the source of truth, was deleted from working tree post-commit-513cd18 but recovered via `git cat-file -p fc2eca88`):
   - `BARE_VAR_UNSAFE_RE` (line 110) — used at line 1991 inside `parseForSecurityFromAst` (which we ALREADY ported as `extractSimpleCommands` in `security-extract.ts`) AND inside `checkSemantics`.
   - `PROC_ENVIRON_RE` (line 2197) — used at line 1770 in `extractSafeCatHeredoc` (already ported) and inside `checkSemantics`.
   - `STDBUF_LONG_RE` (line 115) — used at line 2362 inside `checkSemantics`.

   **CC keeps the parser pure (syntax tree only) and reserves all security/semantic regex checks for `checkSemantics`** (`ast.ts` line 2213 → end). Injecting these into the parser would diverge from upstream and violate the verbatim-port discipline that Phase 2 committed to.

2. **Parallel codebase risk.** `src/ash-core/safety/bash-parser/bashParser.ts` (backend) and `stack/ai-hub-manager/frontend/src/workers/bashParser.ts` (frontend, what the lab benchmarks) are meant to be byte-identical mirrors. If they drift, the lab stops being a valid proxy for the backend. **Unverified — needs a diff check.**

3. **Memory-hardening (Uint8Array lexer) is premature.** The current lexer keeps `src: string` (JS UTF-16) and lazily builds a `Uint32Array` byte-offset table only when non-ASCII is encountered (`bashParser.ts:166-194`). Rewriting to a TextEncoder→Uint8Array path:
   - Breaks byte-identical port from CC.
   - x3 throughput claim is plausible for cache locality but unverified.
   - Adds an encoding pass on every parse (TextEncoder allocation cost).
   - Does NOT help correctness, only speed — and we have no production hotspot yet.
   - **Verdict: defer indefinitely. Optimize when something actually demands it.**

4. **`GEMINI_TEST_FINDINGS.md` Section 2.1 fact metrics are wrong-ish.** Claims 182 facts / 51% implicit completion. The `.facts` file as of Phase 2 closure has 93 `@implemented` and 82 `@spec` — Gemini's numbers are accurate, but "implicit completion %" overstates progress: facts include the entire compendium roadmap (memory stack, vault, hub manager, etc.) not just safety/parser work. 51% is a top-line health number, not a Phase-3 progress signal.

### NEUTRAL — observations

- **Stop hook + PreCompact hook fixes from last turn are uncommitted.** Stop is now a drain-and-exit no-op; PreCompact emits only `systemMessage`. Both have been written but not yet smoke-tested in CC runtime. The user-facing "Stop hook error: Hook JSON output validation failed" banner should disappear on next turn end if the fix is correct.
- **Orphan files** unchanged from last session: `C:PROJECTS...security-extract.ts` (botched Windows-path redirect), several `src/ash-core/ko/* - Copy.md` duplicates, untracked docs. Not blocking; tag for cleanup later.

---

## How this alters the Phase 3 plan

**Original three candidates** (from `CURRENT_WORK_STATUS.md`):
1. Wire `extractSimpleCommands` into `approval-gate.ts`.
2. Port `checkSemantics` from CC `ast.ts` lines 2060–end.
3. Investigate the pre-existing memory-zeroization GC-timing flake.

**Original ordering recommendation was 1 → 2 → 3.**

**New ordering after ingesting Gemini's work: 2 → 1 → 3.**

**Reason:** Gemini's three "optimizations" (`BARE_VAR_UNSAFE_RE`, `PROC_ENVIRON_RE`, `STDBUF_LONG_RE`) are exactly the regex constants that live inside `checkSemantics` in CC. Porting `checkSemantics` (Candidate 2) brings those three regexes into ASH in their *correct architectural home* — not duct-taped into the parser — and also brings `ZSH_DANGEROUS_BUILTINS`, `EVAL_LIKE_BUILTINS`, `SUBSCRIPT_EVAL_FLAGS`, `TEST_ARITH_CMP_OPS`, `BARE_SUBSCRIPT_NAME_BUILTINS`, `READ_DATA_FLAGS`, `NEWLINE_HASH_RE` — the full semantic safety layer. Then Candidate 1 (wire into `approval-gate.ts`) gets the COMPLETE security pipeline (`extractSimpleCommands` + `checkSemantics`), not a half-implementation.

---

## Recommended Phase 3 plan

### Step 1 — Parser mirror enforcement (backend canonical)
- Diff `src/ash-core/safety/bash-parser/bashParser.ts` against `stack/ai-hub-manager/frontend/src/workers/bashParser.ts`.
- If drift exists: overwrite the frontend file with the backend version (backend is canonical).
- **Add `tests/ash/safety/bash-parser/mirror.test.ts`** that reads both files, computes a SHA256 of each, and asserts equality. This makes drift a test failure, not a slow-discovered bug.
- `.facts` entry: `[implemented, safety, bash-parser]` "frontend lab worker is a byte-identical mirror of backend bashParser; mirror enforced by mirror.test.ts".

### Step 2 — Port `checkSemantics` (Candidate 2 promoted to first)
**First action:** `git checkout 513cd18 -- docs/claw-research/Claude-Code/` to restore the CC source tree to the working directory.
Then verbatim port from `docs/claw-research/Claude-Code/src/utils/bash/ast.ts` lines 2060–2679. Files:
- **New:** `src/ash-core/safety/bash-parser/check-semantics.ts` (~700 lines).
- **New tests:** `tests/ash/safety/bash-parser/check-semantics.test.ts` (target: ≥10 cases covering each regex + each builtin set).
- **Export from:** `src/ash-core/safety/bash-parser/index.ts` (add `checkSemantics`, `SemanticCheckResult`).
- **.facts entry:** `[spec, safety, bash-parser]` first, advance to `[implemented]` after green.

Verbatim-port discipline: every ported symbol tagged with CC line range. Constants (`ZSH_DANGEROUS_BUILTINS` line 2060, `EVAL_LIKE_BUILTINS` line 2086, `SUBSCRIPT_EVAL_FLAGS` line 2143, `TEST_ARITH_CMP_OPS` line 2169, `BARE_SUBSCRIPT_NAME_BUILTINS` line 2182, `READ_DATA_FLAGS` line 2189, `PROC_ENVIRON_RE` line 2197, `NEWLINE_HASH_RE` line 2204, `STDBUF_LONG_RE` line 115, `BARE_VAR_UNSAFE_RE` line 110) all inlined.

### Step 3 — Wire into `approval-gate.ts` behind `ASH_BASH_GATE` flag (Candidate 1, now second)
Read current decision flow, design integration:
- Check existing config pattern (`src/ash-core/config*` or env-var convention) before introducing the flag — match what's already there.
- Default `ASH_BASH_GATE=off` (flag-off path is the existing behavior, byte-identical).
- Flag-on path: run `parseShellCommand` (already exported) → `extractSimpleCommands` → `checkSemantics` on every command-string approval.
- Fail-closed: `kind: 'too-complex'` or `kind: 'parse-unavailable'` or any `SemanticCheckResult` failure ⇒ deny.
- Surface specific deny reason in the approval-gate response payload so the LLM/user can see why.
- New `.facts` entry: `[spec, safety, approval-gate]` describing the wire-up + flag semantics.
- Tests must cover BOTH flag states (`off` preserves existing behavior; `on` exercises new path).

### Step 4 — Lab fidelity stress-test (use Gemini's UI, validate Steps 2+3 didn't regress fidelity)
Pathological scripts to paste into the AST Lab:
- **50-deep nested if:** generate `(("if true; then ".repeat(50)) + "echo deep" + (" ; fi".repeat(50)))`.
- **Long pipeline:** `cat f | grep x | wc -l` repeated 500 times.
- **Heredoc with embedded substitution:** large `cat << EOF\n${seq}\nEOF` blocks.
- **Adversarial:** the test inputs we already empirically validated trigger abort in `tests/ash/safety/bash-parser/performance.test.ts` — paste those into the lab and confirm both engines abort cleanly with consistent verdicts.
- **Acceptance (fidelity-only):** lab overall verdict stays `EXACT_CLONE` on every script. Any `REGRESSION` (extra/missing/mismatched nodes, or `oracleErrors !== portErrors`) is a Phase-3 failure. **Speed verdict is advisory only** — the single-sample, non-counterbalanced 100-iter timing is not statistically valid as a gate (sub-millisecond inputs land below `performance.now()` resolution; one GC pause dominates the mean). The old `OPTIMIZED_CLONE` / `UNSAFE_OPTIMIZATION` promotions have been removed from `AstWorker.ts`; throughput now renders "—" when parse time falls below the 0.05ms timer noise floor.

### Step 5 — Memory-zeroization flake (Candidate 3, kept as-is, last)
GC-timing race in `tests/ash/vault/memory-zeroization.test.ts`. Not blocking. Address only if Steps 1–4 closed cleanly with time remaining.

### EXPLICITLY DEFERRED — do NOT do these
- **Do NOT inject `BARE_VAR_UNSAFE_RE` / `PROC_ENVIRON_RE` / `STDBUF_LONG_RE` into `bashParser.ts`.** They belong in `check-semantics.ts` per CC's architecture.
- **Do NOT rewrite the lexer to use `Uint8Array`.** Premature, breaks port discipline, unverified gain.
- **Do NOT commit hook/primer/plan changes from last turn.** User has not authorized commits since Phase 2 closure.

---

## Critical files to read before Step 3 (approval-gate wire-up)

- `src/ash-core/safety/approval-gate.ts` — current decision flow (need to map insertion point).
- `src/ash-core/safety/bash-parser/index.ts` — confirm current public surface.
- `tests/ash/safety/approval-gate.test.ts` (if exists) — testing pattern to match.

## Critical files to read before Step 2 (checkSemantics port)

- Recover CC source: `git checkout 513cd18 -- docs/claw-research/Claude-Code/` then read `docs/claw-research/Claude-Code/src/utils/bash/ast.ts` lines 2060–end. (Pre-recovery fallback: `git cat-file -p fc2eca88`.)
- `src/ash-core/safety/bash-parser/security-extract.ts` lines 1–50 — match the import/type pattern.
- `docs/ASH_MASTER_COMPENDIUM_v3.0.md` Module 26 — verify the semantic-check scope hasn't shifted since the original spec.

---

## Verification (end-to-end)

After Steps 1–3:
1. `mcp__typescript__get_diagnostics` on every new file → zero errors.
2. `bun test tests/ash/safety/bash-parser/` → all green, including new `check-semantics.test.ts`.
3. `bun test tests/ash` → 332+ pass / 1 pre-existing flake.
4. Lab visual check: paste at least 5 pathological scripts from Step 4 — every one stays `EXACT_CLONE`.
5. `.facts` advanced: at least 2 new `@implemented` entries (`check-semantics` + `approval-gate-wire-up`).
6. No `shell:true` introduced. No external npm imports in `check-semantics.ts` (same discipline as Phase 2).

---

## What I'm NOT touching in this plan

- Memory stack, vault, hub manager backend, frontend UI beyond the lab — out of scope.
- Frontend lab improvements — keep the lab as-is, use it as a verification tool only.
- Repo cleanup (orphan files, untracked docs) — separate housekeeping pass.
- Hooks / primer / statusline — already addressed last turn; unrelated.
- The 4 memory-stack `test_pipeline.py` dimension-mismatch failures Gemini flagged (1024 vs 2048) — that's a different subsystem.

---

## Resolved decisions (user-confirmed)

1. **Parser mirror policy:** Backend `src/ash-core/safety/bash-parser/bashParser.ts` is **canonical**. Frontend `stack/ai-hub-manager/frontend/src/workers/bashParser.ts` is a mirror — must stay byte-identical. **Add a drift-check script** (e.g., `scripts/check-parser-mirror.ts` or a `bun test` case in `tests/ash/safety/bash-parser/mirror.test.ts`) that diffs the two and fails CI on drift. Step 1 promoted from one-shot to recurring guarantee.

2. **CC source recovery:** **Re-checkout the full `Claude-Code/` tree** via `git checkout 513cd18 -- docs/claw-research/Claude-Code/`. ~200MB working-tree cost is acceptable for multi-day port ergonomics (grep, MCP, IDE navigation). Do this as the first action of Step 2.

3. **Approval-gate rollout:** **Feature flag** `ASH_BASH_GATE` (env-var or config-file driven; check existing config pattern in `src/ash-core/config*` before designing). Default `off` initially; flip per environment. New `.facts` entry must record both states (flag-off behavior preserved verbatim; flag-on behavior is new path).
