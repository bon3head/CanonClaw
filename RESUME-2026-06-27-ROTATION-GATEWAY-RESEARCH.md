# RESUME PRIMER — Rotation-Gateway Research Arc (2026-06-27)

> **Supersedes** `RESUME-2026-06-26-LITELLM-ROTATION-RESEARCH.md` for this arc. Read this first on resume.
> **Mode all arc:** RESEARCH/DOCS ONLY. Building the gateway (S0+) is **gated on explicit operator
> authorization** — operator chose "finish ALL research + stress-test methods BEFORE any building." facts>vibes.

---

## §A — Long-horizon goal + the locked decision
Build CanonClaw's bespoke **rotation inference gateway** (SP2) across 25+ free providers, as the swappable
free-inference port under the Agentic Fact Sheet IP. **DECISION (ADR-0004, Accepted):** *"Own the brain, rent
the transport, grow incrementally."* Domain/app (KAME rotation brain + single `classifyError` + `vault`
custody + `MerkleChain` audit + Fact-Sheet/governance) = OURS in TS/Bun; transport = RENT LiteLLM behind a
swappable `InferencePort` adapter (reversible). Clean-room donor algorithms, never fork. Build in 7 fact-gated
increments S0→S6 (critical path S0→S1→S5).

## §B — Phase / task state
- ✅ Phase 0 (plan) · ✅ Phase 1 (subagent plan review MINOR-FIX) · ✅ Phase 2 research (atoms A–E validated)
  · ✅ Phase 3 (synthesis → ADR-0004 + incremental plan).
- ✅ **Task #7 DONE — S0-readiness research** (perplexity P-A/P-B/P-C + LiteLLM routing doc run; written to
  `…-INCREMENTAL-PLAN.md` §S0-READINESS F1–F5). **Key result:** repo config uses `usage-based-routing-v2`
  (needs Redis) → **S0 baseline must use `simple-shuffle`** (Redis-free); native key-rotation-on-429 confirmed
  (refines B2); TDD split + secret handling confirmed.
- ✅ Cluster C DONE (C1 factsheet-coexist ✅, C2 categorical-superiority ✅, C3 config ✅; berry-13/key-cycle-proxy
  [Rust] + Mirrowel checked — moat unmet field-wide → hardens ADR-0004). Clusters A–E all green.
- ✅ Phase 4 dogfood DONE — appended the ATOMIC-VALIDATION / PRIOR-ART CLEAN-ROOM loop variant (V1–V8) to
  `docs/canonclaw-direction/2026-06-22-INGEST-RESEARCH-SPEC-LOOP.md`.
- ✅ **Phase 5 audit-council DONE** — 4 adversarial perplexity frames → **ADR-0004 HOLDS, sharpened** (R1 justify on
  moat+free-tier not rotation; R2 sharpen S0: 8GB footprint+supervision+version-pin; R3 reject OS-keychain/short-tokens
  for this context; new measure-first C-MF1 [S1 native-vs-KAME] + C-MF2 [S0 gate]). See ADR-0004 §Amendments + ledger
  §PHASE 5. **RESEARCH ARC COMPLETE.** Loop retired (CronDelete, no successor — next step is operator-gated build).
- ⛔ Build S0+ : DEFERRED until operator says "build" (and all research done).
- Task tracker (TaskList): #1✅ #2✅ #3 (Phase2) in_progress(effectively done) #4✅ #5 (dogfood) pending
  #6 (Phase5) pending #7 (S0-readiness) in_progress.

## §C — ALL session context files (the pointer list — read these to resume)
**Decision + plans:**
- `docs/decisions/ADR-0004-rotation-gateway-own-brain-rent-transport.md` — THE decision.
- `docs/canonclaw-direction/2026-06-27-ROTATION-GATEWAY-INCREMENTAL-PLAN.md` — S0–S6 build plan (fact-gated).
- `docs/canonclaw-direction/2026-06-27-IDEA-B-VALIDATION-PLAN.md` — the research plan (atoms, drift guards, loop §6).
**Ledgers / findings (high-signal):**
- `docs/canonclaw-direction/2026-06-27-IDEA-B-VALIDATION-LEDGER.md` — atom verdict table A1-A4,B1-B8,C1-C3,D1-D3,
  E1-E7 + decisive-Q rollup + REC draft + ARCHITECTURE DECISION block + machine-wide DNA pointers + loop registry.
- `docs/canonclaw-direction/2026-06-27-CLEANROOM-EXTRACTION.md` — KEYSTONE: free-llm-gateway + KAME full
  pseudocode (§3), moat (§4), port plan (§5), COMBINED ARCHITECTURE (§7), top8/top5 (§8), KAME×FLG matrix (§9).
- `docs/canonclaw-direction/2026-06-27-MCP-RESEARCH-FLOW-DOGFOOD.md` — the tool-flow trail (proto-skill).
- `docs/canonclaw-direction/2026-06-26-*.md` (prior session): PAINPOINTS-AND-DIFFERENTIATION, LITELLM-SOURCE-MAP,
  KAME-PORT-ARCHITECTURE-OPTIONS, KAME-ROTATION-EXTRACTION, INFERENCE-RUNTIME-DECISION, ROTATION-GATEWAY-USER-INTENT.
- `RESUME-2026-06-26-LITELLM-ROTATION-RESEARCH.md` — prior arc (verified LiteLLM findings §D; don't re-fetch).
- Phase-4 dogfood APPEND target: `docs/canonclaw-direction/2026-06-22-INGEST-RESEARCH-SPEC-LOOP.md` (the
  pre-existing "future agent skill" draft — operator wants the MCP flow folded INTO it).
**Existing TS substrate (the build reuses — do NOT re-port):** `src/ash-core/inference/{inferencePort,
liteLLMAdapter,quotaTracker,freeModelScore,freeOnlyGuard}.ts`, `vault/zeroizable-string.ts`,
`audit/merkle-chain.ts` (+ causal-dag, execution-proof, types), `executor/{executorPort,openCode*Adapter}.ts`,
`factsheet/{adapters,layers}`.
**Transport config (S0 — see §F):** `infra/litellm/litellm-config.yaml`, `.env.example`.
**repomix pack (tool artifact, NOT committed):** `$CLAUDE_JOB_DIR/tmp/flg-repomix.md` (free-llm-gateway, 56 files/191k tok).

## §D — Atom verdicts (all clusters validated; key facts)
- **A (runtime):** A1✅ TS/Bun (substrate exists) · A2🔧 OpenCode host (gateway host-decoupled) · A3✅ Bun.serve SSE
  passthrough (oven-sh/bun docs) · A4✅ localhost hop negligible. **Q2 language ANSWERED → TS/Bun.**
- **B (seam/security):** B2✅ **seam works BOTH ways** — LiteLLM accepts per-request api_key
  (`clientside_credential_handler`) + per-entry `cooldown_time` (`cooldown_cache`) → prior "class-specific cooldown
  gap" REFUTED; own-transport also proven (free-llm-gateway). B3✅ vault custody. B4✅ KAME 7-class classify
  (5xx-wins, daily-vs-minute) EXCEEDS LiteLLM status-only. B5✅ MerkleChain + inference-gateway control-plane.
  B6🔧 hardenable w/o HSM (loopback/OS-keychain/egress/OWASP-LLM01). B7✅ in-mem first, NO Redis single-agent.
  B8🔧 own per-key/per-class metrics (LiteLLM Prometheus = its side only). **Q1 seam ANSWERED.**
- **C (pillars):** PENDING completeness (architecture decision pre-answers C1: gateway=infra, factsheet=domain →
  coexist by clean layering).
- **D:** D1✅ KAME portable · D2🔧 openrouter-mcp consensus reusable (consensus_engine.py located, read pending)
  · D3✅ SSE passthrough + re-rotate-only-pre-first-chunk (resolves A4↔D3).
- **E (extracted features):** E1 analytics→Merkle · E2 dashboard(TUI subset) · E3✅ tool-call translation ·
  E4✅ token pre-flight · E5🔧 sticky(SHA-256 id) · E6✅ model auto-discovery · E7🔧 fgk gateway-keys.

## §E — Architecture + incremental plan (the build target)
Combined architecture (CLEANROOM §7): inbound → auth(fgk/master) → validate → format/translate → smart-resolve →
cache → sticky → **ProviderRouter [FLG penalty-decay + 7-gate + pre-flight + queue]** → **KeySelector [KAME
RPM-aware LRU + anti-dogpile + carousel]** → vault.decrypt→ZeroizingString → upstream (LiteLLM transport) →
**ONE classifyError** (KAME 5xx-wins, replaces FLG's 3 dispatchers) → adaptive cooldown + thaw → SSE safe_stream
(re-rotate pre-first-chunk only) → MerkleChain audit + analytics → response. Stages S0–S6 in the incremental plan.

## §F — S0-READINESS — RAW PROGRESS (in-flight; resume HERE)
**S0 = transport baseline:** `.env` from key file + boot LiteLLM proxy w/ free providers + one `/v1/chat/completions`
call + measure latency. **MAJOR FINDING (just read):** the proxy config + native rotation is **ALREADY WRITTEN**:
- `infra/litellm/litellm-config.yaml` has full `model_list` groups **free-coder / free-chat / free-util / free-any**
  with **multiple `api_key: os.environ/<VAR>` deployments per group** (= LiteLLM rotates/load-balances across keys
  natively), `router_settings: {routing_strategy: usage-based-routing-v2, cooldown_time: 60, allowed_fails: 1,
  num_retries: 3, enable_pre_call_checks: true, fallbacks: [free-coder→[free-chat,free-any], …]}`,
  `litellm_settings: {drop_params: true, request_timeout: 120, num_retries: 3}`. NO key literals (env only); free-only.
  ⇒ **Stress-test result (Q-D): native rotation across keys is CONFIG, not code — validates the rent-LiteLLM
  decision.** S0 reduces to: populate `.env` + boot + one call + measure.
- `.env.example` contract: `GEMINI_KEY_1..3 · OPENROUTER_KEY_1..6 · GROQ_KEY_1..3 · CEREBRAS_KEY_1..5`
  (SambaNova/Mistral/NVIDIA NOT wired). Validate keys: `bun run keys:check` (or `bun run dash`).
- **Boot command (from the config header):**
  `source .venv/bin/activate && set -a && source .env && set +a && litellm --config infra/litellm/litellm-config.yaml`
- Master key material: `/mnt/c/_DEVELOPMENT/.secret/accs_n_keys_AI.txt` (NEVER commit; .env chmod 600).
- The two agent-zero stacks (`~/agent-zero/.../usr/projects/canonclaw{,-gptoss}/stack/litellm/config.yaml`) are an
  OLDER tiered approach (Fast/Code-Fast/Expert/Heavy + LM Studio + NIM + Hydra) — reference only; the repo's
  free-* group config is current.

**S0-readiness OPEN QUESTIONS still to research (NEXT ACTIONS):**
- **Q-A (perplexity P-A):** LiteLLM proxy best practices — confirm `usage-based-routing-v2` + multi-key groups +
  `retry_policy`/`allowed_fails_policy` give true per-key rotation+class cooldown; loopback bind + master_key;
  env interpolation gotchas; free-tier gotchas. (Cite docs + GitHub issues.)
- **Q-B (perplexity P-B):** TDD strategy for a proxy-backed adapter — hermetic UNIT (inject `fetchFn`/mock,
  record-replay fixtures, contract tests) vs a GATED live smoke (manual, measures latency). **TDD-for-S0 nuance
  (DECIDED):** TDD'd part = the InferencePort adapter (given a fetch stub → parses/returns; given 429 → surfaces);
  the live proxy call = a SEPARATE gated smoke (evidence, not a TDD-Guard-watched test). Keeps strict TDD Guard
  satisfiable.
- **Q-C (perplexity P-C):** secure local .env handling for 25+ keys (chmod 600, .gitignore, no log leakage,
  loopback, proxy master-key).
- **LiteLLM proxy-config docs/source (primary):** confirm exact `router_settings` keys for native rotation/fallback
  (reuse RESUME-2026-06-26 §D; only fetch proxy-config specifics).
**Then:** write an "S0-READINESS" section into the incremental plan (or a dedicated note) + ledger; THEN cluster C
+ berry-13 + Phase 4 dogfood + Phase 5 audit-council; THEN await operator "build" for S0.

## §G — All MCP calls / research done this session (don't re-run; cite)
- **sequential-thinking:** ~52 thoughts (planning, cluster gates, arbiter syntheses, architecture decision,
  incremental plan, S0 framing). Thought history is ephemeral — conclusions are in the docs above.
- **perplexity (web+social, tokenless):** (1) OpenCode-vs-Crush + proxy latency; (2) machine-wide DNA ingestion
  best-practice; (3) sidecar security (B6) — MrFadiAi/free-llm-gateway surfaced, hardening patterns, OWASP LLM01;
  (4) control-plane prior art (B5) — tianpan.co inference-gateway pattern, control/data-plane split; (5) fork-vs-
  rewrite-vs-wrap → strangler-fig; (6) own-transport-vs-rent-LiteLLM → blend, 24-adapter tax is dominant cost;
  (7) MVP/YAGNI + language → rotation-first MVP, TS-repo + LiteLLM-as-service. Key forum cites in PAINPOINTS doc +
  ledger. **S0 perplexity P-A/P-B/P-C NOT yet run.**
- **gentleman-book (keyword search_book; semantic DOWN — needs OPENAI_API_KEY/Ollama):** Hexagonal Architecture,
  Clean Architecture (Ch.5 Plugins, Ch.11 maintenance MySQL→PostgreSQL, Ch.13 Adapters), **AI Orchestration
  Patterns** ("LLMs are external infrastructure; domain pure; never let the model make architecture decisions").
- **context7:** `/oven-sh/bun` SSE/streaming (A3 ✅).
- **repomix:** packed free-llm-gateway → `$CLAUDE_JOB_DIR/tmp/flg-repomix.md`.
- **clean-room extraction subagent** `aaee37206b4d93902` (sonnet, 149k tok): full pseudocode → CLEANROOM-EXTRACTION.md.
- **plan-review subagent** (sonnet): MINOR-FIX verdict (Phase 1 gate).
- **Primary source read:** LiteLLM v1.89.2 in `.venv` (clientside_credential_handler, cooldown_cache,
  cooldown_handlers, base_routing_strategy, cooldown_callbacks); KAME `kame_engine.py` v1.0.3; free-llm-gateway
  modules (key_encryptor, smart_router, rate_tracker read directly; rest via subagent).

## §H — Adaptive loop state
- Active durable cron: **53c745cc** (`17 */3 * * *`, 7-day expire). Chain: 5da3c0f1→771bc531→618ef8e1→68ebe044→
  117a6717→a4c5b1a2→53c745cc (replacement count 6). Self-replacing protocol: each fire reads state → does next
  unblocked unit → updates ledger+commits → CronDelete self + CronCreate adapted successor → completion guard
  (delete-no-successor only when Phase 5 GREEN). CURRENT FOCUS now = **cluster C completeness + berry-13 →
  Phase 4 dogfood → Phase 5 council** (S0-readiness DONE). Invariant #1 points here (this primer).

## §I — Constraints / invariants to preserve (verbatim)
- RESEARCH/DOCS ONLY until operator authorizes building S0; building = first production code.
- NEVER: `git push` w/o explicit auth · `git add -A`/`.` · `--no-verify` · touch `.facts`/`.facts.staging` ·
  blanket `facts check`. Commit footer needs a BLANK LINE before `Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>`
  (commitlint warns otherwise — non-blocking).
- Free-only (group aliases free-coder|free-chat|free-util|free-any; never hardcode a model id/key literal).
- Keys: `/mnt/c/_DEVELOPMENT/.secret/accs_n_keys_AI.txt`; `.env` chmod 600, never committed; keys never in agent context.
- Stack: Bun/TS, `bun:test`; sovereign/local-first/8GB/no-telemetry. Avoid `cd` in Bash (CWD persists → use absolute paths).
- One stage/cluster = one commit; explicit file staging.

## §J — EXACT resume actions (ordered)
1. Re-read this primer + the LEDGER + the INCREMENTAL-PLAN + ADR-0004.
2. ✅ **DONE — S0-readiness research** (P-A/P-B/P-C + LiteLLM routing doc → `…-INCREMENTAL-PLAN.md` §S0-READINESS
   F1–F5; committed). Result: S0 must use `simple-shuffle` not the repo's `usage-based-routing-v2` (Redis);
   native rotation-on-429 confirmed; TDD split + secrets confirmed. **NEXT real action = step 3.**
3. ✅ **DONE — Cluster C** (C1/C2/C3 ✅; berry-13[Rust]/Mirrowel checked → moat unmet field-wide; committed).
4. ✅ **DONE — Phase 4 dogfood** (atomic-validation loop variant appended to `…-INGEST-RESEARCH-SPEC-LOOP.md`).
5. ✅ **DONE — Phase 5 audit-council** (ADR-0004 HOLDS, sharpened: R1/R2/R3 + C-MF1/C-MF2; recorded in ADR §Amendments
   + ledger §PHASE 5). Research arc complete.
6. ✅ Loop retired (CronDelete, no successor — Phase-5-GREEN completion guard satisfied; next step operator-gated).
7. STOP — await operator "build S0" before any code. Then execute S0 per the incremental plan
   (TDD red-first: adapter unit tests first; the live proxy call is the gated smoke), honoring the Phase-5
   checkpoints — C-MF2 at S0 (8GB footprint + supervision + LiteLLM version-pin; `simple-shuffle` not usage-based-v2)
   and C-MF1 at S1 (native-rotation vs KAME-carousel on free providers before building the custom carousel).

---

## §K — RESUME POINT (2026-06-27, post-arc review + NOVEL-PILLARS HUNT — COMPLETE)
**Meta-context:** After the research arc completed, the operator ran a 5-step review request (tasks #8–#12):
(8) seqthinking review of ADR-0004 → **DONE** (sound, no change; surfaced 2 under-headlined props). (9) read-only
S0-readiness review subagent → **DONE** (verdict **S0-READY-WITH-GAPS(4)**; report at
`$CLAUDE_JOB_DIR/tmp/s0-readiness-review.md`; corrected stale CLAUDE.md baseline → **197 pass/0 fail**; `quotaTracker`
atomic reserve CONFIRMED; stray `vitest` in `tests/ash/memory/dwm-scaling.test.ts`). (10) best-practice grounding
(perplexity ×2 + gentleman-book) → **DONE** (all findings grounded; refinements: name the S1 key-injection seam a
`CredentialProvider` port; make single-process atomic-reserve an explicit invariant + note `rate-limiter-flexible`/
Redis escape hatch). (11) context7 seed into skill-info doc → **DONE** (exact LiteLLM `router_settings` +
`rate-limiter-flexible` contracts; commit `06c07e2`). All of #8–#11 are committed: `06c07e2` (+ earlier arc commits).

**(12) NOVEL-PILLARS HUNT — COMPLETE (2026-06-27).** Method per operator: iterative perplexity
calls that jump off each other + sequentialthinking between, all grounded in CanonClaw context (sovereign, local-first,
no-telemetry, 8GB, FREE-tier 25+ third-party providers, agent-orchestrated, fact-sheet-as-IP). Surface NOVEL pillars
beyond the existing **6** (cleanroom §4: 1 custody+zeroize · 2 tamper-evident audit · 3 Agentic Fact Sheet · 4
agent-can't-override governance/egress · 5 agent-orchestratable control plane · 6 determinism).

- **Iterations done:** iter-0 framing (seqthinking) + **iter-1 Q1 fired & digested.** Q1 = "what architecture props
  beyond rotation/custody/audit are load-bearing for an agent-orchestrated gateway over UNTRUSTED FREE providers
  (two-way trust, prompt-injectable agent at control plane, local-first, quota-as-scarce-resource)?" (web+scholar).
- **Q1 raw findings (don't re-run):** named patterns — continuous trust governance / output-provenance + guardrail
  contracts (cryptographic receipts/attestations of model version + prompt fingerprint); confused-deputy hardening
  (sandboxed delegation, runtime policy enforcers, **watchdogs that override/revoke agent actions**); local-first
  governance/sovereignty primitives; **quota-aware routing = ledgered quotas + fair-queueing across a depleting pool**;
  supply-chain transparency / provider-swap-without-lock-in; caching-with-integrity; federated **policy-as-code**;
  local-first observability/tamper-evident logs. arxiv leads: **2410.21218 "Lifting the Veil on the LLM Supply Chain"**,
  **2411.14513 "Towards a Middleware for LLMs"**.
- **3 candidate NOVEL pillars already surfaced (validate + sharpen, then append):**
  - **P7 — Untrusted-provider response containment / two-way trust boundary** (STRONGEST, most CanonClaw-specific):
    our 6 pillars protect OUR side (keys, our audit, our fact-sheet) but NOTHING verifies/contains what a sketchy FREE
    provider RETURNS — manipulated output, response-side prompt-injection (instructions in the completion), model-swap/
    drift, response-as-covert-exfil/return-channel. Gateway must treat each provider response as untrusted input
    (provenance + integrity gate + schema/guardrail before it reaches the agent).
  - **P8 — Active confused-deputy hardening at the AGENT control plane** (sharpens pillar 4 with an ACTIVE dimension:
    watchdog/revocation of agent-issued control actions, not just "agent can't edit config").
  - **P9 — Quota-as-ledgered-economy** (sharpens pillar 6/rate-tracking: fair-queueing + horizon planning across a
    depleting shared free-tier pool — quota, not $, is the scarce resource; this is structurally different from
    enterprise $-budget governance).
  - (+ from ADR review, already in ledger: **deterministic key-reservation** sharpens P6; **observability==control-
    plane-face** sharpens P5.)
- **DONE (iter-2 Q2 + iter-3 Q3 + synthesis):** Q2 (provider-response trust) and Q3 (quota-economy + control-plane
  confused-deputy) fired web+scholar, each digested via sequentialthinking, grounded once more via gentleman-book, then
  synthesized. All three candidates survived as DISTINCT, cited, project-grounded pillars → **CLEANROOM §4 extended
  6→9** (new sub-section **§4.1**):
  - **P7 — Untrusted-provider response containment / two-way trust boundary.** Novel thesis: every surveyed secure
    gateway (Emergence, Enterprise Secure AI Execution Engine, SAGA, Countermind) treats trust as one-directional
    (agent untrusted, provider trusted) — P7 inverts it; moat = free-tier rotation makes cross-provider consensus +
    canary model-fingerprint nearly free. Cite arXiv 2510.27140 / 2410.21218 / 2504.21034 / Countermind.
  - **P8 — Bounded delegation / confused-deputy containment for the agent-driven control plane.** Resolves the P4↔P5
    tension (static immutability vs agent CAN drive the plane). Cite Hardy 1988 / Macaroons / OAuth2.1 / SAGA.
  - **P9 — Quota-as-ledgered-economy.** Reuses MerkleChain as the append-only quota ledger; WFQ/DRR fair-queueing +
    daily-reset horizon planning; structurally ≠ FinOps. Cite arXiv 2503.17691 / 2309.07363.
- **Boundary unchanged:** research/docs-only; building S0+ gated on explicit operator authorization. Loop stays
  RETIRED. Auto-resume cron `2b2bb73c` (3:10 PM daily) may now self-retire — the hunt it guarded is done. Commit
  footer needs a blank line before `Co-Authored-By: Claude Opus 4.8`.
