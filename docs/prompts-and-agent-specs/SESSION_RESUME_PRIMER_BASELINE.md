# TITLE SESSION RESUME PRIMER BASELINE ASH / CanonClaw

## Primer role

Session resume primers exist so the next agent (or the next human at the keyboard) can pick up cold without re-deriving project state from raw commits, logs, or test output. Each primer should let a reader answer four questions within 60 seconds of opening it: **What did the last session do? What am I picking up? What was deferred and why? What constraints govern the next move?** Primers also pin down operational invariants the next agent must respect and point to the specific files, tests, and fact IDs that matter for the resume.

The primer is supplementary to `.facts` — it captures the **transient session state** that lives outside the ledger. When the primer disagrees with `.facts`, `.facts` wins; the primer should be updated to match.

## Normalized template

Every future primer should follow this structure. Section names are stable; section order is fixed.

```
# TITLE SESSION RESUME PRIMER ASH / CanonClaw - TLDR Status
**Created:** <ISO8601 date, end-of-session>
**Branch:** <branch>, <push-status>
**Phase:** <phase number/name, status>

## TL;DR Status
<2-4 sentences. The single most important "where things are" summary.>

## What This Session Did
<Numbered list or table of commits with one-sentence intent each. Include commit SHA, file scope, and the .facts entries each commit promoted from @spec to @implemented (if any).>

## What You're Picking Up
<Human-facing decisions pending: push/PR/merge? visual sanity-check? next phase start?>

## What Was Deferred
<Explicit list of things intentionally NOT done this session, with one-line reasons. Include both fact-level deferrals (e.g. v2 entries) and session-level deferrals (e.g. visual lab check requires human).>

## Operational Constraints
<Non-negotiables that must carry forward. Includes invariants (argv-only, no `shell:true`, verbatim-port discipline), workflow rules (TDD-first, never skip hooks, no push without instruction), and any session-specific lock decisions (e.g. xfail→skip, bun→node, /proc/self/environ payload).>

## Key File Paths
<Production code touched this session, test files added, and reference docs the next agent needs. Group by Phase X production / Phase X tests / Reference docs.>

## Facts / IDs Touched
<List of fact IDs promoted, added, or deferred this session, with line numbers in .facts. Include the section path so the next agent can `facts get <id>` or `facts list --section "<path>"` directly.>

## How to Resume
<Numbered list of concrete next-move steps. Should answer: "What do I read first? What do I run first? What do I decide first?">

## Known Non-Issues
<Things that look broken but are intentional. Stops the next agent wasting time investigating false alarms. e.g. "pre-existing untracked .venv/ — do not delete", "tokens.spec.js HTML-entity false positives — correctly ignored by test scope".>
```

## Current baseline primer

The following synthesizes the current state from `SESSION_RESUME_PRIMER.md` (Phase 3 end-of-session, 2026-05-22) and `CURRENT_WORK_STATUS.md` plus the post-Phase-3 work captured in `AGENTIC_LOOP_5-23.md` (Phase 5 SUB-E/SUB-F, 2026-05-23). It is offered as the current baseline content for a primer; a real per-session primer would be tighter and dated.

### TL;DR Status

Phase 3 (AST Lab Ingestion + Mirror Enforcement, branch `stage3-hub-manager`) is CLOSED with all 5 plan steps + 2 emergent steps committed; backend ASH suite is **CLAIMED** 392/0 and frontend vitest 44/0 as of 2026-05-22. Phase 4 (TS↔Python bridge v1) is CLOSED with 4 implemented bridge facts + 1 deferred orchestrator wiring fact. Phase 5 SUB-E + SUB-F (categorical-superiority gate setup, branch `feature/ash-bridge-v1`) is CLOSED with all `AGENTIC_LOOP_5-23.md` gates `[x]`; ash router proxies to the Bun sidecar, Playwright golden-path verifies the gate denies `cat /proc/self/environ`, and the 12 deferred-v2 attack classes are recorded in `.facts` lines 774–809. Both branches are **local-only**.

### What This Session Did (synthesized, last sessions chronological)

| Commit | What | Notes |
|---|---|---|
| `34955ac` | Phase 3 Steps 1 + 1.5 + 1.6 — Mirror enforcement + verdict honesty + deterministic optimization toolkit | 20 files. New `tests/ash/safety/bash-parser/mirror.test.ts` (SHA256 backend↔frontend), `AstWorker.ts` advisory-speed labels, `lab-instrumentation.ts` (byte-read + regex counters + tree metrics), `AstLab.vue` OPTIMIZATION_METRICS panel + heat-map. |
| `bf17db1` | Phase 3 Step 2 — checkSemantics verbatim port | CC `ast.ts` lines 2055–2679 → `src/ash-core/safety/bash-parser/check-semantics.ts`. 32 tests. |
| `89f401b` | Phase 3 Step 3 — ApprovalGate wire-up behind `ASH_BASH_GATE` flag | `parseShellCommand → extractSimpleCommands → checkSemantics`. Fail-closed at both `approve()` and `dispatch()`. 15 tests. |
| `4e32505` | Phase 3 Step 4 — Pathological-input stress test | 11 cases (50-deep nested if, 500x pipeline, large heredoc, 10k-deep arith subscript, 8500 semi-separated commands, etc.). |
| `ebd5c1a` | Phase 3 Step 5 — De-flake FinalizationRegistry memory-zeroization test | `Bun.gc(true)` + scoped allocation + 20-attempt retry loop. |
| `1c826ce` | Phase 3 post-verification log | Tokens audit + dev server boot. |
| `751f54e` | Phase 3 UI hotfix — bottom panels layout | From user screenshot. |
| `f9f7474` | Phase 5 SUB-E — FastAPI ash router + Playwright HTTP golden path | `stack/ai-hub-manager/backend/routers/ash.py` (~58 LOC), `deps.py +14 LOC`, `main.py` router include, `tests/backend/test_ash_router.py` (5 tests), `frontend/playwright.config.ts`, `frontend/tests/e2e/api-golden-path.spec.ts`. Uses `action_class: "shell.run"` (NOT `"bash"` — the gate predicate is `startsWith("shell")`). |
| `4f59bca` | Phase 5 SUB-E Perplexity flake fix | `port:` → `url:` HTTP-readiness for both webServers in `playwright.config.ts`. |
| `6da9da9` | Phase 5 SUB-E code-quality review fixes | Yield-based `get_ash_bridge_client`, tightened 502 assertion, field-passthrough assertions, stripped Phase labels. |
| `56146d9` | Phase 5 SUB-F — 12 `[spec, e2e, openclaw, deferred, v2]` entries + line-825 split + final work-status | `.facts` lines 774–809 added; line 825 split into `@implemented` proxy-route + `@deferred` orchestrator wiring. Work-status: `docs/agent-docs/work-status-2026-05-23_224846-phase5-e2e-gate.md` (199 lines). |
| `6a0d808` | Close out `AGENTIC_LOOP_5-23.md` GATE 2 and GATE 3 | All boxes `[x]` with evidence. |
| `6c3a7b9` | Session resume primer for design phase | Documentation only. |
| `40dcfab` | E2E UI testing and secure test-auth policy spec | Documentation only. |

### What You're Picking Up

1. Push / PR / merge decision for `stage3-hub-manager` (7 commits) and `feature/ash-bridge-v1` (4+ commits beyond Phase 4). Both local-only. Project rule: no push without instruction.
2. Phase 5b orchestrator wiring decision — wire `AshBridgeClient.approve` into `stack/ai-hub-manager/backend/services/run_state.execute_run` before sandbox dispatch. This closes the deferred bridge fact at `.facts` line 866.
3. Visual sanity-check at `/lab` route — Phase 3 hotfix `751f54e` based on screenshot; Claude could not verify visually. Open `cd stack/ai-hub-manager/frontend && npx vite dev` and inspect the OPTIMIZATION_METRICS panel + heat-map.
4. Categorical-superiority next-step decision — the 8 `[spec, e2e, gate]` facts in `## ash categorical superiority — e2e` (lines 752–773) are the AGENTIC_CONTRACT final-mandate bar. None are implemented. Choose the next one and start a TDD cycle.

### What Was Deferred

- The 12 v2 attack classes recorded in `.facts` lines 774–809 (egress to /dev/tcp & /dev/udp, nc -e, curl | sh, audit-log truncate/redirect/symlink, header spoofing, /proc/*/mem, zsh setopt, infinite-loop DoS, etc.) — locked decision: SCOPE-not-EXTEND, no new check-semantics rules in v1.
- Orchestrator wiring (line 866) — Phase 5b scope. Direct proxy route already works; run/sequence/HITL flow still uses the Phase 8.5 Redis HITL gate.
- CC source tree (`docs/claw-research/Claude-Code/`) re-checked-out per Phase 3 plan but NOT committed (~200MB; pre-approved working-tree-only).
- OPTIMIZED_CLONE / UNSAFE_OPTIMIZATION lab verdicts removed because single-sample timing data was not statistically valid. Speed numbers are now labeled `SPEED_ADVISORY: single-sample, not significance-gated`. The deterministic OPTIMIZATION_METRICS counters are the new "is this faster" answer.
- Visual lab verification on pathological inputs — programmatic stress test substituted for visual check; the mirror SHA256 test enforces equivalence.
- 7 `## e2e_harness_gates` adversarial-audit findings remain untagged — triage to `[spec, gate, …]` is open work.

### Operational Constraints

- **NO `shell:true`** — argv[] only.
- **Zero external npm imports** in `security-extract.ts` / `check-semantics.ts`.
- **Verbatim-port discipline** — when porting from CC `ast.ts`, byte-identical lines + source-line-range comments. The mirror SHA256 test enforces frontend worker = backend parser equality.
- **TDD-first** — failing tests before implementation. `.facts` only advances `@spec → @implemented` after green.
- **Phase 5 locked decisions** (do NOT loosen):
  - HYBRID test architecture (pytest matrix proves WHAT, 1 Playwright proves WHERE).
  - SCOPE not EXTEND (no new check-semantics rules in v1).
  - `@pytest.mark.skip + @pytest.mark.deferred` with empty pass body for deferred adversarial tests — NEVER `xfail` (xfail-in-CI would execute the fork bomb / reverse shell).
  - Playwright runtime is Node, not Bun.
  - Playwright payload is `cat /proc/self/environ`; expected denial substring is `Accesses /proc/*/environ which may expose secrets`.
  - Branch `feature/ash-bridge-v1` is local-only.
- **`action_class` must start with `"shell"`** — `action_class:"bash"` silently bypasses the gate; the predicate is `isShellAction().startsWith("shell")`. Use `"shell.run"` etc. (memory: `[[ash-gate-action-class]]`.)
- **NEVER skip hooks** (`--no-verify`).
- **NEVER force-push** to main/master.
- **`git commit` allowed; `git push` requires explicit user instruction.**
- **MCP usage:** TypeScript MCP working (use `mcp__typescript__get_diagnostics` before tests). Tree-sitter MCP variable across sessions; smoke-test before use. Perplexity MCP available for ground truth.
- **NEVER run blanket `facts check`** — always scope by `--tags`, `--section`, or `<id>`.
- **NEVER silently edit `.facts`** to make a failing command pass.

### Key File Paths

**Phase 5 production code (new this session group):**
- `stack/ai-hub-manager/backend/routers/ash.py` (~58 LOC)
- `stack/ai-hub-manager/backend/deps.py` (+14 LOC; `get_ash_bridge_client` factory, yield-based)
- `stack/ai-hub-manager/backend/main.py` (router include)
- `stack/ai-hub-manager/frontend/playwright.config.ts` (`url:` HTTP-readiness probes)
- `stack/ai-hub-manager/frontend/tests/e2e/api-golden-path.spec.ts`

**Phase 5 tests:**
- `stack/ai-hub-manager/tests/backend/test_ash_router.py` (5 tests)
- `stack/ai-hub-manager/frontend/tests/e2e/api-golden-path.spec.ts` (1 test)

**Phase 3 production (still load-bearing):**
- `src/ash-core/safety/bash-parser/check-semantics.ts`
- `src/ash-core/safety/approval-gate.ts` (with `{ enableBashGate? }` opt + `checkBashPayload` private method)
- `stack/ai-hub-manager/frontend/src/workers/lab-instrumentation.ts`
- `stack/ai-hub-manager/frontend/src/workers/AstWorker.ts`
- `stack/ai-hub-manager/frontend/src/components/AstLab.vue`

**Phase 2 production (load-bearing baseline):**
- `src/ash-core/safety/bash-parser/bashParser.ts` — verbatim CC port; mirror'd by the frontend worker.
- `src/ash-core/safety/bash-parser/parse-result.ts` — `parseShellCommand` fail-closed wrapper.
- `src/ash-core/safety/bash-parser/security-extract.ts` — `extractSimpleCommands`.

**Phase 4 production (load-bearing baseline):**
- `src/ash-core/bridge/sidecar.ts`
- `stack/ai-hub-manager/backend/services/ash_bridge.py`

**Reference docs (read these in resume order):**
- `docs/agent-docs/HOW-TO-USE-FACTS.md` — facts CLI contract.
- `docs/agent-docs/AGENTIC_LOOP_5-23.md` — Phase 5 execution log (all gates `[x]`).
- `docs/agent-docs/work-status-2026-05-23_224846-phase5-e2e-gate.md` — Phase 5 final work-status (199 lines).
- `docs/agent-docs/ASH-Implementer-Handoff-Workflow.md` — locked decisions.
- `AGENTIC_CONTRACT.md` — the final-mandate categorical-superiority gate.
- `docs/phase5-proof-contract.md` — per-primitive mapping for Phase 5.
- `docs/ASH_MASTER_COMPENDIUM_v3.0.md` — conceptual truth for invariants and modules.

### Facts / IDs Touched (synthesized across last sessions)

Phase 3 promoted 5 facts to `@implemented` (mirror enforcement, checkSemantics, bash-gate wire-up, pathological stress, memory-zero flake fix) — `.facts` lines 836, 840, 843, 846, 849.

Phase 4 added 4 implemented bridge facts at `.facts` lines 854, 857, 860, 863.

Phase 5 SUB-F added 12 `[spec, e2e, openclaw, deferred, v2]` facts at `.facts` lines 774–809 (egress_dev_tcp, egress_netcat_exec, egress_curl_pipe_to_shell, audit_log_truncate, audit_log_redirect, audit_log_symlink, header_spoofing, token_forgery_via_cmdsub_in_header, proc_self_mem_read, zsh_setopt_builtin, newline_hash_hide_trick, infinite_loop) and split line 825 into `@implemented` proxy-route + `@deferred` orchestrator wiring.

Section path: `# ash categorical superiority — e2e` and `# ASH Phase 4 — TS↔Python Integration Bridge (v1: POST /v1/approve)`.

### How to Resume

1. Read this primer in full.
2. Read `AGENTIC_LOOP_5-23.md` if you need the Phase 5 evidence chain.
3. Verify the test baseline if you have not done so this session: `bun test tests/ash tests/ui` (expect 403/0), `cd stack/ai-hub-manager && uv run pytest tests/backend -q` (expect 67/0), `cd stack/ai-hub-manager && uv run pytest tests/e2e -q` (expect 15 pass, 12 skip, 0 fail), `cd stack/ai-hub-manager/frontend && npx vitest run` (expect 44/0), `cd stack/ai-hub-manager/frontend && npx playwright test` (expect 1/0). If any drift, STOP and report before proceeding.
4. Decide the branch disposition for `stage3-hub-manager` and `feature/ash-bridge-v1`. Explicitly tell Claude: push, open PR, merge, or hold.
5. Pick the next strategic step: Phase 5b orchestrator wiring (closes line 866), or start the first `[spec, e2e, gate]` categorical-superiority fact (one of lines 752–773), or triage the 7 untagged `[gate, …]` adversarial-audit findings.

### Known Non-Issues

- Pre-existing untracked files: `.venv/`, `.claude/`, `.pi/`, `outputs/`, `storage/`, `temp_fake_data/`, `recall_secret.py`, `vendor/`, `tools/`, an orphan `C\357\200\272...security-extract.ts` (botched Windows-path-as-filename redirect in an earlier session), `"package - Copy.md"`, `"src/ash-core/ko/*- Copy.md"`. All untracked before recent sessions and deliberately not added to any commit. Do not delete without explicit instruction.
- `tests/tokens.spec.js` regex matches `&#9619;` / `&#9888;` / `&#9658;` in templates are HTML entity references in `<template>`, not styles — false positives correctly ignored because the test only inspects `<style>` blocks.
- `bun.lock` and `package.json` showing as modified in `git status` are pre-existing from prior sessions.
- Tree-sitter MCP variable across sessions — if missing, restart Claude Code or smoke-test per `CLAUDE.md` before assuming it is broken.

## Ambiguities and drift

Primers in this project have historically drifted from `.facts` and from each other for three reasons:

1. **Multiple primers in parallel.** `SESSION_RESUME_PRIMER.md` at the repo root (Phase 3, 2026-05-22) and `docs/agent-docs/SESSION_RESUME_PRIMER_DESIGN_PHASE.md` (Phase 5 design phase, post-2026-05-23) both exist. The repo-root primer is older but more prominently placed. Future primers should pick one location and supersede the others explicitly, e.g. "supersedes any prior primer at this path."
2. **Counts that go stale.** Test counts (`392/0`, `44/0`, `67/0`) and lifecycle counts (`90 implemented / 82 spec / 7 gate` from the 2026-05-21 inventory) are point-in-time snapshots. Within days of being written they may not match `.facts` or test reality. Primers should label every count as `CLAIMED as of <date>` and the resume procedure should always include a verification step before any action that depends on the count.
3. **Phase boundaries blur.** Phase 3 close-out and Phase 5 SUB-E/SUB-F overlap in time on different branches. The Phase 3 primer references `stage3-hub-manager`; the Phase 5 work happened on `feature/ash-bridge-v1`. Future primers should always lead with branch + phase in the header so the reader can quickly tell which timeline they are on.

**Resolution rule for future primers:** when this primer disagrees with `.facts`, trust `.facts` and update the primer. When this primer disagrees with the most recent `AGENTIC_LOOP_<date>.md`, trust the loop file (it is closer to the actual execution evidence). When two primers exist at different paths, the newer one wins, but it must explicitly say "supersedes `<path>`" or the next agent has no signal.
