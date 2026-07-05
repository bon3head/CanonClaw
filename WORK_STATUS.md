# WORK_STATUS — CanonClaw Whole-System PRD Validation (raw ledger)

**Started:** 2026-07-05 (session e743417e, post D6-completion, HEAD e62f94e)
**Mode:** grounded-architecture-validation — research/docs ONLY; build gated on operator authorization.
**Mission sentence (operator):** "Free API rotating coding harness that reins in hallucination,
leverages maximum quality inference, and integrates seamlessly with other agent tools."
**Deliverable:** hardened PRD spec via openspec workflow + verification appendix.
**Survival rule:** every cluster's findings land HERE before advancing (compaction-proof).

## Inputs folded in
- Operator raw message 2026-07-05 (baseline-poisoning destruction semantics; ≤32B little-coder claim; A2A; TUI query lane).
- `<report>`: New-API repositioned as "Claude Aggregator Node" — upstream provider block BEHIND LiteLLM (Claude relay lane only). Repo cloned at `C:\_DEVELOPMENT\new-api`.
- `<prompt>`: 5-phase audit method + 6 deliverables + weighted reference posture (free-llm-gateway 1.1x, Claude-Code/little-coder/oss-harness/master_harness_dna strong, A0+KAME cautious, crush TUI polish).
- `<prompt2>`: path map (Windows new-api checkout, Agent_Zero at ~/projects/Agent_Zero, opencode.jsonc).
- Prior art already ratified on disk: ADR-0004 (own brain/rent LiteLLM), 2026-07-05 reconciliation doc, Phase-7 D1–D6 evidence chain (COMPLETE, gates 239/239 + 555/555).

## Atom table (verdicts: ✅ validated · 🔧 validated-with-rework · ❌ refuted · ⬜ pending)

| Atom | Claim (falsifiable) | Verdict | Crux / Source |
|---|---|---|---|
| A1 | LiteLLM natively rotates/load-balances multiple keys per group | ✅ (prior) | infra/litellm/litellm-config.yaml multi-deployment; 6-27 ledger B2 |
| A2 | New-API fits as an upstream provider block behind LiteLLM (Claude relay lane), no triple-rotation | ⬜ | report claim; verify vs LiteLLM config shape + ADR-0004 seam |
| A3 | Relay model-identity fingerprint probe is buildable as preflight fact (evidence bundle, not jsonl) | ⬜ | report verify-claude.ts; map onto facts pipeline |
| A4 | KAME-brain S0–S6 remains the right rotation successor for the FREE lane | ⬜ | ADR-0004 + CLEANROOM §7 vs new inputs |
| B1 | little-coder on disk contains proven ≤32B tactics extractable clean-room | ⬜ | docs/claw-research/little-coder |
| B2 | Baseline-poisoning detection + session-destruction semantics are specifiable atop the facts chain | ⬜ | GREENFIELD — no current spec covers it |
| B3 | Facts trust chain is the crypto-verifiable factsheet anchor (nothing parallel needed) | ✅ | Phase-7 D1–D6 complete 2026-07-05; ADR-0008 |
| B4 | oss-harness / master_harness_dna contain evaluator/reward patterns that tighten the loop | ⬜ | docs/claw-research/{oss-harness,master_harness_dna} |
| C1 | Agent Zero actually features A2A + MCP + TUI-queryable surfaces worth borrowing | ⬜ | ~/projects/Agent_Zero |
| C2 | Standalone TUI query lane exists via OpenCode serve/TUI or crush patterns | ⬜ | OPENCODE-INTEGRATION-REFERENCE + claw-research/crush |
| C3 | executorPort seam covers headless-claude + A2A consumers without new architecture | ⬜ | src/ash-core/executor/* |
| D1 | CanonClaw itself exposable as MCP/A2A service for other harnesses | ⬜ | opencode.jsonc; MCP surface |
| D2 | Free OpenRouter "agents with abatement baked in" exist and are offload-able | ⬜ | EXTERNAL — perplexity |
| E1 | openspec change structure fits this PRD (propose→stage→implement→verify→CI-ratify) | ✅ (process) | AGENTIC-CONTRACT §OpenSpec↔.facts |

## Cluster findings (append-only)

### Cluster B1/B4 — little-coder + gateway + harness libraries (2026-07-05)
- **B1 ✅ (rich):** little-coder = pi substrate (agent loop, multi-provider, TUI, session tree, compaction,
  4 tools, ~1000-token sysprompt) + 20 extensions + 30 skills + Python bench harness. 9.7B Qwen beat
  frontier entries on Aider Polyglot; canonical model Qwen3.6-35B-A3B on llama.cpp (8GB-VRAM MoE trick:
  experts in RAM, attention on GPU). **The ≤32B abatement mechanisms are named extensions:**
  `read-guard`/`read-guard-edit` (read-before-edit enforcement), `evidence`/`evidence-compact`,
  `quality-monitor`, `output-parser`, `permission-gate`, `knowledge-inject`/`skill-inject`,
  `subagent` (isolated read-only sub-coders), `thinking-budget`, `checkpoint`, `plan-mode`,
  `finalize-warn`, `shell-session`, `llama-cpp-provider` (n_ctx auto-detect from /props). MIT-class? — check LICENSE.
- **free-llm-gateway:** extraction ALREADY DONE — 2026-06-27-CLEANROOM-EXTRACTION.md §3 pseudocode +
  §7 combined architecture (penalty-decay, 7-gate, pre-flight, sticky SHA-256, fgk keys). Cite, don't redo.
- **B4 🔧:** oss-harness = SHA-pinned manifest w/ adoption classes: opencode ADOPT (primary executor —
  matches disk), mini-swe-agent TEMPLATE (SP3 loop, 188-line core), Agentless HARDEN (validateStage:
  reproduction + regression-select + majority-vote → hallucination-abatement relevant), plandex/goose
  REFERENCE (Bubbletea TUI + cumulative-diff staging). Adoption decisions live in
  docs/canonclaw-direction/ADOPTION-LEDGER.md. master_harness_dna = clean-roomed Claude-Code/Hermes/
  OpenClaw DNA (context compression, TUI state-sync, isolation) in 4 REPOMIX batches.

### Cluster C1 + B1-deep — Agent_Zero A2A + little-coder mechanisms (2026-07-05)
- **C1 ✅:** Agent_Zero at ~/projects/Agent_Zero has REAL A2A: `fasta2a==0.5.0` (pydantic-ai FastA2A).
  `helpers/fasta2a_server.py` (Worker + InMemoryBroker/Storage + AgentCard Skill schema, graceful stub
  when lib absent), `helpers/fasta2a_client.py` (AgentConnection: URL+timeout+token), `tools/a2a_chat.py`
  + system-prompt tool card. So A2A-protocol interop = borrow the FastA2A server/client SEAM shape;
  CanonClaw-side would be TS (a2a-js or hand-rolled agent-card + tasks endpoints) — protocol, not code, ports.
- **B1-deep ✅ (the abatement DNA, from docs/architecture.md + v0.1.0 mapping):** load-bearing mechanisms:
  (1) **Write-refuses-on-existing-files** — runtime invariant, not guidance (model physically cannot
  clobber; Edit-only path with recovery guidance); (2) **quality.py / quality-monitor** — empty/
  hallucinated/looped response DETECTION in-loop; (3) **output_parser** — text-based tool-call extraction
  + JSON repair for small models; (4) **thinking-budget cap** with partial-thinking reuse; (5)
  **context_manager** — prompt compression, message pruning; (6) **skill/knowledge injection** —
  selected per-task, not always-on; (7) **per-model profiles** (config.py); (8) **checkpoint/** —
  file snapshots before Write/Edit + rewind; (9) **deliberate.py** — parallel reasoning branches;
  (10) tool-output truncation first_half+last_quarter. v0.1.0 = same mechanisms as pi extensions.
  **B2 design anchor:** poisoning-abatement = detect (quality-monitor) + verify (facts/evidence chain)
  + rewind/destroy (checkpoint + session kill). little-coder proves detect+rewind; CanonClaw owns verify.

### Cluster A2/A3/C2/D2 — gateway node, fingerprinting, TUI lane, OpenRouter reality (2026-07-05)
- **A2 🔧 (conditional):** New-API upstream checkout REAL at `C:\_DEVELOPMENT\new-api` (calciumion image,
  PG+Redis compose, SQLite default noted in compose comments). Aggregator-node framing (New-API :3000 as
  Claude-relay pool; LiteLLM gets a provider block `api_base: http://localhost:3000/v1`) is clean layering
  IFF: (1) scoped to the Claude relay lane only — free pools NEVER route through it (no triple rotation);
  (2) it stays OUTSIDE the harness trust chain; (3) fingerprint verifier is a precondition of use.
  KAME upstream also vendored at docs/claw-research/kame-api-engine (kame_engine.py + tests).
- **A3 🔧 (validated w/ hard limits):** Field consensus: identity prompts spoofable; behavioral probes
  (LLMmap: 8 queries, >95% acc over 42 versions) work vs NON-adversarial substitution; logprob analysis =
  strongest black-box signal but provider-dependent; TEE attestation the only robust defense; naive
  probe-after schemes defeated by parallel-serve side-channel (route audit probes to real model).
  Practical prior art: `mintesnot-teshome/llm-verify` (32 forensic prompts, reseller scenario).
  Sources: arXiv 2504.04715, 2604.21083 (GateScope), 2604.18179, 2606.16100.
  PRD stance: verifier catches cost-cutting resellers (the common case), NOT determined adversaries —
  embed probes in normal traffic, add latency/anomaly signals, treat relays as untrusted regardless.
- **C2 ✅:** standalone TUI/query lane exists without new build: `opencode serve` (:4096 headless HTTP) +
  `opencode run --attach` + web TUI + ACP; crush (Go/Bubbletea) + plandex = TUI polish pattern library only.
- **D2 ❌→🔧 (operator claim corrected):** OpenRouter serves MODELS, not hosted agents. No abatement is
  "baked in" — closest: server-side agentic tools (openrouter:web_search/web_fetch, Exa $0.005/req),
  structured outputs, free-models router that auto-filters for tool-calling support. ~28 free models
  (Qwen3 Coder 480B 262K ctx, DeepSeek R1/V3, GPT-OSS 120B). Limits: 20 rpm; 50/day (<$10 lifetime) or
  1000/day ($10+ once); failed attempts count; **official: extra accounts/keys do NOT raise free limits
  (globally governed)** → rotation value on OpenRouter free = failover/availability, NOT capacity
  multiplication; capacity lever = $10-once per... (per account tier). Abatement stays CanonClaw-side.

### ALIGNMENT LEDGER (operator-intent ↔ evidence; corrections logged, not buried)
1. "Free OpenRouter agents with hallucination abatement baked in" → REFUTED as stated; reframed:
   offload to free tool-calling models via our rotation lane; abatement (quality-monitor + facts gate)
   stays local. Server-side web-search grounding is available and cheap where wanted.
2. Multi-key/multi-account rotation multiplies OpenRouter free capacity → REFUTED by official docs;
   still TRUE across DIFFERENT providers (Groq/Gemini/Cerebras/Mistral each have independent quotas).
   KAME-style rotation remains correct at the PROVIDER-diversity level.
3. "Port/pull/adopt all HD code" now → SEQUENCED, not immediate: bulk import would break TDD-Guard
   red-first discipline and the facts contract. The PRD orders ports into spec-gated increments
   (each: openspec change → facts:stage → red test → port → green → promote). Correction, not refusal.
4. /insights: no such skill exists in this harness's skill list — arbiter synthesis + this alignment
   ledger serve that role; flagged rather than silently skipped.
   **CORRECTED 2026-07-05 (next session):** /insights EXISTS and ran — report at
   `~/.claude/usage-data/report-2026-07-05-130055.html` (8 sessions analyzed). Actionable findings
   folded into the PRD arc (see §INSIGHTS INTEGRATION below).
5. Perplexity MCP tokenless backend returning answer:null on ALL queries (3 probes, fresh backend_uuid
   each) → routed around via built-in WebSearch; durable fix = session+CSRF tokens per
   docs/agent-docs/PERPLEXITY_MCP_SETUP.md. gentleman-book MCP healthy.

### Licenses + openspec substrate (2026-07-05)
- little-coder: **Apache-2.0** (Itay Inbar 2026) — portable; ported snippets need NOTICES.md attribution.
- kame-api-engine: **MIT**. oss-harness set: 5×MIT + 1×Apache (per MANIFEST). free-llm-gateway: check on port.
- `openspec/` EXISTS at repo root (changes/, specs/, config.yaml) — per-wave changes go through /opsx:propose.

### ARBITER SYNTHESIS (condensed — the PRD skeleton; next session writes the full PRD from this)
**Target architecture = two-lane trust model, all mutation through the facts pipeline:**
- **Lane 1 (trusted architect):** Claude Code Pro + (optional, conditional) Claude Aggregator Node =
  New-API at :3000 scoped to relay accounts ONLY, consumed as a LiteLLM provider block
  (`api_base: http://localhost:3000/v1`); OUTSIDE trust chain; preconditions: ≥1 funded relay account
  (human gate) + modelFingerprint verifier live + no secrets through relays.
- **Lane 2 (untrusted builders):** LiteLLM gateway (ADR-0004; S0 smoke first) + provider-DIVERSITY
  rotation (OpenRouter multi-key ≠ more capacity — diversity across Groq/Gemini/Cerebras/Mistral/OR is
  the real multiplier) + OpenCode primary executor + A0+KAME (kept, narrowed) + **new abatement layer**.
- **Abatement layer (`src/ash-core/abatement/`) — the B2 greenfield, little-coder-derived (Apache-2.0):**
  (1) writeRefusal invariant (builder cannot clobber existing files; Edit-only w/ recovery guidance),
  (2) qualityMonitor (empty/hallucinated/looped detection), (3) outputParser (text tool-call extraction +
  JSON repair), (4) thinkingBudget cap, (5) checkpoint/rewind, (6) Agentless-style majority-vote in
  validateStage. **Baseline-poisoning semantics:** Context Baseline := {promoted facts + spec + pinned
  file SHAs} — only facts-verified material enters; detector trip (qualityMonitor OR facts-check fail on
  baseline member) ⇒ DESTRUCTION PROTOCOL: kill session, quarantine artifacts (never merge), restore from
  last verified checkpoint, write evidence bundle of the kill. Little-coder proves detect+rewind;
  CanonClaw's chain proves verify; destruction is the new composition.
- **Interop:** A2A server lane shaped after A0's FastA2A seam (agent-card + tasks; TS, protocol-port not
  code-port); outbound a2aAdapter behind executorPort; TUI/query = `opencode serve`/`--attach` (exists).
- **Fingerprinting:** probe library (LLMmap-style 8-32 prompts + latency/anomaly signals + logprob when
  exposed), embedded in normal traffic, results as evidence bundles; catches cost-cutters NOT determined
  adversaries (documented limit; TEE out of scope).
**Waves:** W0 openspec scaffold+facts staging → W1 S0 smoke + ratify executor/inference tags → W2
abatement module (red-first ports) → W3 claudeCodeAdapter + autonomous-loop MVP → W4 fingerprint verifier
→ W5 aggregator node (conditional, human-gated accounts) → W6 A2A lane + config consolidation.
**Rejected/kept verdicts:** unchanged from 2026-07-05 reconciliation (New-API-as-primary rejected;
CC Switch ops-only; All API Hub redundant to ai-hub-manager; Python client rejected; jsonl ledger rejected).

### GIT ANOMALY RESOLVED (2026-07-05, resume session)
The "WORK_STATUS.md didn't land in f10bcda" mystery (last session died mid-probe): repo tracked a stale
lowercase `work_status.md` (2026-05-16 Antonio-stack handoff, Windows-origin 777 perms) AND
`core.ignoreCase=true` was inherited from the NTFS-origin checkout. On ext4 both files coexisted; git
case-aliased the new ledger to the tracked stale file → invisible to status, silent no-op on add.
Classified DEFECT (config vs filesystem reality) and fixed at source: `core.ignoreCase=false` (local),
stale file archived via `git mv` → `docs/agent-docs/2026-05-16-antonio-stack-work-status.md`. Also a
Windows-parity landmine defused: NTFS cannot check out both case-variants of one name.

### INSIGHTS INTEGRATION (2026-07-05 report, 8 sessions analyzed)
Actionable items folded into this arc; full report `~/.claude/usage-data/report-2026-07-05-130055.html`:
1. **MCP/hook instability is the #1 friction** (whole sessions lost to reconnects; validation loops
   only partially achieved) → PRD non-functional requirement: tooling **preflight health-check** before
   validation-dependent work — converges with the existing "verification middleware / preflight fact"
   concept and W1 smoke. Perplexity tokenless death (alignment #5) is an instance.
2. **Missing-file dead-end searches** → standing rule: existence-probe (ls/glob) before any deep search;
   abstain-and-ask when absent. Applied this session (transcript/ledger probes before ingestion).
3. **Decisions surfaced mid-execution cause interrupts** → PRD must enumerate ALL operator gates and
   unwired dependencies UPFRONT in a dedicated section (build auth, funded relay account, GitHub App,
   Perplexity tokens, .env keys) rather than discovering them per-wave.
4. **External confirmation of the loop design:** report's "Test-Gated Autonomous Architecture Delivery"
   horizon (phase-gated, test-green-to-advance, one commit per phase) is precisely the W3
   autonomous-loop MVP consuming D1–D6 as reward signal — independent validation of the architecture.

### Cluster context snapshot (pre-recon, from today's session)
- Phase-7 D1–D6 DONE (commit 40395f2): V2 bundle hashes, sidecar, template allowlist, diff-guard, writers→sidecar.
- Only facts-ratified orchestration cluster: `kame-integration` (14 @implemented). `executor`/`inference`/`opencode` tags EMPTY.
- litellm installed (.venv/bin/litellm); no .env; stack/ compose (LiteLLM :4000 + ai-hub-manager :8081) committed+smoke-passed.
- 2026-07-05 reconciliation verdicts (New-API-as-PRIMARY rejected) — A2's aggregator-node framing is a NEW, narrower claim, not a re-litigation.

### EXTERNAL AUDIT INGESTION (2026-07-05 — signed: Claude Fable 5, session 82fe6869; basis: operator-supplied senior architecture audit, ingested as ratified corrections per bridge instruction)
Overall verdict: grounded architecture, NOT pattern mimicry — 74% of publicly-checkable claims verified, 89% of atoms first-principles sound, 30% repo-internal (excluded from scoring, not counted against).

| # | Sev | Finding | Disposition |
|---|---|---|---|
| C-01 | CRITICAL | A2A spec v0.2.4 referenced by PRD §2.3 is deprecated (live page: "refer to /latest") | W6 precondition: re-audit seam vs a2a-protocol.org/latest before `agent-card.test.ts`. Structural choice (agent-card at `/.well-known/agent.json` + tasks) confirmed sound. NOT a W0–W4 blocker |
| C-02 | HIGH | thinking-budget must do model-conditional param routing — strip `thinking` block for non-Anthropic models (uniform passthrough = silent HTTP 400s; Fable 5 rejects both `budget_tokens` and `thinking:{type:"disabled"}`) | W2 contract: `tests/ash/abatement/thinking-budget-routing.test.ts` — outgoing request to mocked non-Anthropic provider contains NO `thinking` field |
| C-03 | HIGH | majority-vote independence collapses silently if rate-limit fallback lands all 3 votes on one provider | runtime assertion: ≥2 of 3 votes from distinct provider endpoints, else escalate to human gate. Test travels with validateStage = W3 per wave table (audit said W2; validateStage is mechanism 6, outside W2's 1–5 scope — discrepancy surfaced, mechanism placement wins) |
| C-04 | MED | relay-class logprobs passthrough unverified | W4: startup capability probe (`logprobs:true` test request); absent → `WARN: logprob fingerprinting disabled` + probe-only mode |
| C-05 | MED | Apache-2.0 §4 NOTICE obligation | already a W2 precondition in PRD §3; re-confirmed non-optional |
| C-06 | LOW | OpenCode default port 4096; `opencode serve` unauthenticated without `OPENCODE_SERVER_PASSWORD` | EMPIRICAL RECON: no production port literal exists — `openCodeServerManager.ts` (named in opencodeClient.ts header comment) is NOT on disk yet; only the test mock uses :4096. Encoded: W1/W3 server manager passes `--port` explicitly; `.env.example` now carries `OPENCODE_SERVER_PASSWORD` + `LITELLM_KEY` |

**ADVERSARIAL FINDING — CONFIRMED (audit's highest-priority unverified item, now settled empirically):**
`.facts*` paths are NOT currently protected against Lane-2 executor writes. Evidence: `writeOpencodeConfig.ts:23-34` emits NO `permission` block (cfg = provider+model only) → OpenCode's own write tools mutate the project tree unconstrained; `protect-facts.sh` guards Claude-side tool calls only. The harness never applies diffs itself (`renderUnifiedDiff` is report-only — openCodeServerAdapter.ts:10-12; `session.diff` result goes into `ExecutorResult.diff` as a string, :122-127) — the real crossing is the executor's in-place tree mutation, NOT diff application. Downstream tamper-evidence that DOES exist: `.facts.evidence` V2 bundle hashes + merge-time diff-guard (D6) + sanctioned-script pipeline. Three-part fix encoded in W2 (staged fact `prd-w2-abatement-core`): (a) writeRefusal deny-list enumerates `.facts`, `.facts.staging`, `.facts.evidence`; (b) `writeServerConfig` gains a matching `permission` deny block (fix location: writeOpencodeConfig.ts:23); (c) checkpoint/rewind EXCLUDES `.facts*` from snapshot/restore (a rewind must never roll the ledger back — that is itself a tamper vector).

**Lane 2 → facts-gate crossing map (Decision-1 amendment):**
1. Executor in-place tree writes → TODAY UNMEDIATED at executor level (fix above, W2).
2. Diff reporting (`session.diff` → `renderUnifiedDiff`) → report-only, never applied by harness. No crossing.
3. `facts:promote` call-site (ADR-0008) → sanctioned scripts + protect-facts hook. Mediated.
4. CI ratification → D5 command-template allowlist + D6 merge-time diff-guard. Mediated.
5. Checkpoint/restore (W2/W4) → must exclude `.facts*` (fix above).

**DECISIONS EXECUTED (operator pre-ratification per session bridge):**
- **D1 two-lane trust model: AMEND-THEN-RATIFY ✅** — crossing map added to PRD §2; ratified with it.
- **D2 destruction protocol: RATIFY ✅** + anti-weaponization cap: max 3 automatic destructions/session, then human gate (attacker-triggerable kill switch must not become a weapon).
- **D3 G1 CLEARED for W0 ✅** (docs-only; facts staged under `prd-2026-07-05`). **W1: AMEND-THEN-RATIFY** — preconditions encoded (port-explicit, `OPENCODE_SERVER_PASSWORD` templated, C-02 contract placed). G2 status: keys file PRESENT (`/mnt/c/_DEVELOPMENT/.secret/accs_n_keys_AI.txt`, 3689B, probed 2026-07-05) but `.env` NOT wired — W1 build starts after wiring (`scripts/parse-keys.ts` + `bun run keys:check` are the sanctioned path; values never enter agent context).
- **D4 W5 aggregator: KEEP ✅** conditional on G3 + W4-live; relay capability assumptions recorded as class-level CRs (masking protocol respected — no vendor named).

**Open CRs for operator (unblock W4/W5):** CR-01/CR-06 logprobs + `stream:true` SSE passthrough Y/N · CR-04 rate limits per-key vs per-account/global · CR-05 TLS terminates locally (cleartext only on the localhost:3000 leg)? — CR-02/CR-03 are resolved BY DESIGN (greenfield: no prior thinking-routing or diversity assertion existed; both now specified as W2/W3 contracts).
