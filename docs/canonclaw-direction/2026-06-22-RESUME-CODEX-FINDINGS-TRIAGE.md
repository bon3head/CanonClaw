# ⏩ RESUME PRIMER — Codex-findings triage + Wave-1 fix build (2026-06-22)

> **READ THIS FIRST on resume.** Self-contained handoff. Composed at **HEAD `1957a7d`**, branch
> `feature/tier5-agent-integration`, repo `/home/justin/projects/CanonClaw` (WSL). Session paused at 92% limit / <25%
> monthly — **mid-triage of the Codex adversarial audit, about to start fixing the verified-real findings.**

---

## 0. THE ONE-LINE STATE
The deterministic TDD-corralling layer's **C1 is fixed+shipped** (`5d21492`); a cross-agent **Codex audit produced 12
findings** (`docs/canonclaw-direction/2026-06-22-CODEX-ADVERSARIAL-AUDIT-LEDGER.md`); I had just **read all 12** and was
about to **validate each (receiving-code-review: verify-before-accept) and fix the real ones**, starting with the
NEW criticals (secrets-in-untracked-docs, alias false-ALLOW) then the known Wave-1 set (C2/I2/C3/M2).

## 1. USER INTENT (verbatim, current)
> "Codex has important findings. Read them all and make necessary validation + changes using code and available
> documentation server/tools." → Triage every Codex finding against the codebase, push back on anything wrong, and
> **make the necessary code changes** (RED-first, one commit each) grounded in tools (context7 / perplexity / ast-grep).

Standing directives from this session (still in force): run agentically via tool calls; use sequentialthinking 2–3×
on big tasks; ground fixes with context7 (exact API) + perplexity (architecture) + empirical probe BEFORE coding;
record-to-dated-MD as you go; RED-first under tdd-guard; one logical unit = one commit; stage explicit files (never
`git add -A`); never `--no-verify`; FREE models only; secrets only from `/mnt/c/_DEVELOPMENT/.secret/`, never
logged/committed; `.facts` only via `facts:stage/promote/demote`; NO `git push` w/o explicit auth; clone
`tools/tdd-guard/` + `docs/claw-research/**` strictly READ-ONLY; `Co-Authored-By: Claude Opus 4.8`.
**Commit-message caveat (learned this session):** our own `block-tdd-bypass` hookify rule scans the Bash command, so a
commit message containing `printf … > x.ts` / a `.ts` literal after a shell verb / a `cat <<EOF` heredoc gets BLOCKED —
use multiple `-m` flags and avoid source-extension literals + shell-verb+redirect substrings in commit messages.

## 2. WHAT THIS ARC IS (context)
Deterministic TDD-corralling layer = clean-room of TDD-Guard's deterministic pieces; **AI-judge core REJECTED** (the
LLM never decides a verdict; ambiguous → `needs-human-review`). **Sacred invariant: a false-ALLOW (gate lets through /
undercounts what it should block) is THE catastrophe** — rank everything by closeness to a silent bypass. Sits in the
CanonClaw architecture as the INFRASTRUCTURE PreToolUse adapter to the deterministic DOMAIN (the Agentic Fact Sheet).
Architecture was independently VALIDATED this session (gentleman-book + perplexity) — see
`2026-06-22-CANONCLAW-PROJECT-OVERVIEW-VALIDATION.md`.

## 3. CODEX FINDINGS — TRIAGE PLAN (verify each before accepting; many == our prior zero-trust review)

| Codex | == prior | Verified? | Stance + action |
|---|---|---|---|
| **F1 secrets in untracked docs** (`docs/agent-docs/ANTIGRAV_SESSION-ASH Audit Gaps … Independent Research.md` ~:1450/:1605/:4064/:4219) | NEW | re-verify with `rg` | **CRITICAL, accept if confirmed.** Treat as compromised → **operator must rotate** those keys. Scrub/rewrite or delete the file. The file is UNTRACKED (won't commit) but the raw bodies are on disk. Add a secret-scan that includes untracked docs. **Do NOT print the key bodies.** |
| **F4 alias false-ALLOW** (`tddTestCounter.ts`; `import {test as t}` / `const t=test` count 0) | extends **C1** | re-verify probe | **CRITICAL, accept.** C1 fixed root `test`/`it` forms but aliases still undercount → false-ALLOW. **Fix: detect a `bun:test` import alias / `const x = test\|it` and escalate to `needs-human-review` (or block); document only truly-dynamic residue.** RED-first. (I previously logged this as a "residual static limit" — Codex is right that alias imports are common enough to require fail-safe, not just a doc note.) |
| **F5 maxBuffer fail-open** | **C2** | known+verified | **CRITICAL, accept.** Set bounded `maxBuffer` (e.g. 64MB) + make `tddPreCheck` catch TOTAL → any spawn/parse/status anomaly = `block`. RED-first (ENOBUFS/killed/stderr cases). |
| **F8 `toPermissionDecision`→undefined** | **I2** | known+verified | **Important, accept.** Add `default: return "deny"` + exhaustiveness guard. RED-first. |
| **F9 status-blind no-match conflation** | **C3** | known | **Important, accept (severity already debated → Important).** Branch on `res.status` (≥2 + empty stdout + stderr = scanner error → block); preserve clean no-match (`[]`). RED-first. |
| **F11 type duplication** | **M2** | known+verified | **Minor, accept.** Single source: import `z.infer` types from `tddContracts.ts`; delete hand-written `TddLang`/`Decision`/`Verdict`/`PreCheckInput` dups. |
| **F3 hook not wired** | **M1** | known | **CRITICAL but OPERATOR-GATED.** The live `.claude/hooks/tdd-guard-wrapper.sh` still execs upstream tdd-guard; the deterministic adapter is NOT on the runtime path. Wiring design = cleanroom-study §8 + review-ledger §7. **Do not wire without explicit operator approval (guards the agent's own edits — risky live).** |
| **F10 denylist gap** | **I3** | known | **Important.** Real fix = a Claude **permissions allowlist** (operator decision); broaden denylist only as defense-in-depth. |
| **F2 missing categorical E2E tests** (`.facts:749-773` reference absent `tests/ash/e2e/*`) | NEW | re-verify `ls tests/ash/e2e` | **CRITICAL completion gap, accept.** The `## ash categorical superiority — e2e` facts are `@spec` with NO test files → the "better than OpenClaw" gate is unproven. **Large separate effort** (token forgery, header spoof CVE-2026-44118, TOCTOU symlink, audit tamper, egress kill, runaway loop). Scope as its own spec→plan→build; do NOT promote facts until commands pass. |
| **F6 9 test failures** (`bun test tests/scripts/ tests/ash` = 724/9) | NEW | **RE-VERIFY — likely fewer now** | **Important.** Codex ran BEFORE my `ba96b56` check-api-keys fix; some of its "4 live check-api-keys failures" are now GREEN (tests/scripts/ is 180/0). Re-run `bun test tests/scripts/ tests/ash 2>&1 | tail`; triage the remaining (dashboard integration, 3 `runTdd`, missing frontend mirror file). Split live/env tests from deterministic CI. |
| **F7 tsc fails** (missing `bun` type def + `baseUrl` TS5101 deprecation) | NEW | verified by Codex | **Important.** Add the Bun types dev-dep (`@types/bun` or `bun-types`) and/or fix `tsconfig.json:7,:14` (`baseUrl` → `paths`-relative or `ignoreDeprecations`). Makes the project typecheck credible. |
| **F12 completion overstatement** (`CANONCLAW_MASTER_TIMELINE.md:110-119`, `SP1…REPORT.md:115-118`) | NEW | accept | **Minor doc-sync.** Separate "unit-level layer complete" from "assembled E2E complete"; require E2E evidence before strong wording. |

**Codex DISPROVED / verified-sound (trust, don't re-litigate):** C1 root-form fix holds; Fact Sheet `pipeline.ts:14-21/31-35`
aggregates fail-closed; advisory LLM layers (round-trip, judge) never decide a hard pass (`fullGate.ts:18-23`,
`judge.ts:91-99` → needs-human-review); `validateStage.ts:16-21` uses exact normalized text for code patches;
test-quality lint exists + is tested.

## 4. EXACT NEXT ACTIONS (the build I was about to start — in priority order)
1. **F1 (security, do FIRST):** `rg -n "gsk_[A-Za-z0-9]{20,}|sk-or-v1-[A-Za-z0-9]{20,}|AIza[A-Za-z0-9_-]{20,}|AQ\.[A-Za-z0-9_-]{20,}" "docs/agent-docs/ANTIGRAV_SESSION-ASH Audit Gaps — Independent Research.md"` to confirm (don't echo bodies). If real → **tell the operator to ROTATE those keys**, then scrub/delete the file. Add an untracked-docs secret scan (extend the existing check). This is the top finding.
2. **F4 (alias false-ALLOW):** RED-first — add a test: `tddPreCheck` on `import {test as t} from "bun:test"; t("a",…); t("b",…); t("c",…)` must NOT return `allow` (expect `needs-human-review` or `block`). Implement: in `tddTestCounter`/`tddPreCheck`, detect a `bun:test` import-with-alias or `const <id> = test|it` and, when present, escalate (since the counter can't see aliased calls). Verify; commit.
3. **F5/C2** maxBuffer + total fail-closed catch (RED-first) → commit.
4. **F8/I2** `toPermissionDecision` default-deny + assertNever (RED-first) → commit.
5. **F9/C3** status-aware fail-closed (RED-first) → commit.
6. **F11/M2** single-source types via `z.infer` → commit.
7. **F7** Bun types / tsconfig fix → commit (makes tsc green).
8. **F6** re-run the slice, triage remaining real failures, split live/CI.
9. **Ledger sync (small):** update `…-ZEROTRUST-REVIEW-LEDGER.md` §6 — C1 row Action cell still says "RED-first build pending"; change to **"✅ FIXED `5d21492`"**. (Auditor flagged this.)
10. **F2 / F3 (large / gated):** F2 categorical-E2E = its own spec→plan→build; F3 hook-wiring = operator-gated. Surface, don't auto-do.

Ground each fix with context7 (exact ast-grep YAML / bun:test / Zod API) + an empirical ast-grep probe before coding,
per the proven fix-design loop (`2026-06-22-INGEST-RESEARCH-SPEC-LOOP.md` §"FIX-DESIGN grounding").

## 5. CURRENT BUILD STATE (verified facts)
- **HEAD `1957a7d`** on `feature/tier5-agent-integration`. Recent: `1957a7d` Codex prompt · `ba96b56` key-test robustness + maskSecrets leak fix · `5d21492` **C1 fix** · `05c11b1` project-overview validation · `3b0d000` C1 research · `804ec7b` review results.
- **TDD units: 29/0.** `tests/scripts/`: **180/0** (after the `ba96b56` fix — the old "2 perpetual fails" are gone).
- **C1 = FIXED** (single `ast-grep scan --inline-rules` YAML rule: `kind: call_expression` + `has:{field:function,regex:"^(test|it)\b"}`, byteOffset-deduped; end-to-end blocks 3 hidden `test.failing`). No `@ast-grep/napi` dep; AI-judge not ported; tdd-guard `{"guardEnabled":true}`; SP3 frozen at `425de62`; `.facts` untouched.
- **STILL OPEN:** C2/F5, C3/F9, I2/F8, I3/F10, M1/F3 (wiring, gated), M2/F11, + NEW F1/F2/F4/F6/F7/F12.
- **Env note:** `ANTHROPIC_API_KEY` unset → editing files does NOT trigger a paid AI-judge call (FREE-only safe; the wrapper passes through). `bunx` not on PATH — use `./node_modules/.bin/tsc`. The `facts` CLI shim points at a missing Windows module (WSL brittleness) — F6/Codex hit this; scope facts via the binary or skip.

## 6. KEY FILE POINTERS
- **Codex ledger (the findings):** `docs/canonclaw-direction/2026-06-22-CODEX-ADVERSARIAL-AUDIT-LEDGER.md`
- **Codex prompt (how it was run):** `docs/canonclaw-direction/2026-06-22-CODEX-ADVERSARIAL-AUDIT-PROMPT.md`
- **Zero-trust review ledger (our 3C/3I/3M triage + §7 C1 verified design):** `docs/canonclaw-direction/2026-06-22-TDD-GUARD-ZEROTRUST-REVIEW-LEDGER.md`
- **Cleanroom study (build history + §8 safe-wiring research):** `docs/canonclaw-direction/2026-06-22-TDD-GUARD-CLEANROOM-STUDY.md`
- **Project-overview validation:** `docs/canonclaw-direction/2026-06-22-CANONCLAW-PROJECT-OVERVIEW-VALIDATION.md`
- **Reusable loop / fix-design grounding (→ future skill):** `docs/canonclaw-direction/2026-06-22-INGEST-RESEARCH-SPEC-LOOP.md`
- **Approved spec:** `docs/superpowers/specs/2026-06-22-tdd-guard-cleanroom-deterministic-design.md`
- **Code under fix:** `scripts/lib/tddTestCounter.ts`, `tddRules.ts`, `tddPreCheck.ts`, `tddContracts.ts`; `.claude/hookify.block-tdd-bypass.local.md`; tests `tests/scripts/tdd*.test.ts`. Live hook (gated): `.claude/hooks/tdd-guard-wrapper.sh`; emit pattern reference: `.claude/hooks/protect-facts.sh`.
- **F1 secrets file (untracked, READ to verify, do NOT echo bodies):** `docs/agent-docs/ANTIGRAV_SESSION-ASH Audit Gaps — Independent Research.md`
- **F2 categorical gate:** `.facts` `## ash categorical superiority — e2e` (≈ `:749-773`); contract `AGENTIC_CONTRACT.md:35-49`.
- **F7 typecheck:** `tsconfig.json:7,:14`; `package.json` devDeps.
- **Memory (auto-loads):** `~/.claude/projects/-home-justin-projects-CanonClaw/memory/tdd_guard_cleanroom_study.md` (mirrors this arc).

## 7. ACTIVE CONTROLS
Two record-only `/loop` auditors fire on a schedule (answer with the drift table only, don't build on a fire):
`a8aa63d4` (15m, T1–T6 impl auditor) + `e0642589` (20m, review-phase auditor). Retire with `CronDelete` when the arc closes.

## 8. RECEIVING-CODE-REVIEW DISCIPLINE (for the Codex findings)
External findings = suggestions to VERIFY, not orders. Re-confirm each probe against the codebase before accepting;
push back with technical reasoning where wrong-for-stack; no performative agreement; fix one-at-a-time, RED-first, each
its own commit; disproving a finding is a valid outcome. Codex is a non-self-confirming cross-agent reviewer (the
architecture itself advocates this) — its 12 findings are credible but still earn verification.
