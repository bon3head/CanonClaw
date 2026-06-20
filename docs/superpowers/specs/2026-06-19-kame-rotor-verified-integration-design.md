# KAME-Rotor ↔ Orchestrator — Verified Free-Inference Integration (Design Spec)

> **Epic:** SP2 Inference Gateway / SP3 Free-Offload (per `docs/CANONCLAW_MASTER_TIMELINE.md`).
> **Branch target:** `feature/tier5-agent-integration` (integrating the work currently on `a0/impl`).
> **Status:** design — approved-design proposal hardened from `~/.claude/plans/joyful-juggling-bentley.md`
> after a real-source audit + MCP research pass (2026-06-19).
> **Nature of this spec:** **verification + hardening + integration**, NOT greenfield. The driver code
> already exists, TDD-built and gate-passed, on `a0/impl`. This spec proves it *functions*, closes its
> fail-closed gaps, binds it to `.facts`, and lands it on the mainline under the Agentic Fact Sheet gate.

---

## §0 — Why this exists (the "insurance of function" mandate)

After the 13-pass pivot, CanonClaw's IP is the **Agentic Fact Sheet** (SP1, complete: layers A–H, 103/0,
master-review APPROVE). The Fact Sheet's APPLICATION layer is a Plan-and-Execute loop where **paid Claude
orchestrates free executor agents** whose every diff is gated. That loop is worthless without a *reliable,
verified* supply of free inference spread across all 20+ keys. SP2/SP3 builds that supply — and this spec
exists because the supply code was **built by free A0 agents under the gate** (`a0/impl`, every commit
tagged `A0 free-impl, gated`, full red→green TDD history, 1125 insertions) and now needs an **independent
proof of function** before it becomes load-bearing. This is the user's exact framing: *use what works to
figure out what works, what doesn't, and what can be improved.*

**Audit finding (2026-06-19, this design):** the `a0/impl` code is real and non-bogus — tests inject a
fake `fetchFn` (deterministic, no network, not flaky); `isPresetLive` demands a *fresh `generated`* probe
(not mere auth); `recommendation` is `null` when nothing lives (fail-closed, no paid fallback). Five
fail-closed gaps remain (§5). Those gaps — not new features — are the bulk of the build.

---

## §1 — North star & domain

**Goal:** a **verified, self-selecting, multi-preset** free-inference offload that an orchestrator agent
(Claude Code / KAME / A0) points at, spreading free implementer subagents across **all 20+ keys / multiple
providers** without hammering free tiers, while the **anti-hallucination gate** (test-first → free agent
implements → host gate → Claude review) stays the spine.

**Domain vocabulary (locked):**
- **KAME** — a reactive *key*-rotor for ONE fixed `provider:model`, living inside A0 (monkey-patches
  LiteLLM `unified_call`). Health is an in-process dict (`_KAME_KEY_HEALTH = {"provider:model": …}`),
  identity-aware, with cooldown/daily-quota logic. **It has no external query surface** — its only
  observable is `docker logs`. KAME is conceptually a subset of LiteLLM's native Router. **Black box:
  reference-only, zero edits (no `*.py`).**
- **Preset** — an A0 *project* pinned to a `provider:model` **main** + **util** pair, whose key pool KAME
  rotates. Selecting a preset = dispatching to that project's `project_name` (first-message param).
  **Fleet-spread across presets = spread across key pools = all 20+ keys exercised.** (KAME can only
  rotate keys *within* one `provider:model`; it can never combine providers under one model — therefore
  multi-key utilisation REQUIRES multi-preset spread.)
- **Live / generating** — a preset is usable only when its main model is in the provider's live model list
  AND a **fresh `generated` generation-probe** (not auth-only) confirms it really emits tokens.

---

## §2 — Architecture (Hexagonal / Ports & Adapters)

Grounded in the Gentleman book, *Hexagonal Architecture*: **"Ports are the fortress doors — they define
WHAT enters and exits, but not HOW; adapters are the guards that translate."** Driving (primary) adapters
call in; driven (secondary) adapters are called out to; the hexagon is pure and tested with stub adapters
"without depending on external systems." This is exactly the `a0/impl` shape:

```
        DRIVING (primary) adapters                  THE HEXAGON (pure, fake-tested)
        ─────────────────────────                   ──────────────────────────────
   a0-health-server.ts  (Bun.serve HTTP)  ┐         genProbe.ts   classifyGen/isFresh/buildGenBody
   a0-dispatch-cli.ts   (a0:dispatch)     ├──────▶  presets.ts    isPresetLive/rankPresets/fleetOrder
   a0-fleet-cli.ts      (a0:fleet)        ┘         healthReport.ts buildHealthReport
                                                    a0Dispatch.ts  runDispatch/runFleet loop
        DRIVEN (secondary) adapters                        │  every external call injected:
        ─────────────────────────                          ▼  fetchFn, run, spawnSync — faked in tests
   provider HTTP probes (probeKey/probeGen/probeCapacity → OpenRouter/Groq/Cerebras/SambaNova/…)
   A0 REST dispatch    (POST /api/api_message, project_name) → A0 project → _model_config → KAME pool
   docker / container  (read .env, _model_config, docker logs)
```

**Sacred Principle (inherited from SP1):** the hexagon *decides* (deterministic ranking, fail-closed
liveness); adapters only *fetch and translate*. No adapter result is trusted as truth without the
hexagon's deterministic classification. A thrown/garbled adapter response must degrade to **not-live**,
never to a fabricated "generating."

---

## §3 — The verification / insurance contract (what "functions correctly" means)

Three-valued, fail-closed (mirrors the Fact Sheet's `pass | fail | needs-human-review`):

| Verdict | Meaning | Trigger |
|---|---|---|
| **live** | preset really generates; safe to dispatch to | main+util in live list AND fresh `generated` probe |
| **not-live(kind)** | unusable; `kind ∈ {auth, ratelimited, toolarge, timeout, server, dead}` | any probe non-200, with the **kind preserved as evidence** |
| **unknown** | could not determine (adapter threw / no cache / stale) | network throw, missing/stale probe → treated as **not-live**, never as live |

**Fail-closed laws (every one is a test):**
1. A network/adapter **throw** during any probe ⇒ `not-live` (kind `timeout`), never an uncaught error, never `live`. *(rubric item-6, the SP1 gap parity)*
2. **Auth-only is not live.** A 200 on `/models` (key authenticates) without a `generated` chat probe is `not-live`. (Catches keys that authenticate but are quota-capped to zero usable models.)
3. **No paid fallback.** When no FREE preset is `live`, `recommendation = null`. The system never silently recommends a paid model to keep going.
4. **Spread is real or flagged.** A fleet of N jobs across <2 distinct live pools is surfaced explicitly (`spread: 1 pool`), never silently collapsed.
5. **Evidence-carrying.** Every `not-live` carries its `kind`; `/health` exposes per-preset kind so a consumer (or human) can see *why*.

---

## §4 — Component contracts (the hexagon, as it must end up)

All already exist on `a0/impl`; the bracketed **[HARDEN]** items are this spec's deltas.

### 4.1 `scripts/lib/genProbe.ts`
- `buildGenBody(model, maxTokens=1)` — minimal 1-token request body. ✅ exists.
- `classifyGen(status) → GenKind` — `200→generated, 401/403→auth, 429→ratelimited, 413→toolarge, 5xx→server, else→dead`. ✅ exists.
- `isFresh(probe, now, ttlMs)` — injected-clock TTL freshness. ✅ exists.
- `probeGen(spec, model, key, fetchFn=fetch)` — POST the gen body, classify. ✅ exists.
  **[HARDEN ki-genprobe-failclosed]** wrap `fetchFn` in try/catch ⇒ a throw returns `{ok:false, kind:'timeout', status:0}`. Currently `probeGen` lets a network throw propagate (only `probeCapacity` handles it).
  **[HARDEN ki-genprobe-timeout]** add an `AbortSignal.timeout(ms)` (default 15 000) so a stalled provider can't hang the probe.
- `buildCapacityBody(model, approxTokens≈30000)` / `probeCapacity(...)` — A0-scale *input* (max_tokens still 1 ⇒ no output-quota burn) to reproduce the per-request token cap; classifies `413→toolarge`, abort/throw→`timeout` as **not-live**. ✅ exists (sized to honest A0 scale, commit `6052b7c`). The 1-token probe overstates capacity (groq 413, sambanova timeout pass a tiny ping but fail real A0 turns) — capacity probe is the truthful liveness gate. **Verify it is the probe `/health` and preset-liveness actually use.**

### 4.2 `scripts/lib/presets.ts`
- `Preset { name, projectName, provider, mainModel, utilModel, keyEnv }`. ✅ exists.
- `isPresetLive(preset, liveModels, genCache, now, ttl)` — main model in live list AND fresh `generated` probe. ✅ exists.
  **[HARDEN ki-preset-util-liveness]** also require/surface `utilModel` liveness (a preset whose util pool is dead is degraded; today only the main model is checked). At minimum, surface `utilLive` in the report; ideally a preset is `live` only when both main and util generate.
- `rankPresets(...)` — keep only `isPresetLive` **and** FREE main models; sort by `CODING_PRIORITY` (Qwen3-Coder-480B → DeepSeek-V3/R1 → Kimi-K2 → GLM-4.6 → gpt-oss-120b …, from `check-api-keys.ts`). ✅ exists; free-first + coding-rank confirmed by research.
- `fleetOrder(ranked, n)` — round-robin N jobs across ranked presets. ✅ exists.
  **[HARDEN ki-fleet-spread]** when `ranked.length < 2`, the caller must emit an explicit single-pool flag (the e2e success criterion is "≥2 distinct pools"); never collapse silently.

### 4.3 `scripts/lib/healthReport.ts`
- `buildHealthReport(...) → { checked_at, presets[], recommendation, ranked[] }`. ✅ exists; `recommendation = ranked[0] ?? null` (fail-closed). 
  **[HARDEN ki-health-evidence]** each `PresetStatus` carries its genProbe `kind` (and `utilLive`) so `/health` is evidence-carrying, not a bare boolean.

### 4.4 `scripts/lib/a0Dispatch.ts` + `scripts/a0-fleet.ts` + `scripts/lib/hostGate.ts`
- `runDispatch` (single) / `runFleet` (bounded-concurrency) → A0 `POST /api/api_message` with `project_name = preset.projectName` → host gate (chown + `bun test` + tsc + dup-count) → Claude review. ✅ exists; `clampMaxRepairs` bounds the repair loop. **No signature break:** a job targets a preset via `DispatchTask.projectName`.

  **[HARDEN ki-gate-tree-coupling]** `runHostGate` MUST run `bun test` with `cwd` = the A0 project's **host worktree** (`${A0_PROJECTS_DIR ?? ~/agent-zero/agent-zero/usr/projects}/<project>`), NOT the controller's cwd. *Discovered live (2026-06-19):* the A0 `canonclaw` project is a git **worktree** of this repo bind-mounted at `/a0/usr → ~/agent-zero/agent-zero/usr`; A0 writes its diff there, but `runHostGate` ran `bun test` with no `cwd` and so tested the controller's **live repo** instead — the diff was never gated (`passed:true` only meant the live repo was green). The fix derives `cwd` from `project` (the bind-mounted worktree) so each preset job is verified against *its own* A0-written tree; the explicit 4th param / `A0_GATE_CWD` override the default. The container has no `bun`, so the gate runs on the host against the worktree path. **Operational precondition:** each dispatch-target project dir must be a code-bearing worktree (full repo baseline + `node_modules`, e.g. symlinked) so `bun test` there is meaningful — a config-only `.a0proj` dir cannot be honestly gated. This closes §8 sub-clause (b).

### 4.5 `scripts/a0-health-server.ts` (driving adapter)
- `Bun.serve`: `GET /healthz` (200), `/recommend` (free-first preset + live pool health), `/presets`, `/health` (A0-scale capacity readout). Funnel-exposed; MCP-wrappable later. ✅ exists.
  **[HARDEN ki-server-token-untracked]** the A0 `X-API-KEY` is read by the dispatch + fleet CLIs from `A0_API_KEY` env or `~/.a0_api_key` (chmod 600), **never** a literal in code or a tracked file. (The health server does NOT use the A0 token — it only probes providers and serves JSON.) (The leaked `the A0 token literal (redacted; chat history)` in `docs/.../Agent_Zero_AGENT-SERVER_AND-API-CONTRACT.md` must be treated as compromised and rotated — see §7.)

---

## §5 — Hardening backlog → capability matrix (each row is a `.facts` fact)

Fact ids are `ki-*` (KAME integration); each binds to **one spec clause** in
`openspec/changes/kame-rotor-verified-integration/specs/*.md` and **one bun:test** command.

| Fact id | Capability (the claim) | Test command |
|---|---|---|
| `ki-genprobe-failclosed` | `probeGen` returns `not-live(timeout)` on a thrown fetch; never propagates | `bun test tests/scripts/genProbe.test.ts` |
| `ki-genprobe-timeout` | `probeGen` aborts on an `AbortSignal` timeout (no hang) | `bun test tests/scripts/genProbe.test.ts` |
| `ki-capacity-probe` | `probeCapacity` classifies 413→toolarge and abort→timeout as not-live (A0-scale input, 1 output token) | `bun test tests/scripts/genProbe.test.ts` |
| `ki-preset-generates` | a preset is `live` only with a fresh `generated` main-model probe (auth-only ⇒ not-live) | `bun test tests/scripts/presets.test.ts` |
| `ki-preset-util-liveness` | preset liveness/report accounts for `utilModel` liveness, not just main | `bun test tests/scripts/presets.test.ts` |
| `ki-rank-free-first` | `rankPresets` ranks only live+FREE presets by coding strength; never a paid preset | `bun test tests/scripts/presets.test.ts` |
| `ki-fleet-spread` | `fleetSpread` spreads across ranked presets and flags the <2-pool case explicitly | `bun test tests/scripts/presets.test.ts` |
| `ki-health-evidence` | `buildHealthReport` surfaces per-preset genProbe `kind` (evidence-carrying) | `bun test tests/scripts/healthReport.test.ts` |
| `ki-health-recommend-failclosed` | `recommendation` is `null` when no free preset is live (no paid fallback) | `bun test tests/scripts/healthReport.test.ts` |
| `ki-dispatch-preset-aware` | `runDispatch`/`runFleet` target a preset via `projectName` with no signature break | `bun test tests/scripts/a0Dispatch.test.ts` |
| `ki-server-token-untracked` | health server reads the A0 token from `~/.a0_api_key`; no literal in any tracked file | `bun test tests/scripts/a0-health-server.test.ts` |
| `ki-gate-tree-coupling` | `runHostGate` runs `bun test` in the A0 project's worktree (`cwd`), per-preset; never the controller's repo | `bun test tests/scripts/hostGate.test.ts` |

(`ki-e2e-multipool` — the live, non-unit insurance-of-function gate — lives in §8, not staged as a unit fact.)

---

## §6 — OpenSpec ↔ .facts integration (the forced-adherence spine)

Per project `CLAUDE.md` §13 and `openspec/config.yaml`:
1. **Propose:** `openspec/changes/kame-rotor-verified-integration/{proposal,design,specs/*,tasks}.md`.
2. **Stage:** each capability above gets a `bun run facts:stage --id <ki-*> --label "<claim>" --command "bun test <file>" --tags "spec,kame-integration" --spec openspec/changes/kame-rotor-verified-integration/specs/<x>.md`. The `--command` test file and `--spec` back-ref MUST both exist before promote (spec-staging-lint enforces). **Never hand-edit `.facts`/`.facts.staging`** — the protect-facts hook blocks it anyway.
3. **Implement + local-promote:** TDD-green, then `bun run facts:promote <ki-*>` (`spec → implemented`, evidence `local-promote`).
4. **Verify (local gate):** `/opsx:verify` → `openspec validate --strict` + scoped `bun run facts:check --tags kame-integration` + `bun test`.
5. **CI ratify:** on merge, `promote-facts.yml` (the `facts-bot[bot]` identity) re-verifies and rewrites with `promoted_by: facts-bot[bot]`. Real CI gates on this branch: `spec-staging-lint.yml`, `test-quality-lint.yml` (no facts-driven-tests.yml — do not invent).
6. **Archive:** `/opsx:archive`.

---

## §7 — Security (hard invariants)

- **Token never tracked.** The A0 `X-API-KEY` is read at runtime from `~/.a0_api_key` (chmod 600). The literal `the A0 token literal (redacted; chat history)` appears in `docs/prompts-and-agent-specs/Agent_Zero_AGENT-SERVER_AND-API-CONTRACT.md` and in chat history — **treat as compromised; rotate it** (regenerate A0 credentials → new token → update `~/.a0_api_key` + the contract doc, never the code). CI/loop greps tracked files (excluding `docs/**`) for `the A0 token literal (redacted; chat history)` / `sk-or-v1-` / inline `X-API-KEY:` ⇒ any hit outside the known `check-api-keys.test.ts` fixtures = CRITICAL.
- **Free models only.** No paid model id pinned in any preset/config. Paid OpenRouter meta-routers (`fusion`, `auto`, `pareto-code`) are surfaced for awareness but never auto-selected.
- **No KAME/Python edits.** Zero changes under `*.py` / `api_rotation_by_kame`. KAME is reference-only.
- **No `git push`** without explicit per-instance authorization. No `git add -A`. No `--no-verify`.

---

## §8 — Insurance-of-function (live e2e, beyond unit facts)

`ki-e2e-multipool` is proven only against the assembled, running system:
- `bun run scripts/a0-health-server.ts`; `curl -s $FUNNEL/recommend` returns a free-first preset with live pool health; `curl $FUNNEL/healthz` = 200.
- `bun run keys:check --json` cross-checks the served pool health against the container `.env`.
- A `runFleet` run dispatches jobs across **≥2 distinct preset projects**; `docker logs agent-zero` shows `Chat|<model> ✅` on **two different `provider:model` identities** (proves multi-pool / multi-key utilisation).
- **Anti-hallucination chain holds (sub-clause b):** for the latest A0-implemented change — a Claude-written *failing test was committed before dispatch* into the **same worktree A0 implements in**, the host gate ran `bun test` **with `cwd` = that worktree** (`ki-gate-tree-coupling`) and went RED→GREEN on A0's real diff, a **mutation spot-check** reverting A0's impl drove the gate back to RED (proving the gate is coupled to A0's output, not the controller's repo), Claude reviewed the green diff, the repair loop was bounded then escalated. *A `passed:true` whose `bun test` ran in the controller's cwd does NOT satisfy this clause.*
- **Tests are not flaky/bogus:** unit tests inject `fetchFn`/`run`/`spawnSync` fakes (no live network in unit runs); a mutation spot-check on the liveness classifier kills a mutant.
- Independent subagent review APPROVEs the whole system (AGENTIC_CONTRACT §5).

---

## §9 — Linkage to SP1 (the Agentic Fact Sheet) & timeline placement

This is **SP2 Inference Gateway / SP3 Free-Offload** on the master timeline (SP1 done → **SP2 (here)** →
SP4 Go/Bubbletea TUI). The integration is the concrete `llm`/`sampler`/executor **port** the Fact Sheet's
adapters bind to: free A0 agents produce diffs; **every diff still passes the 8-layer gate (A–H)** before
any `@implemented` claim. The offload makes the executors real; the Fact Sheet keeps them honest. Layers
F (ensemble disagreement) and G2 (judge jury) gain a live multi-preset endpoint here — cross-preset
sampling across *different providers* is exactly the disagreement signal F wants.

---

## §10 — Phase 0 unknown + the A0 documentation-bot prompt (fire on resume)

One unknown needs A0's own docs to resolve (A0 must be restarted so its MCP/doc-bot is reachable). Fire
this verbatim into the A0 documentation AI; record answers into the plan's Phase 0 before Phase 1:

> *Context: I drive Agent Zero headlessly via `POST /api/api_message` with `project_name`, and pin models
> per project through `_model_config`. I'm building an orchestrator that picks the optimal model per task.
> Answer with source file/line references:*
> 1. *How does A0 resolve the active chat + utility model for a request scoped to a named project —
>    precedence between global `usr/plugins/_model_config/config.json` and per-project
>    `usr/projects/<name>/.a0proj/plugins/_model_config/config.json` (`determine_plugin_asset_path`)?*
> 2. *Are the named presets I made in the web UI (openr / cerebras / Balance) stored as settings, as
>    `_model_config` assets, or elsewhere? What file/key, and can an agent create/select one purely by
>    writing files (no UI)?*
> 3. *Given `project_name` on the first `/api/api_message`, exactly where is `chat_model` / `utility_model`
>    read, and does changing per-project `_model_config` take effect without a container restart?*
> 4. *Is there any built-in API to switch the active model per request (vs. per project), e.g. via the
>    message body or `agent_profile`?*

**Acceptance for the whole epic:** all §5 facts `@implemented`; the §8 live e2e passes (≥2 pools, gate +
review hold); security §7 clean; an independent subagent review APPROVEs. Then mark SP2 complete on the
master timeline.
