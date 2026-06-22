# TDD-Guard Clean-Room Integration Study — WORK STATUS + BOM

> **Started:** 2026-06-22. **Separate** from `FACTS_TEST_WORK_STATUS.md` (SP3) and the openrouter BOM — do NOT
> overwrite those. Append-only; dated entries. **Companion workflow doc:** `2026-06-22-INGEST-RESEARCH-SPEC-LOOP.md`.
> **Driver:** the `/goal` prompt derived this session (see §7). **Source (READ-ONLY):** `tools/tdd-guard/` (v1.6.9, git `b76b571`).

---

## ⏩ RESUME STATE (read FIRST — updated 2026-06-22)

**STATUS: IMPLEMENTATION COMPLETE (spec T1–T7), independently opus-reviewed, audit-remediated. HEAD `c577ef6`.**
28/0 across the 5 tdd units; clone READ-ONLY; no `@ast-grep/napi` dep (shells to `~/.local/bin/ast-grep`); SP3 prior
arc FROZEN at `425de62`; tdd-guard strict `{"guardEnabled":true}`.

**⚠️ CRITICAL CAVEAT (M1): the layer is built+tested+audited but NOT WIRED into the live
`.claude/hooks/tdd-guard-wrapper.sh` → it does NOT ENFORCE yet.** Wiring is the remaining real step; it is
operator-owned + RISKY LIVE (the hook guards the agent's own edits — could self-lockout).

**▶ NEXT ACTION (operator directive): Perplexity research BEFORE any live wiring** — (A) how to safely
execute/test the PreToolUse hook in ISOLATION/protected (synthetic hook-JSON harness, `enabled:false`→canary→enable,
dry-run, no self-lockout); (B) the E2E verification criteria: exactly what to assert in TESTS + in an integration
CHECK to call it "100% functional end-to-end" (correct `permissionDecision` per case, no false-positive on normal
edits, fail-closed, bypass coverage). Record findings here (append-only) + present. **Do NOT wire the live hook
without explicit operator approval.**

**Built files:** `scripts/lib/tddTestCounter.ts` (dedup by `byteOffset`, ts/js/tsx/jsx, `SgUnavailableError`),
`tddRules.ts` (no AI; over-impl→needs-human-review), `tddPreCheck.ts` (fail-closed, unconditional of guardEnabled),
`tddContracts.ts` (Zod 4 + **`toPermissionDecision`** block→deny/allow→allow/needs-human-review→**ask**),
`.claude/hookify.block-tdd-bypass.local.md` (T4). **Verified Claude Code contract:** PreToolUse must emit
`hookSpecificOutput.permissionDecision ∈ {allow,deny,ask}` (NOT deprecated `decision:"block"`); ref
`docs/claw-research/Claude-Code/src/schemas/hooks.ts:25`; `protect-facts.sh` shows the canonical emit pattern.
**Spec:** `docs/superpowers/specs/2026-06-22-tdd-guard-cleanroom-deterministic-design.md`. **T6 DECISION:**
deterministic-first (keep `tdd-guard@1.6.8` as a thin net for now). **Active control:** `/loop` auditor `a8aa63d4` (15m).
Full detail in §6 progress log (append-only, bottom). Memory mirror: `tdd_guard_cleanroom_study.md`.

---

## 0. GUIDEPOST — what we are IMPROVING (re-read every phase)

CanonClaw's **deterministic agentic corralling / fact-flow**: keeping agents in line *deterministically* so the
spec→code→test process can't drift or be faked. TDD-Guard is "a well-developed Claude-Code-only tool that doesn't
quite fit." The mission: **introspect its code + docs + hooks, decide IF clean-rooming pieces improves our stack, and
if so produce an ordered clean-room task list** — *take its logic and make it better*. **If it doesn't apply, we don't
use it.** We are NOT adopting wholesale; we are harvesting the best architecture and hardening it into CanonClaw's
deterministic model. The decision (integrate / how deep / or not) is the output of the reasoning loop, not assumed.

---

## 1. PHASE PLAN (the loop — see workflow doc for the tool-call choreography)

1. **INGEST** (native tools + ast-grep `sg`): TDD-Guard `src/` (validation, hooks, processors, storage, guard,
   contracts, providers, linters), `reporters/`, `plugin/`, all `docs/*.md` + ADRs. Cross-reference vs CanonClaw's
   existing hooks (`.claude/hooks/*`), the bun-reporter shim (`scripts/tdd-guard-bun-reporter.ts`), and the Fact Sheet
   gate (`src/ash-core/factsheet/`). Use the SP3 diff + `sg` to find codebase relations.
2. **DERIVED RESEARCH (Perplexity)** — targeted questions from ingestion gaps (deterministic vs AI-judge enforcement,
   hook-interception best practice, multi-framework reporter design, TDD-state machines).
3. **GENTLEMAN-BOOK quick ref** — architecture cross-check (hooks as infrastructure adapters; enforcement layering).
4. **sequentialthinking** — integrate all building blocks → the most intelligent final shape (pausable/resumable).
5. **SPEC** — agentic granularized clean-room implementation spec (ordered, markable task list) in `docs/superpowers/specs/`.
6. **SUBAGENT ALIGNMENT AUDIT** — independent audit of the plan vs this session's verbatim directives → YES / YES-WITH-EDITS / NO.
7. **STOP & WAIT FOR PLAN APPROVAL.**

---

## 2. BOM (bill of materials — tools / MCPs / sources)

- **Tools:** `ls`/`find`/`rg`, **ast-grep `sg`** (~/.local/bin, v0.43.0), Read, Perplexity MCP, gentleman-book MCP,
  sequential-thinking MCP, Agent (alignment-audit subagent). SP3 diff `.superpowers/sdd/review-516c57d..5849de1.diff`.
- **Source clone:** `tools/tdd-guard/` v1.6.9 (`b76b571`) — README, CLAUDE.md, DEVELOPMENT.md, `docs/` (validation-model,
  enforcement, custom-instructions, session-management, validation, configuration, linting, ignore-patterns, +10 ADRs),
  `src/` (cli, config, contracts, guard, hooks×15, linters, processors, providers, storage, validation{validator.ts,
  context, prompts, models}), `reporters/` (go/jest/minitest/phpunit/pytest/rspec/rust/storybook/vitest), `plugin/`.
- **CanonClaw integration surface:** `.claude/hooks/*` (protect-facts, tdd-guard-wrapper, post-tool, stop-throttled),
  `scripts/tdd-guard-bun-reporter.ts` + `scripts/lib/tddGuardBunReporter.ts`, `.claude/tdd-guard/data/config.json`,
  `src/ash-core/factsheet/` (the deterministic gate).

---

## 3. INGESTION FINDINGS (append-only)

**2026-06-22 — Recon + load-bearing-doc pass (PHASE 1 START):**
- TDD-Guard v1.6.9 (`b76b571`). Enforcement model (`CLAUDE.md`, `README`): a **PreToolUse hook** intercepts
  Edit/MultiEdit/Write → captures test results + file paths + code changes → **an AI model (`src/validation/validator.ts`
  + `prompts/` + `models/`) JUDGES TDD-compliance** → blocks/guides. Validation client = Claude Agent SDK (default) or
  Anthropic API; model configurable (haiku=fast/unreliable … opus=best/slow) — `docs/validation-model.md`.
- **KEY ARCHITECTURAL TENSION (the crux of this study):** TDD-Guard corrals via **AI-judges-the-edit** (probabilistic,
  model-dependent — haiku "unreliable"). CanonClaw's Fact Sheet corrals **deterministically** (tests/symbols/mutation/
  provenance hashes — no LLM judges the edit). The operator wants *deterministic* corralling. → **Hypothesis to test in
  the reasoning loop:** harvest TDD-Guard's *architecture* (hook interception, multi-framework test-state ingestion,
  storage/guard state, context formatting) but NOT its AI-judge core where our deterministic gate is stronger; possibly
  port its validation-PROMPT RULES as a deterministic-rule source.
- `docs/enforcement.md`: anti-bypass hardening — `deny Read(.claude/tdd-guard/**)` + deny shell `echo/printf/sed/awk/perl`
  so agents can't mutate files outside the hook. **Directly relevant** to CanonClaw's `protect-facts.sh` (which already
  blocks `>>`,`tee`,`sed -i`,`awk` vs `.facts`). Potential improvement: generalize CanonClaw's bypass-deny list.
- Reporters architecture (9 languages) >> CanonClaw's single bun shim — a clean-room candidate for a robust reporter port.

**2026-06-22 — Deep ingestion pass (validation/hooks/processors/contracts):**
- **`src/hooks/testCounter.ts:151` `countTestDefinitions(code, language)` — THE GOLD (deterministic harvest).** Uses
  `@ast-grep/napi` to count test definitions across JS/TS/Python/Go/PHP/Ruby/Rust via AST patterns (`test()`/`it()`
  variants `:17-30`; `^test_` python `:45-57`; `^(Test|Benchmark)` go; `#[test]` rust `:141-149`). This is a fully
  DETERMINISTIC signal for the "Multiple Test Addition" violation — **no AI**. It fits CanonClaw's deterministic model
  perfectly; CanonClaw already uses ast-grep (`sg`) + a bun-reporter shim. **Clean-rooming this = deterministic
  one-test-at-a-time enforcement at the hook, reducing reliance on TDD-Guard's AI judge.** TOP candidate.
- **`src/validation/prompts/rules.ts` — high-quality TDD RULE SET (reference harvest, NOT the consumption).** Red-Green-
  Refactor; 3 core violations (Multiple Test Addition, Over-Implementation, Premature Implementation); precise
  "incremental development" + "reaching a clean Red" stub guidance (`:39-51` — stub-only when import/symbol unresolved;
  no new logic). Excellent articulation, but it is fed to an **AI judge** (`validator.ts` → `models/{ClaudeAgentSdk,
  AnthropicApi}` → JSON `{decision:"block"|null, reason}`, `prompts/response.ts:6-9`). Harvest the RULES as a
  deterministic-rule REFERENCE; REJECT the AI-judge consumption (our gate is deterministic + stronger).
- Architecture: `validator.ts:159` orchestrates context→model→parse; `context/context.ts` formats the operation;
  `hooks/processHookData.ts:292` = the PreToolUse interception; `guard/GuardManager.ts` enable/disable; `storage/
  {File,Memory}Storage` state; `contracts/schemas/*` Zod (toolSchemas 141, reporterSchemas 75, lintSchemas 86).
- **STEP-BACK (guidepost):** we are improving DETERMINISTIC corralling. The decisive realization: TDD-Guard already
  computes a deterministic signal (test count via ast-grep) but then defers the VERDICT to a probabilistic AI judge.
  CanonClaw's improvement = **take the deterministic signal and make the VERDICT deterministic too** (count + rule
  assertions at the hook), keeping the AI out of the enforce loop. That is "take its logic and make it better."

---

## 4. CLEAN-ROOM CANDIDATE LIST (SEED — ordered; finalized after the reasoning loop; mark as porting proceeds)

> Provisional. The reasoning loop (Perplexity + gentleman-book + sequentialthinking) decides IF + HOW DEEP each goes.
> Status legend: ⬜ not started · 🔍 under research · ✅ decided-port · ❌ decided-skip · 🔨 porting · ✔ ported.

| # | TDD-Guard source | Candidate value to CanonClaw | Status |
|---|---|---|---|
| C8 | **`src/hooks/testCounter.ts` `countTestDefinitions` (ast-grep, 7 langs)** | **DETERMINISTIC test-count → one-test-at-a-time enforcement, no AI** | ✔ **PORTED — T1 `scripts/lib/tddTestCounter.ts`, 8/8 (shell to sg, no napi dep)** |
| C3 | `src/validation/prompts/rules.ts` (TDD rule SET) | Deterministic-rule REFERENCE (reject AI-judge consumption) | ✔ **PORTED — T2 `scripts/lib/tddRules.ts`, 6/6 (block multi-test; over-impl→needs-human-review, no AI)** |
| C6 | `docs/enforcement.md` anti-bypass denials | Generalize bypass blocking (echo/printf/sed/awk/perl) | ✔ **PORTED — T4 hookify rule `.claude/hookify.block-tdd-bypass.local.md` (declarative, MODEL-AGNOSTIC), 3/3** |
| C7 | `src/contracts/schemas/*` (Zod toolSchemas/reporterSchemas) | Typed+runtime-validated hook contracts | ✔ **PORTED — T5 `scripts/lib/tddContracts.ts` (Zod 4, context7-grounded), 4/4; zod declared in package.json** |
| C2 | `src/processors/testResults/*` + `reporters/*` | Multi-framework test-state ingestion vs single bun shim | 🔍 maybe (scope risk) |
| C4 | `src/validation/context/*` (operation formatting) | Structured change-context for the Fact Sheet | 🔍 maybe |
| C1 | `src/hooks/processHookData.ts` (PreToolUse interception) | Interception PATTERN only — not the whole TS hook rewrite | ⚠️ partial (bash works) |
| C5 | `src/storage/*` + `src/guard/GuardManager.ts` | Guard-state mgmt | ❌ likely skip (config.json toggle simpler) |

> Decision rationale recorded in §3 (deep ingestion). The AI-judge core (`validator.ts` + `models/*`) is **decided-skip**
> — CanonClaw's deterministic gate is stronger; we harvest the deterministic signal (C8) + the rules (C3) + anti-bypass
> (C6) + contracts (C7). Final depths set after Perplexity + sequentialthinking.

---

**2026-06-22 — PHASE 2 (Perplexity) + PHASE 3 (gentleman-book):**
- **Perplexity verdict (decision hinge):** a **HYBRID with the deterministic layer AUTHORITATIVE** is the 2026 best
  practice. Deterministically detectable (make authoritative): **multiple-test-addition** (AST count),
  **test-vs-impl-file classification**, **stub-only-vs-new-logic**. Genuinely semantic (escalate, don't AI-auto-block):
  **over-implementation / "minimal code to pass"**, test quality. AST test-counter failure modes to harden:
  parameterized/table-driven tests (normalize to canonical footprint — TDD-Guard counts `test.each`/`it.each` call
  sites, `testCounter.ts:23,28`), helpers/fixtures (need symbol resolution), runtime-generated tests (static can't
  catch). Un-bypassable = PreToolUse intercept-before-filesystem + block shell bypass + log deterministic rationale.
  Sources: arXiv 2601.19106 (AST static layer for LLM code), CodeMySpec self-confirming-loop, nizos/tdd-guard.
- **KEY SYNTHESIS:** the semantic cases Perplexity says need judgment (over-implementation, minimality) map onto
  CanonClaw's EXISTING deterministic proxies — **layer G1 mutation** (over-implementation = code not killed by mutants),
  **layer B test-first**, **layer C execution-grounding** — and where truly ambiguous, the Fact Sheet returns
  **`needs-human-review`** (NOT an AI-auto-block). So CanonClaw can keep the AI judge OUT of the enforce loop entirely:
  deterministic count+rules authoritative → human-review escalation. This is strictly better than TDD-Guard's AI judge.
- **Gentleman-book cross-check:** `ai-orchestration-patterns` — "evaluate output STRUCTURE rather than exact content"
  + "LLMs are external infrastructure… never let the model make [the decision] without domain validation"; clean-arch
  — hooks/enforcement are INFRASTRUCTURE adapters, the deterministic rule-check is the DOMAIN. Confirms: the corralling
  VERDICT belongs in the deterministic domain layer, the hook is just the adapter. TDD-Guard inverts this (verdict in
  the AI/infra layer) — our improvement restores the correct layering.

## 5. OPEN RESEARCH QUESTIONS (seed for the Perplexity phase)

1. Deterministic vs LLM-judge TDD enforcement — when is each correct; can AI-judge be made deterministic/cacheable?
2. PreToolUse hook interception: best practice for un-bypassable file-op enforcement in Claude Code (2026).
3. Multi-framework test-reporter architecture — patterns for a pluggable reporter port.
4. Does layering TDD-Guard's hook arch on top of a deterministic fact-gate create redundancy or defense-in-depth?

---

## 6. PROGRESS LOG (append-only)
- **2026-06-22:** Located clone `tools/tdd-guard/` (v1.6.9). Recon + load-bearing docs ingested (validation-model,
  enforcement, CLAUDE.md). Guidepost + phase plan + BOM + seed candidate list recorded. Derived the `/goal` prompt (§7).
  Created companion workflow doc. **NEXT: deep `sg` ingestion of `src/validation` + `src/hooks` + reporters, then the
  research/sequentialthinking loop.** (Held for operator to launch the `/goal`.)

- **2026-06-22 (PHASE 4–5):** sequentialthinking synthesis ×3 → final shape locked (deterministic verdict replaces
  TDD-Guard's AI judge; harvest C8/C3/C6/C7, skip the AI-judge/GuardManager/full-rewrite). **SPEC WRITTEN:**
  `docs/superpowers/specs/2026-06-22-tdd-guard-cleanroom-deterministic-design.md` (ordered task list T1–T6, source
  file:line cites, gated on approval). Design choice: shell to existing `sg` (no `@ast-grep/napi` dep). **NEXT: Phase 6
  independent subagent alignment audit → Phase 7 STOP for operator approval.** No code written (proposal only).

- **2026-06-22 (PHASE 6 AUDIT → PHASE 7 STOP):** Independent subagent alignment audit (sonnet) of the spec vs verbatim
  directives → **VERDICT: YES-WITH-EDITS.** Spec confirmed: decision genuinely derived (not assumed), citations
  accurate (testCounter.ts/rules.ts/enforcement.md spot-checked), mission-faithful ("make the verdict deterministic"),
  READ-ONLY honored, gated. 3 required edits APPLIED to the spec: (T3) deterministic pre-check runs UNCONDITIONALLY,
  independent of TDD-Guard `guardEnabled`; (T4) NEW sibling hook `tdd-bypass-guard.sh`, do not overload protect-facts;
  (T1) verify `sg` excludes comments + define `SgUnavailableError`/CI behavior. **STUDY COMPLETE through Phase 7 —
  HOLDING for operator approval of the spec before ANY implementation (T1–T6).**

- **2026-06-22 — OPERATOR APPROVED the spec → IMPLEMENTATION phase.** Spec
  `docs/superpowers/specs/2026-06-22-tdd-guard-cleanroom-deterministic-design.md` approved for build (T1–T6, RED-first).
  Implementation `/goal` composed + implementation auditor loop derived. Candidate list C8/C3/C6/C7 to be marked ✔ as
  each task lands. Study phases 1–7 COMPLETE; now executing the approved plan.

- **2026-06-22 (BUILD T1–T3 done):** T1 `tddTestCounter.ts` (8/8, C8 ✔), T2 `tddRules.ts` (6/6, C3 ✔), T3
  `tddPreCheck.ts` (4/4) — the deterministic pre-check orchestrating T1→T2, fail-closed on `SgUnavailableError`,
  non-test-files pass. 18/0 across the 3 tdd units. Commits 5eb25d9, c6bfc1e, +T3. **DEFERRED (flagged, not done live):**
  editing the LIVE `.claude/hooks/tdd-guard-wrapper.sh` to call `tddPreCheck` mid-session is risky (it guards the
  agent's own edits) — the hook wiring + a CLI entry is a careful deployment step for the operator to apply, OR a
  final isolated commit. **NEXT: T4 `tdd-bypass-guard.sh` (new sibling hook), T5 Zod contracts (optional), T6 operator
  keep-vs-replace.** The 3 `check-api-keys` "live" failures in tests/scripts/ are pre-existing (network/keys), not ours.

- **2026-06-22 (T4 — HOOKIFY GROUNDING + MODEL-AGNOSTICISM).** Operator directive: ground the hooks in the hookify
  plugin; goal = model-agnosticism. **Architecture decision (key):** the deterministic LOGIC (T1 counter, T2 rules, T3
  pre-check) stays **pure TS — model-agnostic by construction** (no model dependency); the declarative PATTERN-guards
  use **hookify rules** (`.claude/hookify.*.local.md`, regex/condition, evaluated by the plugin's Python engine — also
  model-agnostic). T4 the anti-bypass guard is now a hookify rule, NOT a bespoke `.sh`: `block-tdd-bypass.local.md`
  (event bash, action block) targets shell file-writes to SOURCE files (sed -i / perl -i / echo|printf|awk redirect).
  Pattern validated via python3 (hookify's engine): 6/6 bypass cases blocked, 9/9 legit commands pass (0 false
  positives on the workflow). Rule loaded by hookify `hooks/pretooluse.py` (`.claude/hookify.*.local.md` glob).
  21/0 across the 4 tdd units. **NEXT: T5 Zod contracts (optional), T6 operator keep-vs-replace, then the appended
  MASTER AUDIT phase (superpowers + hookify + context7/perplexity/gentleman-book).**

- **2026-06-22 (T5 + T6).** T5 `tddContracts.ts` (Zod 4, context7-grounded, 4/4; zod ^4.4.3 in package.json; C7 ✔).
  **T6 — KEEP-vs-REPLACE decision SURFACED for operator (not auto-decided):** the deterministic layer (T1–T5) now
  handles the *structural* violations authoritatively (multiple-test-addition via AST count). Two options:
  (a) **KEEP `tdd-guard@1.6.8`** as a complementary layer for the *semantic* cases (over-implementation/minimality)
  that we deliberately escalate — matches Perplexity's hybrid (deterministic authoritative + semantic secondary);
  (b) **REPLACE/remove** the AI-judge dependency once the deterministic layer + `needs-human-review` escalation is
  trusted — aligns with the operator's model-agnosticism goal (no model in the enforce loop). **RECOMMENDATION: KEEP
  for now (option a); revisit at the model-agnosticism milestone.** Operator decides.
  **OPERATOR DECISION (2026-06-22): DETERMINISTIC-FIRST.** Context: solo dev, NO auditors to catch small bugs →
  needs the best possible *correct-code-gen* workflow; CanonClaw is built by Claude and will eventually run on
  CanonClaw + FREE inference (weaker models). Therefore **maximize deterministic enforcement** (a weak model judging
  its own edit is exactly TDD-Guard's "unreliable" failure mode). KEEP `tdd-guard@1.6.8` as a THIN complementary
  semantic net for now, but the ROADMAP is to progressively expand deterministic coverage so even free/weak executors
  are corralled deterministically. This sharpens the whole study's thesis.

- **2026-06-22 (BUILD T1–T6 COMPLETE).** 25/0 across the 5 tdd units. Candidate list C8/C3/C6/C7 all ✔. Commits
  5eb25d9 (T1), c6bfc1e (T2), 9c1f365 (T3), 6b76887 (T4 hookify), 5da9e44 (T5). Deferred (flagged): live
  `tdd-guard-wrapper.sh` wiring + hookify-rule activation policy. **NEXT: T7 MASTER AUDIT (verification + independent
  review + hookify/context7/perplexity/gentleman-book grounding).**

- **2026-06-22 (T7 MASTER AUDIT + Claude-Code source introspection).** Opus independent review + ast-grep/rg
  introspection of the REAL Claude Code source (`docs/claw-research/Claude-Code/src`, 1332 .ts).
  **Claude-Code hook-contract findings (applied):**
  - `src/schemas/hooks.ts:25` `permissionBehavior = z.enum(['allow','deny','ask'])`; precedence **deny > ask > allow**
    (utils/hooks:1283). PreToolUse emits `hookSpecificOutput.permissionDecision` ∈ {allow,deny,ask}; top-level
    `decision:"block"` is **DEPRECATED for PreToolUse** — a wired hook must emit `permissionDecision`.
  - Claude Code itself uses `'ask'` for borderline bash (e.g. dangerous `sed` write ops `w/W/e/E`) — validates our
    "escalate, don't silent-allow" stance. Bash field = `tool_input.command` (z.string). exit code 2 = blocking error.
  - **BIG VALIDATION:** our Verdict {block, allow, needs-human-review} maps EXACTLY to {deny, allow, ask}. APPLIED:
    added `toPermissionDecision()` + `PermissionDecisionSchema` in `tddContracts.ts` (block→deny, allow→allow,
    needs-human-review→**ask**) so the deferred T3 wiring emits the canonical contract. 
  **Audit remediation (RED-first, all green — 28/0):**
  - **C1 (CRITICAL, fixed):** test-counter deduped by line → same-line cramming (`test('a'); test('b')`) counted 1 =
    false-ALLOW gate bypass. Fixed: dedup by `range.byteOffset.start` (unique per match). Gate now blocks it end-to-end.
  - **I1 (fixed):** hookify bypass rule extended to `tee`/`dd of=`/`cp`/`mv`/`>|` (+`cat`); message documents it is a
    **denylist (defense-in-depth, NOT airtight)** — interpreter writes (`python -c`/`node -e`) need a permissions allowlist.
  - **I2 (fixed):** `.tsx`/`.jsx` undercount — widened `TddLang` + `TddLangSchema` to ts/js/tsx/jsx.
  - **M4 (fixed):** corrected the status-vs-stdout comment in tddTestCounter.
  - **I3 (NOTED, hygiene):** the T5 commit (5da9e44) swept in unrelated `dash`/dashboard package.json scripts — I
    staged the whole (already-dirty) package.json instead of the zod hunk. Not breaking; lesson recorded: stage hunks
    for shared files. **M1 (FLAGGED, important):** the deterministic engine T1–T6 is built+tested but NOT yet wired into
    the live `.claude/hooks/tdd-guard-wrapper.sh` — **it does not ENFORCE yet**; wiring is the one careful deployment
    step that makes it real (emit `permissionDecision` per the contract above), deferred to avoid breaking this session.

- **2026-06-22 — VERDICT: T1–T7 COMPLETE, audit-remediated, Claude-Code-contract-validated.** 28/0; clone READ-ONLY;
  no napi dep; SP3 frozen at 425de62. Remaining real-world steps are operator-owned: (1) wire `tddPreCheck` into the
  live hook using `toPermissionDecision` → `permissionDecision`; (2) hookify-rule enablement policy; (3) T6 keep-vs-
  replace (decided: deterministic-first, keep tdd-guard@1.6.8 as a thin net for now).

## 7. The `/goal` prompt
Output to the operator this session (kept here for resume). See chat / `2026-06-22-INGEST-RESEARCH-SPEC-LOOP.md`.
