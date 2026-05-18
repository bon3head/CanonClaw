# ASH Phase 2 — Bash AST Parser — Current Status

**Date:** 2026-05-18
**Branch:** `stage3-hub-manager`
**Spec:** `docs/superpowers/specs/2026-05-18-bash-parser-design.md` (approved + 6-finding revision applied)
**Plan:** `docs/superpowers/plans/2026-05-18-bash-parser.md` (6 tasks, runbook-grade)
**Execution mode:** subagent-driven-development — fresh implementer per task, two-stage review (spec → quality), strict TDD, TDD-gated `.facts`.

---

## Goal

Give ASH a sovereign, zero-runtime-dependency bash AST parser by porting Claude Code's
corpus-validated `bashParser.ts` **verbatim**, behind a fail-closed typed wrapper, proven by a
`tree-sitter-bash`-generated golden corpus, with a minimal AST consumer extracting
security-relevant structure.

**Invariants in force:**
- ASH `package.json` runtime `"dependencies": {}` — zero external runtime deps.
- `web-tree-sitter` / `tree-sitter-bash` are **dev-only**, used once for corpus generation; the
  committed `golden-corpus.json` is self-sufficient.
- Security-critical parser logic is **ported byte-for-byte** (`cp` + minimal sanctioned edits),
  never golfed. "Better" lives only at the edges: typed fail-closed wrapper, corpus, consumer.

---

## Progress: 2.5 of 6 tasks complete

| Task | Description | State | Commit |
|---|---|---|---|
| 1 | Dev-only golden-corpus oracle (`gen-bash-corpus.ts` + `golden-corpus.json`) | ✅ DONE | `2f229bd` |
| 2 | Verbatim port of `bashParser.ts` (4,436 lines, `cp` + 1 `export`) | ✅ DONE | `35fc796` |
| 2b | Fuzz-robustness reframe (`fuzz-robustness.test.ts`) | ⏳ TESTED GREEN, **uncommitted** | — |
| 3 | `parse-result.ts` — `ParseResult` discriminated type + `parseShellCommand` fail-closed wrapper | ⬜ NOT STARTED | — |
| 4 | `security-extract.ts` — minimal `parseForSecurityFromAst` consumer | ⬜ NOT STARTED | — |
| 5 | `performance.test.ts` — performance-shape suite | ⬜ NOT STARTED | — |
| 6 | `index.ts` — public surface + integration | ⬜ NOT STARTED | — |
| — | Final whole-phase code review | ⬜ NOT STARTED | — |

---

## What is on disk now

**Source (`src/ash-core/safety/bash-parser/`):**
- `bashParser.ts` — verbatim CC port, 4,436 lines + ONE added `export` on `parseSource`
  (line ~610). Diff gate confirmed EMPTY (byte-for-byte). Exports `parseSource`, `TsNode`,
  `ensureParserInitialized`, `getParserModule`, `SHELL_KEYWORDS`. Zero imports.

**Tests (`tests/ash/safety/bash-parser/`):**
- `corpus/golden-corpus.json` — 2892 entries (92 curated + 2800 deterministic fuzz),
  `meta.grammar = "tree-sitter-bash@0.25.1"`, UTF-8 byte offsets. 6.2 MB.
- `corpus/inputs.ts` — curated categories + seeded LCG fuzzer.
- `corpus/known-drift.md` — documents the 73% corpus mismatch + 3 curated-input drifts.
- `corpus-integrity.test.ts` — 4 tests, GREEN.
- `corpus-conformance.test.ts` — 3 tests (89 curated well-formed inputs), GREEN.
- `fuzz-robustness.test.ts` — 3 tests, GREEN — **uncommitted**.

**Dev-only tooling:**
- `scripts/gen-bash-corpus.ts` — corpus generator (`web-tree-sitter` + `tree-sitter-bash@0.25.1`).

**`.facts`** — section `# ASH Phase 2 — Bash AST Parser` (lines 775-781): Task 1 + Task 2 facts,
both `[implemented, safety, bash-parser]`. Fuzz-robustness fact NOT yet appended.

---

## Key decision: the corpus-as-oracle pivot

The golden corpus was designed as a cross-version AST-conformance oracle. In Task 2 it produced a
**73% mismatch** (2124/2892 entries) against the verbatim port.

Root cause — **not a port defect**: the diff gate proved the port is byte-perfect. The corpus was
generated with `tree-sitter-bash@0.25.1`; CC's `bashParser.ts` mirrors an older, *unrecorded*
grammar revision. CC's own header says "tree-sitter-**compatible**" — compatible ≠ identical.
2121 mismatches are fuzz inputs (mostly invalid bash — error-recovery divergence between grammar
versions); 3 are genuine grammar-version drift on curated well-formed inputs (`<<-EOF` tab-strip,
`${y}` whitespace span, brace-word tokenization).

**User decision: "Accept + reframe fuzz as robustness."**
- The verbatim **diff gate** is accepted as the primary proof of "mirrors CC."
- `corpus-conformance.test.ts` was honestly narrowed to the 89 curated well-formed inputs.
- The 2800 fuzz inputs are reframed as an **adversarial-robustness** corpus: the parser must
  survive every one fail-closed (return a tree or `null`, never throw, never hang).
  → `fuzz-robustness.test.ts` implements this (3 tests GREEN).

---

## Test counts

- `fuzz-robustness.test.ts`: 3 pass / 0 fail.
- Full ASH suite: **318 pass / 0 fail** across 79 files (was 315 pre-reframe; +3).

---

## Immediate next steps

1. Append the fuzz-robustness `.facts` entry under `# ASH Phase 2 — Bash AST Parser`
   (block form, `tags: [implemented, safety, bash-parser]`,
   `command: bun test tests/ash/safety/bash-parser/fuzz-robustness.test.ts`).
2. Commit the robustness suite + fact (`Co-Authored-By: Claude Opus 4.7`).
3. Dispatch the **Task 3** implementer subagent — `parse-result.ts` fail-closed wrapper.
4. Continue subagent-driven TDD through Tasks 4-6.
5. Final whole-phase code review.

---

## Out of scope (deferred)

- The full `ast.ts` `checkSemantics` allowlisting layer — later semantic-layer phase.
- Reconciling Phase-1 `heredoc.ts` with `bashParser.ts`'s native heredoc handling — they coexist.
- OpenClaw/Hermes analysis code — their attack inputs already feed the corpus; their analysis
  code is a later phase.
- Wiring the parser into `approval-gate.ts` — not this phase.
