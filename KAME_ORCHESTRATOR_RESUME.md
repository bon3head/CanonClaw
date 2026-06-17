# KAME-Rotor ↔ Orchestrator Integration — SESSION STATE (2026-06-17)

> **PHASE 5 COMPLETE — goal met.** Capacity probe built test-first/A0-implemented/gated;
> `/recommend?n=2` returns `[gptoss, mistral]` across 2 distinct free pools; a live `runFleet`
> spreads across both pools (both `passed=true`); independent subagent review = **APPROVE**.
> Branch `a0/impl` HEAD = **`6052b7c`**. One optional ops action remains (Tailscale funnel exposure).

## ✅ Phase 5 close-out (DONE — 2026-06-17, this session)
Commits on `a0/impl` (test-red → A0-free-impl → gate → commit, all gated 19/0):
- `331a86b` test(red): A0-scale capacity probe tests · `fe3ddc8` feat: capacity probe (A0 gpt-oss-120b:free impl)
- `3530b95` feat: `/health` uses `probeCapacity` · `6052b7c` feat: size probe to honest A0-scale (30k)

**Root cause fixed:** the 1-token `probeGen` overstated capacity (groq/samba passed a "ping" but
413/stall on a real turn). `probeCapacity` sends a ~30k-token input (max_tokens 1 — no output burn),
classifying `413→toolarge` and abort/stall→`timeout` as NOT-live. `isPresetLive` needed no change
(already gates on `kind==="generated"`); only the server glue swapped `probeGen→probeCapacity`.

**Live evidence (real provider calls, CAP_TOKENS=30000):**
groq→`toolarge`(413), samba→`timeout`(0), coder→`ratelimited`(429), gptoss+mistral→`generated`(200).
`/recommend?n=2` (over HTTP) = `[gptoss:canonclaw-gptoss (openrouter:gpt-oss-120b:free),
mistral:canonclaw-mistral (mistral:codestral-latest)]` — 2 distinct providers.
`runFleet` across both → ctx OoBQmwaZ + BSHR9lVV, both `passed=true`, 11.0s, worktree uncorrupted.

**Independent subagent review:** APPROVE (10/10 checks: commit order, capacity logic, 19/0 suite,
tsc clean, no secrets in tracked code, no `.py`/KAME edits, no paid model pinned).

**Funnel exposure — DONE (2026-06-17).** `sudo tailscale funnel --bg 8723` on the host node →
`https://justin-pc-gpu.tail76011c.ts.net/` proxies `127.0.0.1:8723`. Proven over the public funnel:
`/healthz`=200, `/recommend?n=2` = `[gptoss, mistral]`, `/presets` honest. A0 also reachable over its
own container funnel `https://ccb0e06028b3.tail76011c.ts.net` (PONG dispatched). Full topology +
commands + the persistence caveat (the sandbox reaps the listener — Justin must run the health server
as a systemd/nohup service for live funnel data) are in the `[[kame_orchestrator_funnel]]` memory.

**Open user actions:** (1) run `a0-health-server.ts` persistently so the funnel serves live data;
(2) rotate the A0 `X-API-KEY` (the live value is in `~/.a0_api_key`, not here); (3) optional: `tailscale serve` instead of `funnel`
on :8723 for tailnet-only (more aligned with ASH local-first).

---

## (historical) Leave-off at ~95% session limit — superseded by the Phase-5-complete block above

## TL;DR — where we are
- **Goal:** orchestrator queries a Bun `/recommend` service → spreads free A0 implementer agents across
  multiple presets (all 20+ keys via KAME) → hallucinated code blocked at the gate. Spec:
  `docs/superpowers/specs/2026-06-17-kame-orchestrator-integration-design.md`; plan: `…/plans/…-impl.md`.
- **DONE criterion:** all phases green; service answers `/recommend`; **a fleet run spreads across ≥2
  distinct provider:model identities**; independent subagent review APPROVES.
- **Status:** ✅ Phases 0–4 (all code, A0-free-implemented, gated). ✅ Diagnosis. ⏳ Phase 5 close-out.

## Branch / worktree layout
- **CODE → `a0/impl` worktree** at `/home/justin/agent-zero/agent-zero/usr/projects/canonclaw`. HEAD = **`7118783`**.
- **DOCS → `feature/tier5-agent-integration`** (main checkout `/home/justin/projects/CanonClaw`). Spec+plan = `9c65af8`.
- 16 epic commits on a0/impl, perfect `test(red)→feat` pairs, **all implemented by free A0 (gpt-oss-120b:free)**.

## What is BUILT & committed (Phases 0–4, all on a0/impl)
- `scripts/lib/genProbe.ts` — `buildGenBody`, `classifyGen`, `GenProbe`, `isFresh`, `probeGen` (1-token gen smoke + TTL cache).
- `scripts/lib/presets.ts` — `Preset`, `isPresetLive`, `rankPresets` (free-first by `CODING_PRIORITY`), `fleetOrder` (round-robin).
- `scripts/lib/healthReport.ts` — `buildHealthReport` (merge live+free+genCache+presets, deterministic).
- `scripts/a0-health-server.ts` — `Bun.serve` :8723; `/healthz` `/health` `/recommend?n=K` `/presets`; reads bind-mount `.env`; `DEFAULT_PRESETS` (5). **package script `a0:health`.**
- `scripts/a0-fleet-cli.ts` — `buildFleetJobs` (tested) + REST dispatch-and-collect glue. **package script `a0:fleet`.**
- Tests: `tests/scripts/{genProbe,presets,healthReport,a0-fleet-cli}.test.ts` — **14/0 green**.
- 5 preset A0 projects created (gitignored config, NOT committed): `usr/projects/canonclaw-{coder,gptoss,groq,samba,mistral}/.a0proj/plugins/_model_config/config.json`.

## DIAGNOSIS — COMPLETE (the user asked to investigate before paying for tiers)
Replayed A0-scale context (~21K tok / 105KB) **directly** against each provider's `/chat/completions`:
| Provider:model | small | A0-scale | Full A0 turn | Verdict |
|---|---|---|---|---|
| **openrouter:gpt-oss-120b:free** | 200 | 200 (2.9s) | ✅ READY 8.3s | **WORKS** |
| **mistral:codestral-latest** | 200 | 200 (1.1s) | ✅ READY 6.6s (ctx fR8z8c6f) | **WORKS ← 2nd identity** |
| groq:llama-3.3-70b-versatile | 200 | **413 "Request too large"** | ✗ hang | free per-request TOKEN cap (hard) |
| sambanova:DeepSeek-V3.1 | 200 | **000 (45s timeout)** | ✗ hang | too-slow/stalls on large ctx |
| openrouter:qwen3-coder:free | — | — | ✗ hang | per-**model** free rate-limit (not provider) |

**Conclusion: NO paid tier needed for ≥2 pools.** `openrouter:gpt-oss-120b:free` + `mistral:codestral-latest`
both complete full A0 turns = the 2 distinct provider:model identities the goal requires. Groq/SambaNova
free tiers cannot carry A0's large context (413 / timeout) — they pass the 1-token genProbe but fail real turns.

## REMAINING to DONE (3 code/e2e steps + 1 review)
1. **Make `/recommend` prefer the WORKING presets.** Root cause: `genProbe` is a 1-token smoke → overstates
   capacity (says groq/samba "generated" though they 413/hang on real turns). **Fix (test-first, A0-impl):**
   add an A0-scale capacity probe (send a ~15–20K-token payload, treat 413/timeout as NOT-live) OR pin
   `DEFAULT_PRESETS` to the two proven models and deprioritize groq/samba. Then `/recommend?n=2` →
   `[gptoss, mistral]` (or coder→mistral). **This is the key next task.**
2. **Live e2e fleet:** `A0_HEALTH_PORT=8723 bun run scripts/a0-health-server.ts &` then
   `A0_HEALTH_URL=http://localhost:8723 bun run a0:fleet "<trivial task>" "<trivial task>"` → confirm it
   dispatches across `canonclaw-gptoss` + `canonclaw-mistral` and BOTH return (2 distinct pools). Note:
   the prior a0:fleet run timed out only because /recommend returned samba(hang)+gptoss; after step 1 it targets 2 working pools.
3. **Independent subagent review** of the whole system (goal requires APPROVE). + `superpowers:verification-before-completion`.

## CRITICAL operating notes (environment is non-standard this session)
- **`docker exec agent-zero` is DEAD** — Docker Desktop shadows the native dockerd. A0 container = funnel
  host id (`ccb0e06028b3`) on native daemon, invisible to the CLI context. A0 is **healthy over REST**.
- **Dispatch via REST-return-content** (NOT the old docker-chown gate): `POST http://localhost:5080/api/api_message`
  with `X-API-KEY` from `~/.a0_api_key`; ask A0 to **output the file in a ```ts block**; extract between
  fences (`awk 'BEGIN{f=0}/^```/{if(f)exit;else{f=1;next}}f'`); Claude reviews + writes host-side; gate.
- **DISPATCH PURE CODE-GEN WITHOUT `project_name`** — with `project_name=canonclaw` A0's agent explores the
  repo and **corrupts worktree files** (it dropped siblings from `a0Dispatch.ts` twice; caught by bun test,
  restored via `git checkout HEAD -- <file>`). Always `git status --short` after a dispatch.
- **keys:check without docker:** `set -a; . <(grep '^API_KEY_' /home/justin/agent-zero/agent-zero/usr/.env); set +a; bun run keys:check --env`. Live pool = 18/18 (OpenRouter 6, Groq 3, SambaNova 4, Mistral 3, HF, Gemini).
- **Gate (per task):** `bun test tests/scripts/<x>.test.ts` + dup-count (`grep -c "export function …"` == 1) +
  project tsc `./node_modules/.bin/tsc --noEmit 2>&1 | grep -E '<myfile>'` (do NOT use `--ignoreConfig` single-file → false node-type errors).
- **tdd-guard strict** `{"guardEnabled":true}`. No `.facts` edits. No push. Co-Authored-By: `Claude Opus 4.8`.

## USER action items (open, non-blocking)
- **Rotate the A0 `X-API-KEY`** — the prior value leaked to chat history + the contract MD; treat it as compromised. The live value lives only in `~/.a0_api_key` (chmod 600), never in a tracked file.
- Optionally quit/fix Docker Desktop to restore `docker exec` (then keys:check `--from-container` + docker-logs proof work).
- Paid tiers **NOT required** for the goal (mistral+openrouter free = 2 working pools), per the diagnosis above.

## /goal + /loop are still set (session-scoped)
The `/goal` Stop-hook + the 10-min `/loop` auditor (`2874918e`) are active. On resume, re-set them if the
session restarted (they're session-scoped). The build adheres: 0 secrets in tracked files, 0 Python/KAME edits, `.facts` untouched.
