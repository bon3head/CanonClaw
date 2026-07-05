# Orchestration Stack — Disk-Reality Reconciliation (2026-07-05)

**Status:** Analysis/plan — docs-only. Build steps are operator-gated per the
2026-06-27 rotation-gateway research arc close-out ("no build until operator says build").
**Input:** `docs/agent-docs/7-5-26-CanonClaw Orchestration Stack — Consolidated Architecture Reference.md`
(external research synthesis proposing New-API / KAME / CC Switch / All API Hub + a headless Agent-SDK path).
**Method:** local recon → scoped `.facts` verification → arbiter synthesis
(grounded-architecture-validation loop). On-disk evidence outranks the reference throughout.

---

## 1. Current-state reconstruction (verified on disk this session)

### Implemented and ratified
| Subsystem | Evidence | Status |
|---|---|---|
| Fact-ledger trust chain (Tier 5 + Phase 7 D1–D6) | `.facts` upstream-parseable, `.facts.evidence` sidecar, V2 bundle hashes, command-template allowlist, merge-time identity diff-guard, `promote-facts.yml` CI bot; gates 239/239 + 555/555 (2026-07-05, commit `40395f2`) | ✅ DONE (CI bot needs GitHub App provisioning — human gate) |
| A0 + KAME dispatch machinery | 14 `@implemented` facts, `--tags kame-integration`: health server `:8723`, capacity probes, free-first fail-closed ranking, fleet spread, host gate. `agent-zero` container live at `:5080` | ✅ Facts-ratified, running |
| OpenCode primary executor | `src/ash-core/executor/{executorPort,openCodeAdapter,openCodeServerAdapter,opencodeClient,writeOpencodeConfig,a0Adapter}.ts`; e2e-proven 2026-06-21 per `docs/canonclaw-direction/OPENCODE-INTEGRATION-REFERENCE.md` | ✅ Code + e2e (no dedicated facts tag — cluster `executor`/`opencode` empty) |
| stack/ operational hub | `stack/docker-compose.yml`: LiteLLM `:4000` (`STORE_MODEL_IN_DB=False` — Postgres deliberately skipped), open-webui `:3000`, **ai-hub-manager `:8081`** (FastAPI+Vue: health/routing/telemetry/guard routers, spend_reader, model_inventory, `router_profiles.yaml` SLOOptimizer), searxng, pipelines. 54 backend tests PASS (2026-06-29) | ✅ Committed, smoke-passed; not booted in this checkout |

### Partially implemented / scaffolding
| Subsystem | Evidence | Status |
|---|---|---|
| Rotation-gateway transport (S0) | `infra/litellm/litellm-config.yaml` fully written (free-coder/chat/util/any groups, multi-`api_key: os.environ/*` deployments = native rotation); `litellm` **now installed** in `.venv/bin/litellm` (stale 6-26 memory refuted); **no `.env`** → never booted here | 🔧 Config + binary ready; boot unproven |
| Inference substrate | `src/ash-core/inference/{inferencePort,liteLLMAdapter,quotaTracker,freeModelScore,freeOnlyGuard}.ts` | 🔧 Code exists, **zero facts tags** → unratified scaffolding per GIT-STATE-PRIMER rule |

### Architectural intent only (no code)
- Rotation gateway S0–S6 build (ADR-0004 **Accepted**, research arc complete, build operator-gated).
- Headless Claude / Agent SDK worker (`docs/AUTONOMOUS-CODER-MVP-PATH.md` — exploratory memo; no adapter code).
- Everything specific to the 7-5-26 reference: **New-API, CC Switch, All API Hub appear nowhere on disk
  outside the reference itself** (no container, no config, no decision record).

---

## 2. Recommended target architecture

**Decisive framing the reference misses: CanonClaw runs two inference lanes with different
trust and cost profiles, and the reference conflates them.**

- **Lane 1 — trusted architect (Claude).** Paid for via Claude Code Pro; launch tooling `cgc` +
  claude-auto-retry. The reference's New-API/relay/CC-Switch/All-API-Hub apparatus exists to make
  this lane cheap via third-party relays — a **procurement/risk decision** (unverified credit claims;
  code + secrets routed through relay operators), not an architecture gap. Nothing on disk needs it.
- **Lane 2 — untrusted free builders.** A0+KAME today (facts-ratified), rotation gateway S0–S6 as
  the owned-brain successor (ADR-0004), OpenCode as primary executor, the facts harness as the
  reward signal.

**Verdict on Gateway-first vs Headless-SDK:** neither "stack" is adopted wholesale.
- Gateway = **LiteLLM per ADR-0004** (config already written, two deployments on disk). New-API does
  **not** become primary gateway.
- Headless path = **primary for Lane-1 queryability**, but collapsed into the existing seam:
  a `claudeCodeAdapter` implementing `executorPort` (ADR-0005 black-box contract), **TS/Bun, not the
  reference's Python `CanonClawClient`**. The orchestrator-queryable service the reference wants is
  the facts-gated autonomous loop over `executorPort` — not a new HTTP product.
- The reference's `fact_ledger.jsonl` appends are **rejected as written**: ledger writes go only
  through the sanctioned facts pipeline (hook-protected `.facts` / `.facts.evidence`, Phase-7 chain).

## 3. Redundancy and replacement analysis

| Component | Verdict | Rationale (on-disk evidence) |
|---|---|---|
| **New-API** | **Do not adopt now** — re-evaluate only IF ≥2 Anthropic-format relay accounts are ever adopted, and then as ops tooling outside the trust chain | Duplicates LiteLLM router fallbacks (already config'd) and KAME rotation; stacking KAME→New-API→keys = triple rotation with disagreeing cooldown state. AGPLv3 + Postgres + Redis contradicts repo stage (`stack/docker-compose.yml` comment skips Postgres deliberately; B7 atom: no Redis single-agent) |
| **KAME** | **Keep, narrowed** to the A0 builder-crew lane it already serves; long-term successor is the S0–S6 owned rotation brain (already ADR'd — clean-room, never fork) | 14 `@implemented` facts; reference-only constraint (The Law #3). Reference wrongly places KAME inside the CanonClaw agent loop — on disk the orchestrator never routes through A0/KAME |
| **CC Switch** | **Ops appendix only** — not core architecture | Launch tooling already owned by `cgc`/claude-auto-retry; only one Lane-1 provider in use. Adopt only if multiple `ANTHROPIC_BASE_URL` providers become real |
| **All API Hub** | **Redundant** — role already occupied by `stack/ai-hub-manager` (self-hosted, tested, committed) | Browser extension only becomes convenient if relay accounts with daily check-ins are adopted (human gate) |
| **Python CanonClawClient + fact_ledger.jsonl** | **Replace** with TS `claudeCodeAdapter` behind `executorPort` + sanctioned facts writes | Duplicates the Bun substrate; jsonl appends violate ledger discipline |
| **Verification middleware (identity probes)** | **Keep the concept, minimal** — future preflight fact in the gateway lane, evidence via bundles | Only matters once a gateway/relay can silently swap models; premature before S0 |
| **A0 + KAME as a whole** | Keep while it is the only proven Lane-2 crew; the autonomous-loop MVP treats it as one adapter among `opencode|claude-code|a0` | Facts-ratified + running; dispatch-safety caveats documented in memory (`kame_a0_harness`) |
| **Two LiteLLM configs** (`infra/litellm/` vs `stack/litellm/`) | Consolidate: `infra/` is repo-canonical for free pools; `stack/` compose should mount or reference it (or document divergence) | Duplicate drift risk |

## 4. Repo-driven implementation plan (ordered; all build steps operator-gated)

1. **S0 gateway smoke** (smallest step; everything on disk): populate `.env` from
   `/mnt/c/_DEVELOPMENT/.secret/accs_n_keys_AI.txt` (chmod 600, never commit), switch
   `routing_strategy: usage-based-routing-v2 → simple-shuffle` (S0-readiness finding: v2 needs Redis),
   boot `.venv/bin/litellm --config infra/litellm/litellm-config.yaml`, one `/v1/chat/completions`
   against `free-coder`, record latency → `facts:stage` the S0 facts.
2. **`src/ash-core/executor/claudeCodeAdapter.ts`** implementing `executorPort`: spawn
   `claude -p <prompt> --output-format json --permission-mode acceptEdits`; capture
   `session_id`/`model`/`total_cost_usd`; treat `stop_reason: "refusal"` as a distinct non-ok
   outcome. Red-first tests in `tests/ash/`. This delivers the reference's Architecture-B value
   inside the existing seam.
3. **Autonomous-loop MVP** (`scripts/autonomous-loop.ts`, the TAOR loop from
   `docs/AUTONOMOUS-CODER-MVP-PATH.md`): select `@spec` fact → dispatch via `executorPort`
   (opencode primary; claude-code; a0) → scoped `facts:check` + `bun test` → `facts:promote` on
   green, park on budget-exhausted. Phase-7 D1–D6 is exactly the reward-signal hardening this
   loop consumes.
4. **LiteLLM config consolidation** (`infra/` canonical; `stack/` mounts or documents divergence).
5. **Facts ratification of the executor/inference clusters**: stage facts tagged `executor` /
   `inference` for the adapters the loop depends on (clusters are currently empty — code without
   facts is unverifiable by contract).
6. **Relay-provider evaluation** (human-only gate): verify credit claims by account creation before
   any New-API re-evaluation. Not blocking anything above.

**Docs to update:** this file (done); annotate the 7-5-26 reference header pointing here;
`docs/CONTEXT.md` session block; SESSION_RESUME_PRIMER.md.

## 5. Discrepancies log (reference vs disk)

1. Reference: "New-API is the primary gateway." Disk: gateway decision already ratified as
   LiteLLM-rented transport (ADR-0004, Accepted 2026-06-27, amendments; config written twice).
2. Reference: "four components… none overlaps; all are necessary." Refuted: three of four overlap
   existing on-disk components (LiteLLM fallbacks, ai-hub-manager, cgc/auto-retry).
3. Reference: fact-ledger = `fact_ledger.jsonl` appends. Disk: hook-protected staged/promoted
   ledger with hash-chained evidence sidecar and CI-bot ratification (Phase-7, completed 2026-07-05).
4. Reference: KAME sits inside the CanonClaw agent loop above the gateway. Disk: KAME lives only
   inside the untrusted A0 lane behind the health-service/dispatch seam; also keys come from
   `/a0/usr/.env` + call-time model config, not only the Settings UI.
5. Reference: PostgreSQL + Redis assumed for the gateway. Disk: single-user stage explicitly
   rejects both (`stack/docker-compose.yml` comment; B7 atom).
6. Stale memory corrected: `litellm` IS installed (`.venv/bin/litellm`); the 2026-06-26
   `inference_rotation_not_wired` memory predates it. `.env` still absent → rotation still unproven.
7. Unverified-this-session (flagged, not adopted): all relay/credit claims, upstream repo URLs
   (`Kame696/kame-api-engine`, `Huaer02/cc-switch`, `qixing-jk/all-api-hub`, New-API version),
   Fable-5 pricing/effort/fallback-beta details. Verify live before building anything on them.
   No Opus-4.1 references exist in repo config (nothing to migrate).
