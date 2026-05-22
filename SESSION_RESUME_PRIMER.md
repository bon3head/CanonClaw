# SESSION RESUME PRIMER — ASH (Antonio Sovereign Harness)

**Created:** 2026-05-22, end-of-session after Phase 3 completion.
**Purpose:** Read this FIRST on the next session start. Supersedes any older primer.

---

## TL;DR — Status

**Phase 3 is COMPLETE.** All 5 plan steps + 2 emergent steps committed. Branch `stage3-hub-manager` is local-only (NOT pushed). Full backend ASH test suite is **392 pass / 0 fail** (first ever fully-green). Frontend vitest is **44/44**. Dev server boots clean, lab routes serve 200.

**The next concrete decision is yours, not Claude's:** push / PR / merge / discard the branch, and run a visual sanity-check at the `/lab` route. Claude cannot push without explicit instruction (project rule, encoded in CLAUDE.md and the original plan).

---

## What This Session Did

Approved plan executed: `docs/superpowers/plans/2026-05-22-phase3-ast-lab-ingestion.md`. Seven commits on top of Phase 2's `698ab84`:

| Commit | What | Notes |
|---|---|---|
| `34955ac` | Steps 1 + 1.5 + 1.6 — Mirror enforcement + speed-verdict honesty + deterministic optimization toolkit | Big commit (20 files). Includes new tests/ash/safety/bash-parser/mirror.test.ts (SHA256 backend↔frontend), AstWorker.ts changes (overall verdict is fidelity-only, advisory speed labels, throughput "—" below 0.05ms timer floor), new lab-instrumentation.ts (withInstrumentation patches String/RegExp prototypes for byte-read + regex counters, computeTreeMetrics walks the AST for nodeTypeHistogram + per-byte AST nesting depth), AstLab.vue OPTIMIZATION_METRICS panel + heat-map overlay, and a tokens-contract cleanup (all hex literals → var(--color-*) or rgba). |
| `bf17db1` | Step 2 — checkSemantics verbatim port | CC `ast.ts` lines 2055–2679 ported into `src/ash-core/safety/bash-parser/check-semantics.ts`. 32 tests in `tests/ash/safety/bash-parser/check-semantics.test.ts`. Exported from `index.ts`. |
| `89f401b` | Step 3 — ApprovalGate wire-up behind `ASH_BASH_GATE` flag | `parseShellCommand → extractSimpleCommands → checkSemantics`. Fail-closed everywhere with surfaced reason. Runs at BOTH approve() and dispatch() (defense-in-depth). Constructor opts: `new ApprovalGate(key?, { enableBashGate? })`. Default reads `process.env.ASH_BASH_GATE === 'on'` (case-insensitive). 15 tests in `tests/ash/safety/bash_gate.test.ts`. |
| `4e32505` | Step 4 — Pathological-input stress-test | The plan asked for visual lab verification on pathological scripts. Since the lab UI can't be driven headlessly, I wrote a programmatic equivalent that exercises the SAME backend code the mirror test guarantees the frontend uses byte-for-byte. 11 cases (50-deep nested if, 500x pipeline, large heredoc, 10k-deep arithmetic subscript, 8500 semi-separated commands, etc.). |
| `ebd5c1a` | Step 5 — De-flake memory-zeroization test | Was failing because it called `globalThis.gc()` (Node-only) and waited 10ms. Fixed with `Bun.gc(true)` + tightly-scoped allocation + 20-attempt retry loop with 20ms yields. 5 consecutive green runs verified. |
| `1c826ce` | Post-phase verification log | Tokens audit (clean repo-wide), dev server boot evidence (462ms ready, 5 routes confirm 200). |
| `751f54e` | UI hotfix — bottom-panels layout | From your screenshot: BUDGET/TIMER footer was overlapping the verdict, OPTIMIZATION_METRICS histogram overflowed. Fix: 2-col grid → 3-col grid (1fr 1.2fr 1fr), height 180→280px, metrics-body becomes `flex:1 min-height:0 overflow-y:auto` so the histogram scrolls inside the panel. |

**5 new `.facts` entries advanced to `[implemented]`** — see `.facts` lines 797–820.

---

## What You're Picking Up — Your Decisions Pending

1. **Visual lab sanity-check.** Run `cd stack/ai-hub-manager/frontend && npx vite dev` (defaults to port 5173 or 5174), open the `/lab` route, and:
   - Paste a few inputs (small `echo hi`, then progressively bigger: 50-deep nested if, 500x pipeline, the 10k-deep arithmetic subscript). Confirm overall verdict stays `EXACT_CLONE` on well-formed inputs and the parser cleanly aborts on the adversarial ones.
   - Toggle the HEAT_MAP buttons (OFF / AST_DEPTH / BYTE_READS). The source pane should color-code by per-byte AST nesting depth or per-byte read count.
   - Confirm the OPTIMIZATION_METRICS panel renders cleanly with the histogram scrollable inside its own panel (the hotfix in `751f54e`).
2. **Push / PR / merge?** Branch `stage3-hub-manager` has 7 new commits, never pushed. Project rule: `git push` requires explicit user instruction.
3. **Anything to follow up on from the screenshot?** The hotfix landed in `751f54e` — verify it actually looks right when you re-open the lab.

---

## What WAS Deferred (intentionally, with reasons)

- **CC source tree** (`docs/claw-research/Claude-Code/`): re-checked-out via `git checkout 513cd18 -- docs/claw-research/Claude-Code/` per plan, NOT committed (~200MB; pre-approved working-tree-only).
- **Performance optimization of the parser**: the original Gemini "mission prompt" wanted regex injection into `bashParser.ts` + Uint8Array lexer rewrite. Rejected because they violate verbatim-port discipline (regexes belong in `check-semantics.ts`, not the parser; the lexer port must stay byte-identical to CC). If you ever revisit, the deterministic OPTIMIZATION_METRICS panel is the right tool for measuring "did this refactor actually do less work" without flake.
- **The OPTIMIZED_CLONE / UNSAFE_OPTIMIZATION verdicts** were REMOVED from the lab because the timing data (single 100-iter mean, no replicates, no counterbalancing, sub-ms inputs below `performance.now()` resolution) wasn't statistically valid. Speed numbers are now labeled `SPEED_ADVISORY: single-sample, not significance-gated`. The deterministic counters in OPTIMIZATION_METRICS are the new "is this faster" answer.

---

## Operational Constraints (unchanged, copy-pasted from prior primer)

- **NO `shell:true`** — argv[] only.
- **Zero external npm imports** in `security-extract.ts` / `check-semantics.ts`.
- **Verbatim-port discipline** — when porting from CC `ast.ts`, byte-identical lines + source-line-range comments. New file `check-semantics.ts` follows this discipline.
- **TDD-first** — failing tests before implementation. `.facts` only advances `@spec → @implemented` after green.
- **NEVER skip hooks** (`--no-verify`).
- **NEVER force push** to main/master without warning.
- **`git commit` allowed; `git push` requires explicit user instruction.**
- **MCP usage:** TypeScript MCP working (use `mcp__typescript__get_diagnostics` before tests). Tree-sitter MCP NOT working (v0.7.0 doesn't advertise tools); use dev-only `web-tree-sitter` WASM for AST inspection.

---

## Key File Paths

### Phase 3 production code (new this session)
- `src/ash-core/safety/bash-parser/check-semantics.ts` — 470 LOC verbatim port. Exports `checkSemantics` + `SemanticCheckResult`.
- `src/ash-core/safety/bash-parser/index.ts` — public surface, now includes `checkSemantics`.
- `src/ash-core/safety/approval-gate.ts` — `ApprovalGate` now has `{ enableBashGate? }` opt + `checkBashPayload` private method. Fires at both `approve()` and `dispatch()`.
- `stack/ai-hub-manager/frontend/src/workers/lab-instrumentation.ts` — `withInstrumentation` + `computeTreeMetrics` + `buildLabMetrics`. Patches `String.prototype.{charCodeAt,slice,startsWith}` and `RegExp.prototype.exec` with try/finally restoration. Identity-checked via length + 16-char fingerprint computed with UNPATCHED charCodeAt (don't break this — recursion).
- `stack/ai-hub-manager/frontend/src/workers/AstWorker.ts` — runs the instrumented parse after the 100-iter benchmark; emits `report.metrics`.
- `stack/ai-hub-manager/frontend/src/components/AstLab.vue` — new OPTIMIZATION_METRICS panel, HEAT_MAP toggle, scrollable metrics-body.

### Phase 3 tests (new this session)
- `tests/ash/safety/bash-parser/mirror.test.ts` — SHA256 backend↔frontend equality.
- `tests/ash/safety/bash-parser/check-semantics.test.ts` — 32 cases.
- `tests/ash/safety/bash_gate.test.ts` — 15 cases covering flag-off / flag-on / dispatch / env-var contract.
- `tests/ash/safety/bash-parser/stress-pathological.test.ts` — 11 cases.
- `tests/ash/vault/memory-zeroization.test.ts` — same file, just the auto-cleanup test rewritten (now stable).
- `stack/ai-hub-manager/frontend/tests/lab-instrumentation.spec.js` — 7 vitest cases.

### Phase 2 production (unchanged this session, for context)
- `src/ash-core/safety/bash-parser/bashParser.ts` — verbatim CC port, mirror'd by the frontend.
- `src/ash-core/safety/bash-parser/parse-result.ts` — `parseShellCommand` fail-closed wrapper.
- `src/ash-core/safety/bash-parser/security-extract.ts` — `extractSimpleCommands` (parseForSecurityFromAst port).

### Reference docs
- `docs/superpowers/plans/2026-05-22-phase3-ast-lab-ingestion.md` — the approved plan (Step 4 acceptance criterion was updated inline to fidelity-only).
- `CURRENT_WORK_STATUS.md` — the live ledger from this session. Detailed step-by-step record + self-drift acknowledgments + commit list.
- `docs/claw-research/Claude-Code/src/utils/bash/ast.ts` — CC source of truth, 2679 lines. Lines 1–2041 ported to security-extract.ts (Phase 2). Lines 2055–2679 ported to check-semantics.ts (Phase 3, this session).

---

## How to Resume

1. **Read this primer in full** (you are doing this).
2. **Read `CURRENT_WORK_STATUS.md`** for the detailed ledger if you want the play-by-play.
3. **Decide what to do with the branch** — push? open a PR? merge to a base? discard? Tell Claude explicitly.
4. **Do the visual lab sanity-check** if you haven't already. The hotfix `751f54e` was based on your screenshot but Claude couldn't verify the fix visually.
5. **If issues remain in the lab UI**, screenshot + describe — Claude will iterate.

---

## Known Non-Issues (don't waste time investigating)

- The `tests/tokens.spec.js` regex matches `&#9619;` / `&#9888;` / `&#9658;` in templates (HTML entities, not styles) — these are FALSE POSITIVES that the test correctly ignores because it only inspects `<style>` blocks.
- The repo has many pre-existing untracked files (`.venv/`, `.claude/`, `.pi/`, `outputs/`, `storage/`, `temp_fake_data/`, `recall_secret.py`, the orphan `C\357\200\272...security-extract.ts`, etc.) — these were untracked before this session and Claude deliberately did NOT add them to any commit. Do not delete without confirmation.
- The `bun.lock` and `package.json` show as modified in `git status`; those modifications are pre-existing from before this session (not introduced by Phase 3 work).

---

**End of primer. The codebase is in a known-good state. Your move.**
