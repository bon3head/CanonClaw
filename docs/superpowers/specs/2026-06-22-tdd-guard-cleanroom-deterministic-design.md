# TDD-Guard Clean-Room → Deterministic TDD-Corralling — Design Spec (PROPOSAL)

> **STATUS: PROPOSAL — GATED on operator approval. No code until approved (study Phase 7 STOP).**
> Date 2026-06-22. Study record: `docs/canonclaw-direction/2026-06-22-TDD-GUARD-CLEANROOM-STUDY.md`.
> Source (READ-ONLY clone): `tools/tdd-guard/` v1.6.9 (`b76b571`). Reusable loop: `2026-06-22-INGEST-RESEARCH-SPEC-LOOP.md`.

## Decision (the study's output, NOT assumed)

**INTEGRATE — selectively, deterministically.** Harvest TDD-Guard's *deterministic* signal + rule logic; **REJECT its
AI-judge core**. Rationale (Perplexity 2026 + gentleman-book + Fact Sheet fit): the best-practice is a hybrid with the
**deterministic layer authoritative**; TDD-Guard computes a deterministic signal (ast-grep test count) but defers the
VERDICT to a probabilistic LLM — CanonClaw's improvement is to make the **verdict deterministic too**, escalating
genuinely-semantic cases to `needs-human-review` / existing Fact Sheet layers (G1 mutation, B test-first, C execution),
never to an AI auto-block. This restores correct layering (verdict in the deterministic DOMAIN, hook as the adapter).

**DECIDED-SKIP:** `src/validation/validator.ts` + `models/*` (AI judge), `guard/GuardManager.ts`, the full TS hook
rewrite (CanonClaw's bash hooks + bun-reporter shim work). **HARVEST:** C8 (test counter), C3 (rules-as-deterministic),
C6 (anti-bypass), C7 (Zod contracts).

## Goal / Architecture

A CanonClaw-native **deterministic TDD pre-check** that replaces the probabilistic one-test-at-a-time verdict the
current `.claude/hooks/tdd-guard-wrapper.sh` delegates to TDD-Guard's AI. Pure functions + injected effects, matching
`scripts/lib/` style. Source: clean-room of `tools/tdd-guard/src/hooks/testCounter.ts` + `src/validation/prompts/rules.ts`.

## Global Constraints

- `tools/tdd-guard/` strictly READ-ONLY (clean-room — re-implement, never copy/edit).
- RED-first under tdd-guard `{"guardEnabled":true}`; one logical unit = one commit; `bun:test`; tests in `tests/scripts/`
  (verify `bun test tests/scripts/`). FREE models only; `.facts` via scripts; no push w/o auth; no `git add -A`; no `--no-verify`.
- **Design choice:** prefer **shelling to the existing `sg` binary** (CanonClaw already has ast-grep at `~/.local/bin`)
  over adding `@ast-grep/napi` as a dep — fewer deps, matches CanonClaw tooling. (TDD-Guard uses the napi binding,
  `testCounter.ts:1`.)
- **Sacred principle (unchanged):** the verdict is deterministic; the LLM never decides the block. Ambiguous →
  `needs-human-review`, never AI-auto-block.

## Ordered task list (mark `[x]` as ported; a porting pass marks in order)

- [ ] **T1 — `scripts/lib/tddTestCounter.ts`** — clean-room of `countTestDefinitions` (`testCounter.ts:151-170`).
  `countTestDefinitions(code: string, lang: "ts"|"js"): number` via `sg` AST patterns (set from `testCounter.ts:17-30`:
  `test/it` + `.skip/.only/.todo/.each/.concurrent`). **Parameterized normalized to ONE count** (Perplexity failure
  mode). TS/JS first (CanonClaw stack); other langs deferred. **Tests (RED-first):** 0 tests → 0; one `test()` → 1; two
  `test()` → 2; `test.each([...])(...)` → 1; `describe` only → 0; commented-out test → 0. **AUDIT EDIT (T1):** verify `sg` excludes comment nodes (AST, not text) — explicit test
  `// test("x")` → 0. **CI/portability:** `sg` is user-local (`~/.local/bin`), absent in fresh clone/CI →
  `countDefinitions` throws a typed `SgUnavailableError`; T3 sets the policy (fail-closed block-with-message vs
  pass-through) — flag for operator at approval.
- [ ] **T2 — `scripts/lib/tddRules.ts`** — deterministic structural verdicts harvested from `rules.ts`:
  `oneNewTestOnly(prevCount, newCount): Verdict`, `stubOnlyAllowed(symbolUnresolved: boolean): Verdict`. `Verdict =
  {decision: "block"|"allow"|"needs-human-review", reason: string}`. **Multiple-test-addition → block**
  (`rules.ts:25-27`); over-implementation/minimality → **`needs-human-review`** (NOT AI; `rules.ts:29-37`); stub-on-
  unresolved-symbol → allow (`rules.ts:41-51`). **Tests:** prevN→prevN+1 allow; +2 block; +0 allow; unresolved-symbol
  stub allow; over-impl flag → needs-human-review.
- [ ] **T3 — wire T1+T2 into the TDD pre-check** — a deterministic check the `tdd-guard-wrapper` runs BEFORE deferring
  to the AI judge: parse the edit diff → `countTestDefinitions` → `tddRules` → block deterministically on multi-test;
  pass-through otherwise. **Tests:** integration — a 2-test edit blocks deterministically; a 1-test edit passes.
  **AUDIT EDIT (T3):** the deterministic pre-check runs **UNCONDITIONALLY**, independent of TDD-Guard's `guardEnabled`
  state (currently may be `false` during the bun-shim build per project CLAUDE.md §1) — it does NOT require TDD-Guard's
  AI path to be active. Define behavior when downstream TDD-Guard is disabled/unavailable (pass-through after the
  deterministic gate) and when `sg` is unavailable (T1's `SgUnavailableError` → fail-closed block-with-actionable-message).
- [ ] **T4 — `tdd-bypass-guard`** — a **NEW sibling hook** `.claude/hooks/tdd-bypass-guard.sh` (AUDIT EDIT: do NOT
  extend `protect-facts.sh` — preserve its single security responsibility for `.facts`) that denies
  `echo/printf/sed/awk/perl` file-writes which skip the PreToolUse hook (per `tools/tdd-guard/docs/enforcement.md:24-34`).
  **Tests:** a `sed -i` write to a source file is blocked; a normal Edit passes.
- [ ] **T5 (optional) — `scripts/lib/tddContracts.ts`** — Zod schemas for the edit + test-state payloads (clean-room
  of `src/contracts/schemas/toolSchemas.ts`). Typed + runtime-validated hook I/O. **Tests:** valid/invalid payloads.
- [ ] **T6 — keep-vs-replace decision (OPERATOR)** — once T1–T3 cover the deterministic cases, decide whether to keep
  `tdd-guard@1.6.8` as a fallback for the semantic cases or remove the AI-judge dependency. **Not auto-decided.**

- [ ] **T7 — MASTER AUDIT (final gate, runs AFTER T1–T6; operator-directed 2026-06-22)** — a polished, architecturally-
  grounded review so the hooks are made intelligently and the code is not sloppy/nonsensical:
  1. **`superpowers:verification-before-completion`** — fresh evidence pass: `bun test tests/scripts/` green (name the
     count), tdd-guard strict, clone READ-ONLY, no regression.
  2. **`superpowers:requesting-code-review`** — independent whole-branch review of ALL TDD-guard code
     (`scripts/lib/tdd*.ts` + tests + the hookify rule) on the range since `425de62`; reviewer reads the review package.
  3. **Hookify-skill grounding** — re-apply `hookify:writing-rules` to confirm OPTIMAL hook construction: rule
     frontmatter correct, pattern tight (validated against block + false-positive sets via python3 = the engine),
     `event/action` right, model-agnostic; confirm enablement policy.
  4. **MCP grounding for architecture + polish:** `context7` (verify ast-grep CLI / bun:test / Zod API usage is current
     + idiomatic), `perplexity` (gap-patch any architectural question — e.g. hook-ordering, fail-closed policy),
     `gentleman-book` (clean-architecture / hooks-as-adapters cross-check).
  5. Output: a findings list (Critical/Important/Minor) + polish edits applied RED-first; record verdict in the
     work-status doc + `SP3-CODE-REVIEW-LEDGER`-style entry. **Only after T7 is "done" may the layer be called complete.**

## Verification (definition of done, per task)

RED-first watched fail; `bun test tests/scripts/` green; one unit=one commit; `tools/tdd-guard` untouched; the
work-status doc candidate list (C8/C3/C6/C7) marked ✔ as ported; `superpowers:verification-before-completion` before "done".

## Out of scope (decided-skip)

AI-judge (validator + models), GuardManager state, full TS hook rewrite, the 9-language reporter port (TS/JS only for
now), runtime-generated-test detection (static limit — documented).
