# KAME-Rotor ↔ Orchestrator Integration — Design Spec

**Date:** 2026-06-17
**Status:** Approved (design); implementation pending
**Branch:** docs on `feature/tier5-agent-integration`; code on `a0/impl` worktree
**Supersedes for this epic:** extends the free-inference orchestration spec (`cbc4243`)

---

## 1. Goal

Make the **KAME key-rotor** and the **orchestrator/dispatch** integrate into a verified,
self-selecting, multi-model free-inference system. An orchestrator agent (Claude) queries **one Bun
health/recommend service** (reachable over the Tailscale funnel) for **free-first preset
recommendations**, then dispatches **free A0 implementer agents across multiple presets** so all 20+
keys / multiple providers are utilized via KAME's rotor — while **hallucinated code is made impossible
at the host gate**.

This is an *orchestrator-and-many-models* system. It has no value with a single model: the whole point
is selecting the optimal `provider:model` per task and spreading load so free-tier limits don't bottleneck.

## 2. Ground truth (verified from source this session)

- **KAME is a reactive *key*-rotor for ONE fixed model — not a model-selector.** It monkey-patches
  LiteLLM `unified_call` (`kame_engine.py:_kame_unified_call`), tracks health per `provider:model`
  identity, learns key health *from real call outcomes*, and **exposes no external query surface**
  (state is the in-process `_KAME_KEY_HEALTH` dict). `_get_all_api_keys` reads `API_KEY_<PROVIDER>`
  from `/a0/usr/.env` as a comma-list. Model choice is A0's `_model_config`, outside KAME entirely.
- **Using all 20+ keys requires spreading jobs across presets** — KAME only rotates keys *within* one
  `provider:model`; it never combines providers under one model.
- **`scripts/check-api-keys.ts` already provides ~70%**: multi-provider metadata probing (zero
  generation-quota burn), free-model discovery (`freeModelsOf`), free-first recommendation
  (`recommendModel`, `CODING_PRIORITY`/`REASONING_PRIORITY`), A0 `_model_config` pool-health readout
  (`activeModels`), `PROVIDERS`/`getHeaders`/`probeKey`/`fetchModels`/`parseProviderKeys`. It does NOT:
  prove a key *generates*, expose results remotely, or pick a *main/util pair* mapped to presets.
- **Dispatch today** POSTs `/api/api_message` with `project_name` (first message only) → A0 loads that
  project's `.a0proj` context pack + `_model_config` → KAME rotates that model's key pool. The four
  transports (MCP-SSE `p-canonclaw`, A2A, REST, Tailscale funnel; A0 token redacted — read at
  runtime from `~/.a0_api_key`) change *how you reach* A0, not *which model runs*.
- **Provider free caps** (grounded): OpenRouter 20 rpm / 50 rpd (→1000 rpd with ≥$10 credit),
  `/api/v1/key` reports limit+credit with no inference burn; Groq 30 rpm / 6K tpm / 14.4K rpd;
  Cerebras & SambaNova free Llama/Qwen/gpt-oss tiers; all `/v1/models` 401 on a bad key (cheap validation).

## 3. Locked decisions

1. **Query surface** — a stateless **Bun HTTP/JSON service** over the existing Tailscale funnel;
   health = live provider probes; MCP-wrappable later. **No KAME/Python edits.**
2. **Key proof** — a **per-`provider:model` cached 1-token generation smoke** (TTL + throttle) that
   proves generation without hammering free quotas; auth/metadata probe stays the fast default.
   Per-key proof available behind an opt-in flag.
3. **Model strategy** — **curated presets (provider:model pairs) + fleet-spread**: rank presets
   free-first by coding strength; single dispatch → best preset; fleet → round-robin across top-N
   healthy presets so every key pool (all 20+ keys) stays warm.
4. **KAME repo** — **clone for reference only; treat the live plugin as a black box.** All new code is
   TS in the guarded layer (bun:test + tdd-guard + `.facts` + test-quality-lint + Claude review). The
   container has no `bun`, so a Python/plugin edit would sit *outside* the test gate — the exact place
   hallucinated code slips through. Reference-only = velocity + anti-hallucination optimum.

## 4. Definitions

- **Preset** — an A0 project pinned to a `provider:model` (main) + util pair, whose key pool KAME
  rotates. Represented as `{ name, projectName, provider, mainModel, utilModel, keyEnv }`. Selecting a
  preset = dispatching to its `projectName`. (Initial presets mirror Justin's existing names:
  `openr`, `cerebras`, `balance`.) The exact A0 storage of named presets is resolved in Phase 0 via
  the A0 doc-bot; the orchestrator-side representation above is storage-agnostic.
- **Generation smoke** — a single ≤1-token chat-completion request against a free model on a provider,
  used to prove the key/model actually *generates* (not just authenticates). Cached with a TTL.
- **Live+generating preset** — a preset whose provider has ≥1 alive key AND a fresh successful
  generation smoke within the cache TTL.

## 5. Architecture & data flow

```
Claude orchestrator ──GET /recommend──▶ a0-health-server (Bun.serve, funnel)
        │                                   │  healthReport: merge probe + genProbe(cached) + preset rank
        │                                   ▼
        │                          check-api-keys core + genProbe cache + presets
        │
        └──dispatch(preset.projectName)──▶ runDispatch / runFleet (a0/impl)
                                              │ POST /api/api_message project_name=<preset>
                                              ▼ A0 project (preset) → _model_config → KAME rotates pool
                                              │ host gate: chown + bun test + dup-count + tsc
                                              ▼ Claude reviews GREEN diff → commit
```

**Single dispatch:** orchestrator calls `/recommend` → best live+generating preset → `runDispatch`
targets that preset's `projectName`. **Fleet:** `/recommend?n=K` → top-K healthy presets → `runFleet`
round-robins jobs across them, so K provider pools (and all their keys) run concurrently within
bounded concurrency.

## 6. Components (all NEW code is TS, gate-guarded, on `a0/impl`)

| Unit | Responsibility | Depends on |
|---|---|---|
| `scripts/lib/genProbe.ts` | Build a provider-correct minimal chat-completion body; classify a result `generated\|auth\|ratelimited\|server\|dead`; a TTL cache + throttle so free quotas aren't burned. Pure functions + an injectable `fetch`/clock for tests. | `PROVIDERS`, `getHeaders` |
| `scripts/lib/presets.ts` | `Preset` model; `rankPresets(live, free, genCache)` free-first by coding strength among live+generating; `fleetOrder(presets, n)` round-robin spread. | `recommendModel`, `CODING_PRIORITY`, `freeModelsOf` |
| `scripts/lib/healthReport.ts` | Compose the served JSON: `{ checked_at, providers, presets, recommendation, fleet }`. Merge probe data + genProbe cache + preset ranking. | the two libs + `check-api-keys` report shape |
| `scripts/a0-health-server.ts` | `Bun.serve` HTTP glue: `GET /healthz` (200), `/health` (full report), `/recommend?profile=&n=` (preset pick(s)), `/presets`. Reads token from `~/.a0_api_key`. Thin I/O boundary (smoke-tested, like `a0-dispatch-cli.ts`). | `healthReport` |
| `scripts/a0-fleet-cli.ts` | `a0:fleet` entrypoint: pull `/recommend?n=K`, build jobs, `runFleet` across preset projects. | `runFleet`, `runDispatch`, `healthReport` |
| dispatch wiring | A job targets a preset via the existing `DispatchTask.projectName` — **no signature break.** | `buildDispatchBody`, `runDispatch` |
| A0 preset projects (config/data, not code) | `canonclaw-openr` / `-cerebras` / `-balance`: each `.a0proj` context pack + `_model_config` pin (free models only). gitignored. | existing `.a0proj` pattern |

## 7. Error handling

- **genProbe quota safety:** never probe a `provider:model` more often than the cache TTL; a
  `ratelimited` (429) result is cached as "assume-live, skip re-probe" until TTL; never run the smoke
  inside the per-job hot path (only on `/recommend` cache-miss).
- **Service resilience:** a provider probe failure degrades that provider to `down` in the report but
  never 500s the endpoint; `/healthz` stays cheap (no provider calls).
- **Dispatch:** unchanged bounded-repair (≤ clamped 5) from `runDispatch`; a preset that fails its
  gate is reported per-job by `runFleet` without aborting siblings.
- **Free-only invariant:** `presets.ts` filters any non-free model id out of recommendations even if a
  key exposes paid endpoints; a paid id can never be recommended or pinned.

## 8. Testing strategy

- **Unit (bun:test, test-first):** `genProbe` classification + cache TTL + throttle (injected fetch +
  clock); `presets` ranking + free-only filter + fleet round-robin; `healthReport` merge shape.
- **Service:** route handlers unit-tested against an injected report; one **live smoke** (`curl
  /healthz` 200, `/recommend` returns a free preset) in Phase 3.
- **E2E (Phase 5):** orchestrator `/recommend` → `runFleet` across ≥2 presets → `docker logs
  agent-zero` shows `Chat|<model> ✅` on **two distinct `provider:model` identities** (proves
  multi-pool) → host gate green → Claude review.
- **Anti-hallucination spine (every unit):** Claude writes the failing test → a FREE A0 agent
  implements → host gate (chown + `bun test` + dup-count + tsc) → Claude reviews the GREEN diff →
  commit. New single files (A0's proven strength), never multi-function edits.

## 9. Security / constraints

- **Rotate the leaked A0 token** (literal redacted; it is in chat history and the untracked contract
  MD — treat as compromised). Never commit it or any `sk-or-v1-` key; the service reads the token from
  `~/.a0_api_key` (chmod 600). The only
  tracked `sk-or-v1-` strings are the fake fixture in `check-api-keys.test.ts` (benign).
- No `git push` without explicit authorization. No `.facts` hand-edits (`facts:stage/promote/demote`).
  No paid models. No Python/KAME edits. tdd-guard stays strict. Co-Authored-By: `Claude Opus 4.8`.

## 10. Out of scope

Refactoring KAME's algorithm; Tier-5 work; the pasted OpenRouter session cookies (secrets, discarded);
auto-purchasing OpenRouter credits to lift the 50→1000 rpd cap (operator decision, surfaced not automated).
