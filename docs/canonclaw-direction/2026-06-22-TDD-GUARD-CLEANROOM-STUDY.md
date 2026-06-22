# TDD-Guard Clean-Room Integration Study — WORK STATUS + BOM

> **Started:** 2026-06-22. **Separate** from `FACTS_TEST_WORK_STATUS.md` (SP3) and the openrouter BOM — do NOT
> overwrite those. Append-only; dated entries. **Companion workflow doc:** `2026-06-22-INGEST-RESEARCH-SPEC-LOOP.md`.
> **Driver:** the `/goal` prompt derived this session (see §7). **Source (READ-ONLY):** `tools/tdd-guard/` (v1.6.9, git `b76b571`).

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

---

## 4. CLEAN-ROOM CANDIDATE LIST (SEED — ordered; finalized after the reasoning loop; mark as porting proceeds)

> Provisional. The reasoning loop (Perplexity + gentleman-book + sequentialthinking) decides IF + HOW DEEP each goes.
> Status legend: ⬜ not started · 🔍 under research · ✅ decided-port · ❌ decided-skip · 🔨 porting · ✔ ported.

| # | TDD-Guard source | Candidate value to CanonClaw | Status |
|---|---|---|---|
| C1 | `src/hooks/*` (PreToolUse parse/process, 15 files) | Richer TS hook architecture vs CanonClaw bash hooks | ⬜ |
| C2 | `src/processors/testResults/*` + `reporters/*` | Multi-framework test-state ingestion vs single bun shim | ⬜ |
| C3 | `src/validation/prompts/*` (TDD rule set) | Source of *deterministic* TDD rules for the gate (NOT the AI-judge) | ⬜ |
| C4 | `src/validation/context/*` (operation formatting) | Structured change-context for the Fact Sheet | ⬜ |
| C5 | `src/storage/*` + `src/guard/*` (state, enable/disable) | Hardened guard-state mgmt vs `config.json` toggle | ⬜ |
| C6 | `docs/enforcement.md` anti-bypass denials | Generalize `protect-facts` bypass blocking | ⬜ |
| C7 | `src/contracts/{types,schemas}` (Zod) | Typed+runtime-validated hook contracts | ⬜ |

---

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

## 7. The `/goal` prompt
Output to the operator this session (kept here for resume). See chat / `2026-06-22-INGEST-RESEARCH-SPEC-LOOP.md`.
