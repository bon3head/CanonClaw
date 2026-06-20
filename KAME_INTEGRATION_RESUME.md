# KAME-Rotor Verified Free-Inference Integration — GOAL + RESUME (SP2)

> **This doc is the active `/goal` directive + resume point.** It supersedes the SP1 fact-sheet primers for
> the *current* epic. SP1 (Agentic Fact Sheet) is COMPLETE; this is SP2/SP3 (free-inference offload).
> Set 2026-06-19 by Opus 4.8 after developing + hardening the spec.

## ⏯ COMPACTION RESUMPTION POINTER (read FIRST on resume — 2026-06-19, ~96% limit)

**HEAD `7b8809b` · `feature/tier5-agent-integration` · NOT pushed · suite green (`bun test tests/scripts/` 141+ pass).**
**The §8 anti-hallucination chain is CLOSED + live-verified. Per-preset-worktree gating PROVEN on the
gptoss free preset. Remaining = repeat for one more free preset (mistral) + run the real ≥2-pool fleet,
then independent review → SP2 "verified" → `/opsx:archive`.**

**EXACT NEXT STEPS (do in order):**
1. **Mirror the gptoss setup for `canonclaw-mistral`** (it's a free preset: `codestral`/`open-mistral`).
   Make it a code-bearing worktree (the gptoss recipe, proven this session):
   ```bash
   PM=/home/justin/agent-zero/agent-zero/usr/projects/canonclaw-mistral
   CN=/home/justin/agent-zero/agent-zero/usr/projects/canonclaw
   mv "$PM/.a0proj" /tmp/mistral_a0proj && rmdir "$PM"
   git -C /home/justin/projects/CanonClaw worktree add "$PM" -b a0/exec-mistral HEAD
   mv /tmp/mistral_a0proj "$PM/.a0proj" && ln -s "$CN/node_modules" "$PM/node_modules"
   (cd "$PM" && bun test tests/scripts/hostGate.test.ts | tail -3)   # expect green baseline
   ```
2. **Run the real gated ≥2-pool fleet.** Start the health server, then the fleet CLI (it routes per
   `/recommend` to preset `projectName`s; `runHostGate(projectName)` now auto-gates each in its own worktree):
   ```bash
   bun run a0:health &                      # serves /recommend on :8723
   # local A0 (or funnel via A0_BASE=https://ccb0e06028b3.tail76011c.ts.net/api):
   bun run a0:fleet "implement task A; don't edit the test" "implement task B; don't edit the test"
   ```
   Verify: both `passed:true`; `docker logs agent-zero | grep '\[KAME\] Chat|'` shows **2 distinct**
   model identities; `countDistinctPools` → count≥2. Each preset gated against ITS OWN worktree.
3. **Independent subagent review** (AGENTIC_CONTRACT §5) of commits `798e9d7..HEAD` → then mark SP2
   "verified" on `docs/CANONCLAW_MASTER_TIMELINE.md` §6 + `/opsx:archive kame-rotor-verified-integration`.

**KEY FACTS FOR RESUME (don't re-derive):**
- A0's `canonclaw` project = a **git worktree** of this repo, bind-mounted `~/agent-zero/agent-zero/usr → /a0/usr`.
  Worktrees now live: `canonclaw` (a0/impl), `canonclaw-gptoss` (a0/exec-gptoss). `git worktree list`.
- The (b) fix = `runHostGate` runs `bun test` with `cwd = ${A0_PROJECTS_DIR:-~/agent-zero/agent-zero/usr/projects}/<project>`
  (per-preset). Both CLIs already pass per-preset `projectName`, so per-tree gating is automatic.
- `a0-dispatch-cli.ts` HARDCODES `projectName:"canonclaw"` — to dispatch to a *preset* use `a0:fleet` (routes via
  /recommend) or a small runner like the one this session used (`runDispatch({projectName:"canonclaw-<preset>"}, {runGate:()=>runHostGate("canonclaw-<preset>", SEED)})`).
- Funnel VERIFIED: `https://ccb0e06028b3.tail76011c.ts.net` → A0 (PONG). Token from `~/.a0_api_key` (16B, the
  leaked `NUExHo…`). **Never** put the token in a command literal/tracked file/chat — read from the file.
- tdd-guard STRICT (`{"guardEnabled":true}`); run tests via `bun run tdd-guard:report <path>` for RED→GREEN.
- A loop (id `59c4389b`, every 18 min, session-only) audits spec/facts/security/gate-tree/anti-halluc. `CronDelete 59c4389b` to stop.

**SECURITY (open):** A0 token still leaked (chat history) — scrubbed from the tracked tree (commit `7b8809b`),
but **rotate at source**: edit `~/agent-zero/agent-zero/usr/settings.json` `"api_keys"` → new value, mirror to
`~/.a0_api_key`, restart A0. Keys file: `/mnt/c/_DEVELOPMENT/.secret/accs_n_keys_AI.txt` (has A0 + all provider
keys) — runtime use only, never tracked. Provider keys already wired in container `.env` (gptoss+mistral live).

**GOTCHA:** `node_modules` in preset worktrees is a **symlink** to canonclaw's — fine for sequential/bounded
test runs; if you scale concurrent installs, switch to per-worktree `bun install` (Perplexity flagged drift risk).

---

## ✅ SESSION CHECKPOINT — 2026-06-19 (anti-hallucination chain CLOSED + gptoss preset gating PROVEN)

**HEAD `7b8809b` · branch `feature/tier5-agent-integration` · NOT pushed · 14 `ki-*` facts @implemented
(added `ki-gate-tree-coupling`). The (b) decoupling blocker is FIXED, unit-tested, live-coupling-proven,
full-A0-chain-verified (RED→GREEN→mutation→RED on free gpt-oss-120b:free), AND generalized to a fleet
preset (`canonclaw-gptoss` worktree, gated dispatch over the funnel → A0 impl → GREEN → mutation RED).
Multi-source review APPROVE (Perplexity + Gentleman-book hexagonal + tsc/narsil). Funnel verified (PONG).**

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
