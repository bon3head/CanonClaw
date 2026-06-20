# KAME-Rotor Verified Free-Inference Integration — GOAL + RESUME (SP2)

> **This doc is the active `/goal` directive + resume point.** It supersedes the SP1 fact-sheet primers for
> the *current* epic. SP1 (Agentic Fact Sheet) is COMPLETE; this is SP2/SP3 (free-inference offload).
> Set 2026-06-19 by Opus 4.8 after developing + hardening the spec.

## ✅ SESSION CHECKPOINT — 2026-06-19 (anti-hallucination chain CLOSED + review APPROVE)

**HEAD `798e9d7` · branch `feature/tier5-agent-integration` · 12 SP2 commits · NOT pushed · 14 `ki-*`
facts @implemented (added `ki-gate-tree-coupling`). The (b) decoupling blocker is FIXED, unit-tested,
live-coupling-proven, AND full-A0-chain-verified (RED→GREEN→mutation→RED). Multi-source review APPROVE.**

### ✅ WHAT'S WORKING (live-proven against real providers)
- **13 `ki-*` facts @implemented** (genprobe failclosed/timeout/capacity, preset generates/util-liveness/rank-free-first, fleet-spread, health evidence/recommend-failclosed, server-token-untracked, dispatch-preset-aware, e2e-pool-count, **fleet-gated-dispatch**). Independent opus review APPROVE (5/5 fail-closed mutants killed).
- **Gate wiring DONE** (`83972cd`): shared `scripts/lib/hostGate.ts` (chown + bun test, fail-closed, injected spawn); BOTH `a0-dispatch-cli` and `a0-fleet-cli` now run the REAL gate (fleet no longer stubs).
- **Live e2e Step 1 (health) PASSES** — `bun run a0:health` then:
  - `/health` real fail-closed verdicts: coder=`ratelimited`(not-live), **gptoss=`generated`(LIVE)**, groq=`toolarge`(not-live — the A0-scale capacity probe caught groq's 413, a 1-token ping would've passed), samba=`timeout`(not-live), **mistral=`generated`(LIVE)**. `recommendation:gptoss`, `ranked:[gptoss,mistral]` = **2 live free pools**.
  - `utilLive:false` for all (server capacity-probes MAIN models only — util unconfirmed→false, fail-closed; minor enhancement).
- **Live e2e Step 2 (≥2-pool spread) PROVEN** — `bun run a0:fleet "<t1>" "<t2>"` dispatched to `canonclaw-gptoss` + `canonclaw-mistral` (both `passed:true repairs:0`); KAME logs `[KAME] Chat|gpt-oss-120b:free ✅` + `[KAME] Chat|codestral-latest ✅`; `countDistinctPools` → **count=2, spread>=2:true**. Counter default regex corrected to the VERIFIED KAME format `[KAME] Chat|<model> ✅` (`e852103`).
- **Sub-clause (a) mutation-kill**: PROVEN+recorded (sed mutant on `modelLive` → 2 tests fail → killed → restored).

### ✅ RESOLVED — the (b) blocker is CLOSED (2026-06-19, commit `798e9d7`)
**The "stale copy" was a misdiagnosis.** Ground truth: A0's `canonclaw` project is a **git worktree of
this repo** (`gitdir: .../CanonClaw/.git/worktrees/canonclaw`), bind-mounted `~/agent-zero/agent-zero/usr → /a0/usr`,
on branch `a0/impl`, **with its own `node_modules`**. The real bug was one line: `runHostGate` ran
`bun test` with **no `cwd`**, so it inherited the controller's cwd (the live repo) instead of the
worktree A0 writes into — A0's diff was never gated.
- **Fix (`ki-gate-tree-coupling`, @implemented):** `runHostGate` now runs `bun test` with `cwd` =
  the project's bind-mounted worktree (`${A0_PROJECTS_DIR}/<project>`, env-overridable, explicit 4th
  param wins). Both CLIs already pass per-preset `projectName`, so per-tree gating is automatic. Chown
  broadened to `scripts tests src`. TDD'd (2 new tests, RED→GREEN); 5/5 hostGate tests green.
- **Worktree synced:** ff-merged `a0/impl` → `798e9d7` so its baseline + `hostGate.ts` are current.
- **Live coupling proof (no A0):** same test path, opposite bodies — worktree FAILS / live-repo PASSES;
  `runHostGate` → `ok:false` (read the worktree, not the controller repo). Decisive.
- **Full A0 chain (live, free `gpt-oss-120b:free`):** seeded failing test → `a0:dispatch` → A0 created
  `scripts/lib/_e2e_gate_probe.ts` **in the worktree** → gate **GREEN** (`passed:true repairs:0`) →
  **mutation:** removed A0's impl → gate **RED** → restored → GREEN. The pass was provably A0's diff.
- **Review wave APPROVE:** Perplexity (worktree+container isolation correct; mutation-coupling is the
  recommended gate-verification pattern), Gentleman-book hexagonal council (cwd is an infra detail that
  belongs in the driven adapter; domain stays pure), tsc clean. *Forward notes:* per-worktree
  `node_modules` when generalizing to fleet presets (shared-symlink drift risk); argv-form chown
  (defense-in-depth — `${project}` is interpolated into `sh -c`, though it's internal config).

### ⛔ REMAINING for full SP2 "verified" (fleet generalization)
The chain is proven on the **single-dispatch `canonclaw`** path (the gate code is identical for all
presets). NOT yet done: the **preset dirs** (`canonclaw-gptoss`, `canonclaw-mistral`, …) are
**config-only `.a0proj`** — not code-bearing worktrees — so a *fleet* job there has no repo to implement
in and can't be honestly gated. To make the ≥2-pool fleet spread ALSO gated end-to-end: make each
dispatch-target preset a worktree (own `a0/exec-*` branch + per-worktree `node_modules`), then re-run
the fleet so each preset job gates against its own tree. Then mark SP2 verified + `/opsx:archive`.

### Other open items (non-blocking)
- `~/.a0_api_key` is 16 bytes (likely still the leaked `NUExHo…` token) — **rotate** for security; it functioned for the e2e.
- Bun.serve first `/health` hits the 10s idleTimeout on cold cache (warm calls fine) — add `idleTimeout` or pre-warm.
- `facts:check` unusable on WSL (Windows `.exe` path) — facts verified via their `bun:test` commands instead (known, CLAUDE.md §7).
- §10 A0 doc-bot prompt still unfired (resolves project-path mapping for fix #1).

---

## THE GOAL (the directive the implementer agent is locked into)

**Verify, harden, and integrate the already-gate-built free-inference offload (`a0/impl`) onto
`feature/tier5-agent-integration` under the Agentic Fact Sheet, binding every capability to `.facts`.**
This is *insurance of function*, not greenfield: the KAME-rotor ↔ orchestrator/dispatch workflow already
exists (TDD-built, gate-passed by free A0 agents). Prove it functions, close its five fail-closed gaps,
and make it the verified executor port the Fact Sheet's free agents run on. FREE models only; KAME is
black-box reference-only (no `*.py`); the A0 token lives in `~/.a0_api_key`, never tracked.

**Done when:** all 11 `ki-*` facts `@implemented`; the live e2e passes (`/recommend` over the funnel, a
fleet spread across ≥2 distinct preset pools, the anti-hallucination chain holds, a mutation spot-check
kills a liveness-classifier mutant); security clean (token rotated + untracked, free-only, no py edits);
an independent subagent review APPROVEs. Then mark SP2 verified on the master timeline + `/opsx:archive`.

## AUTHORITATIVE ARTIFACTS (read in this order)

1. **Design spec:** `docs/superpowers/specs/2026-06-19-kame-rotor-verified-integration-design.md` — architecture (hexagonal), §3 fail-closed verdict model, §4 contracts + the 5 [HARDEN] deltas, §5 capability/fact matrix, §7 security, §8 live e2e, §10 the A0 doc-bot prompt (fire on A0 restart).
2. **OpenSpec change:** `openspec/changes/kame-rotor-verified-integration/` — proposal + design + 5 capability spec deltas (validated `--strict`) + tasks.md (with the verbatim `facts:stage`/`facts:promote` commands).
3. **Implementation plan:** `docs/superpowers/plans/2026-06-19-kame-rotor-verified-integration.md` — Global Constraints + bite-sized TDD tasks with real code for the 5 hardening deltas.

## THE 5 FAIL-CLOSED GAPS TO HARDEN (the only NEW code)

1. `probeGen` — wrap `fetchFn` in try/catch ⇒ thrown fetch returns not-live(timeout); never propagates.
2. `probeGen` — add `AbortSignal.timeout(15000)` (no hang).
3. `presets`/`healthReport` — account for **utility-model** liveness (`utilLive`), not just main.
4. `fleetOrder`/fleet CLI — flag the single-pool case explicitly (the ≥2-pool spread goal must not collapse silently).
5. `healthReport` — surface each preset's genProbe `kind` (evidence-carrying, not a bare boolean).

Everything else (genProbe classifier, capacity probe, generation-verified liveness, free-first coding rank,
null-recommendation, preset-aware dispatch) already exists and passes — it gets *confirmed + fact-bound*.

## RESUME — exact next steps

1. **Restart A0**, fire the design §10 documentation-bot prompt, record answers into the OpenSpec `tasks.md` §1.1 (per-project `_model_config` resolution + per-request switch).
2. **Phase 0:** cherry-pick/merge `a0/impl` driver code + tests onto this branch (suite green); create `~/.a0_api_key` (chmod 600) + rotate the leaked token; create the preset A0 projects (gitignored).
3. **Then `superpowers:subagent-driven-development`** on the implementation plan — per capability: RED via `bun run tdd-guard:report`, GREEN, `facts:stage` (commands verbatim in tasks.md), `facts:promote`, independent review.
4. Capability order: generation-liveness → preset-selection → fleet-spread → health-service → preset-dispatch → live e2e + close-out.

## STANDING LOOP

A durable `/loop` (every ~15 min, id from CronList) audits SPEC + ALIGNMENT + FACTS + SECURITY against the
above artifacts. It records only; it never implements. Auto-expires after 7 days (re-set with `/loop` if the
build runs longer). Replace/cancel via `CronDelete <id>`.

## CONSTRAINTS (non-negotiable)

FREE models only · A0 token from `~/.a0_api_key`, never tracked (rotate the leaked A0 token — compromised via chat history) ·
no `*.py`/KAME edits · `.facts` only via `facts:stage/promote/demote` · tdd-guard STRICT · no `git push`
without explicit auth · no `git add -A` · no `--no-verify` · `Co-Authored-By: Claude Opus 4.8`.
