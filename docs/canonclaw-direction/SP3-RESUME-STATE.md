# SP3 Resume State — READ FIRST (supersedes root SESSION_RESUME_PRIMER for SP3)

> Authoritative resume point for the **Decoupled SP3 Integration**, as of 2026-06-21 (90% session checkpoint).
> Branch `feature/tier5-agent-integration`, **NOT pushed**. Pillars in `docs/canonclaw-direction/`.

## ⏯ TL;DR — where we are
The **decoupled SP3 base architecture is BUILT and e2e-PROVEN LIVE.** Inference ⊥ execution: a LiteLLM proxy
serves free models; OpenCode (the designed primary executor) runs bounded tasks; the Fact-Sheet gate validates.
**No A0 in the path** (A0 = legacy fallback adapter only).

## ✅ Verification gate (run first)
```bash
git log --oneline -3                       # HEAD = 77d32b5 (+ any later doc commits)
cat .claude/tdd-guard/data/config.json     # {"guardEnabled":true}
bun test tests/ash/inference tests/ash/executor tests/ash/orchestration tests/ash/factsheet 2>&1 | tail -3  # 140 pass / 0 fail
```
Do NOT run bare `bun test` (it traverses the gitignored `docs/claw-research/oss-harness/` clones). Pre-existing
non-SP3 fails (tests/ash/safety/bash-parser/mirror, tests/ui Playwright, live docker/A0) are environmental.

## What's DONE (commits `787b1e0..77d32b5`, all TDD/strict, controller-verified)
- SP3 spine (8 commits): `freeOnlyGuard` → `InferencePort`+`LiteLLMAdapter` → `ExecutorPort`+`OpenCodeAdapter` →
  `planExecuteLoop` → `A0Adapter` (legacy) → `validateStage` (Agentless) → `runGatedTask` (failing-test-first).
- Inference port LIVE: LiteLLM proxy (`.venv/bin/litellm` 1.89.2) boots, `/v1/models` free-only, live generation
  proven; config pinned to **live-verified** free ids + a **Gemini rotation group** (3 keys; chat=gemini-flash-latest,
  util=gemini-3.1-flash-lite) + `free-any` (`openrouter/openrouter/free`). `infra/litellm/litellm-config.yaml`.
- **FULL e2e PROVEN:** RED(failing test) → OpenCode (1.17.9, `~/.opencode/bin/opencode`, installed in WSL) wrote
  `add.ts` on a FREE model via the proxy (cost 0) → gate `bun test` GREEN → mutation(a+b→a-b)→RED→restore→GREEN.

## CURRENT TASK (in progress) — v2 OpenCode adapter + curated plugins
Spec + TDD-build **`OpenCodeServerAdapter`** (behind the existing ExecutorAdapter port; keep `OpenCodeAdapter`
run-mode as fallback): `opencode serve` + `@opencode-ai/sdk` → `session.prompt({format:json_schema})` +
**`GET /session/:id/diff`** (clean diff, kills the git-snapshot hack) + abort/timeout/cleanup/fallback;
**plugins optional/degradable** (a plugin load failure must never fail the run). Design + full OpenCode docs +
plugin triage: **`OPENCODE-INTEGRATION-REFERENCE.md`** (§8 adapter design, §9 plugin loading/hooks).
- **Hallucination verdict (adversarial):** abatement = external gate (done) + grounding (built-in LSP +
  oh-my-opencode LSP/AST tools + Layer-D) + context discipline — NOT plugin count. Adopt few, skip ~25.
- **Plugin triage (npm-VERIFIED 2026-06-21):** ADOPT = `oh-my-opencode` v4.12.1 (grounding tools; cherry-pick),
  `opencode-vibeguard` (secret redaction), one auth plugin (`opencode-gemini-auth`/`antigravity-auth` — *only if free*),
  `opencode-pty` (maybe). DROPPED = type-inject/dynamic-context-pruning/shell-strategy (NOT on npm), worktree (TUI-only).
- **Next steps:** (1) clone `oh-my-opencode` (code-yeongyu/oh-my-openagent) + `opencode-plugin-template` (zenobi-us) into
  `docs/claw-research/oss-harness/` (gitignored; add to MANIFEST) → inspect real tools/config; (2) quick Perplexity +
  Gentleman grounding; (3) write the v2 adapter SPEC (brainstorm→spec); (4) plan + subagent-driven TDD build;
  (5) optionally one custom CanonClaw plugin (`facts_context` + `.env`-block via `tool.execute.before`; gate EXTERNAL).

## OPEN OPERATOR ACTIONS
- 🔑 **ROTATE the pasted keys** — 6 OpenRouter `sk-or-v1-*` + 1 Gemini `AQ.*` are in chat history (compromised). Used
  in-process only; **none committed** (`git grep` clean; A0 token literal scrubbed from the tree).
- A0/KAME Gemini already wired by operator (3 keys + KAME verbose). Funnel: `ccb0e06028b3.tail76011c.ts.net`.
- Keys file: `/mnt/c/_DEVELOPMENT/.secret/accs_n_keys_AI.txt` (+ `GEMINI_API_INFO.txt`).

## Canonical docs (read in this order)
`SP3-RESUME-STATE.md` (this) → `CANONCLAW-DIRECTIVES-AND-CONTEXT.md` (law) → `OPENCODE-INTEGRATION-REFERENCE.md`
(adapter v2 + plugins) → `PROVIDER-MODELS-REFERENCE.md` (live models/keys) → `ADOPTION-LEDGER.md` → `FINDINGS-LOG.md`
(Entries A–N) → `../superpowers/plans/2026-06-20-canonclaw-direction-master-plan.md`. SDD progress ledger:
`.git/sdd/progress.md` (SP3 section). Constraints: tdd-guard strict, free-only, no key literals, no `git push` w/o auth,
Co-Authored-By: Claude Opus 4.8. The `/loop` SP3 enforcer (`12cf6217`) is session-only (re-arm via `/loop` on resume).

## Not yet "verified" (the bar)
v2 adapter built + an independent whole-branch review (AGENTIC_CONTRACT §5) + operator key rotation. The hard proof —
free-agentic-coding works end-to-end without hallucination slipping the gate — is **already demonstrated live**.
