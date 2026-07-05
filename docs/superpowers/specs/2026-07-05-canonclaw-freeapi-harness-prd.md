# CanonClaw Free-API Coding Harness — Whole-System PRD

- **Date:** 2026-07-05
- **Author:** Claude Fable 5 (planner/arbiter). All build waves gated on operator authorization.
- **Validation basis:** `WORK_STATUS.md` (tracked at commit 98bc845 — atoms A1–E1, cluster findings, alignment ledger, arbiter synthesis) + `docs/agent-docs/2026-07-05-ORCHESTRATION-STACK-RECONCILIATION.md` (component verdicts). Every design element below traces to a cited atom verdict; nothing is invented at write-time.
- **Method:** `grounded-architecture-validation` full loop (local recon → query shaping → external grounding → arbiter synthesis ×2), plus 2026-07-05 `/insights` usage-report integration (§6, §7).
- **ADR lineage:** Implements ADR-0004 (Accepted — own the brain, rent the transport) and consumes ADR-0008 (Accepted — evidence→.facts decoupled call-site, effectivity live). Rejects nothing previously ratified.

## Intent

Operator's mission sentence, verbatim:

> Free API rotating coding harness that reins in hallucination, leverages maximum quality inference, and integrates seamlessly with other agent tools.

Decomposed: (1) hot-swappable rotating pool of free/low-cost API providers with intelligent selection; (2) cryptographically verifiable factsheet + hallucination-abatement layer so ≤32B models cannot poison context baselines — a spoiled baseline spoils the session and must be destroyed; (3) A2A/interop so smarter external agents can be leveraged; (4) extensible to other harnesses + standalone TUI queryability.

## Scope

**IN:** the seven waves of §5 — LiteLLM S0 boot, abatement module (`src/ash-core/abatement/`), `claudeCodeAdapter` + autonomous-loop MVP, fingerprint verifier + destruction protocol, conditional aggregator node, A2A lane, config consolidation. Docs and staged facts now; code only per-wave on G1.

**OUT:** TEE attestation (documented limit, not a gap to close); any edit to KAME / `*.py` / `api_rotation_by_kame/**` (reference-only per the Law); relay account procurement (G3, human); GitHub App provisioning (G4, human); retro-rehashing v1 evidence entries; paid model ids in free pools; any change to TDD Guard.

---

## §0 — Operator Gates & Unwired Dependencies (resolve upfront, per /insights)

Everything below is a decision or credential ONLY the operator can supply. Nothing in W1–W6 starts without its row cleared.

| # | Gate | Blocks | Status |
|---|------|--------|--------|
| G1 | Per-wave build authorization ("build W_n") | every wave | ⏳ W1 is first candidate |
| G2 | `.env` with provider keys for LiteLLM (Groq/Gemini/Cerebras/Mistral/OpenRouter) | W1 smoke | ⏳ keys exist in `C:\_DEVELOPMENT\.secret\accs_n_keys_AI.txt`; never inline |
| G3 | Funded relay account (≥1) | W5 aggregator node | ⏳ human procurement decision |
| G4 | GitHub App provisioning (`facts-bot[bot]`) | CI ratification of new facts | ⏳ human, `docs/specs/PROVISIONING.md` |
| G5 | Perplexity session+CSRF tokens (else WebSearch fallback stands) | research tooling QoL | ⏳ optional |
| G6 | Windows parity port of hook fixes | cross-env sessions | ⏳ carried |
| G7 | `git push` | never implied; fresh authorization per instance | standing |

**Open clarification requests (relay class — masked per standing protocol; answers unblock W4/W5):** CR-01/CR-06 `logprobs` + `stream:true` SSE passthrough Y/N · CR-04 rate limits per-key vs per-account/global · CR-05 does TLS terminate locally (cleartext only on the `localhost:3000` leg)? CR-02/CR-03 resolved by design — greenfield contracts (thinking-budget routing W2, vote-diversity W3).

## §1 — Current-State Audit (facts-tag-verified; condensed from ledger)

**Implemented + ratified:**
- Facts trust chain **Phase-7 D1–D6 COMPLETE** (40395f2): V2 bundle hashes, `.facts.evidence` sidecar, command-template allowlist (zero shelled strings), merge-time diff-guard, writers→sidecar. This is the cryptographic factsheet anchor — **atom B3 ✅**; nothing parallel is needed.
- A0+KAME dispatch: only facts-ratified orchestration cluster (14 `@implemented` under `--tags kame-integration`).
- OpenCode primary executor behind `executorPort` (e2e-proven 2026-06-21).
- `stack/` hub: LiteLLM :4000 + ai-hub-manager :8081 + open-webui (54 backend tests PASS).

**Partial:** rotation-gateway transport — `infra/litellm/litellm-config.yaml` fully written, litellm installed in `.venv`, **no `.env` → never booted**. `src/ash-core/inference/*` exists with zero facts tags (unratified scaffolding).

**Intent only:** S0–S6 gateway build (ADR-0004, operator-gated); headless Claude adapter; abatement layer; A2A lane; fingerprint verifier. New-API / CC Switch / All API Hub appear nowhere on disk outside research docs.

## §2 — Target Architecture: Two-Lane Trust Model

All mutation flows through the facts pipeline; both lanes terminate at the same evidence chain.

### Lane 1 — Trusted architect (quality ceiling)
Claude Code Pro (current), plus **conditional** Claude Aggregator Node (atom A2 🔧): New-API at :3000 scoped to relay accounts ONLY, consumed as a LiteLLM provider block (`api_base: http://localhost:3000/v1`). Preconditions (all three, hard): (1) relay lane only — free pools NEVER route through it (no triple rotation); (2) stays OUTSIDE the harness trust chain; (3) fingerprint verifier live before first use. Gated on G3.

### Lane 2 — Untrusted builders (cost floor)
- **Gateway:** LiteLLM per ADR-0004 (atom A1 ✅ — native multi-key rotation). S0 smoke is the first build step.
- **Rotation truth (atom D2 ❌→🔧):** OpenRouter multi-key does NOT multiply free capacity (officially global-governed). The real multiplier is **provider DIVERSITY** — Groq/Gemini/Cerebras/Mistral/OpenRouter each carry independent quotas. KAME-style rotation is correct at the provider-diversity level; A0+KAME kept, narrowed to the builder lane (atom A4).
- **Executor:** OpenCode behind `executorPort` (unchanged, disk-proven).
- **Abatement layer (§2.1)** wraps every builder-lane mutation.

**Lane 2 → facts-gate crossing map (audit amendment 2026-07-05; every crossing names its mediating control):** (1) executor in-place tree writes — today UNMEDIATED at executor level (`writeOpencodeConfig.ts` emits no `permission` block); W2 fix: writeRefusal deny-list + `permission` deny block + checkpoint exclusion, all covering `.facts`/`.facts.staging`/`.facts.evidence`; (2) diff reporting — report-only (`renderUnifiedDiff`), never applied by the harness, no crossing; (3) `facts:promote` call-site — sanctioned scripts + protect-facts hook; (4) CI ratification — D5 template allowlist + D6 merge-time diff-guard; (5) checkpoint/restore — excludes `.facts*` by contract.

### §2.1 — Abatement layer `src/ash-core/abatement/` (atom B2 greenfield + B1 ✅)
Little-coder-derived (Apache-2.0), six mechanisms, each a red-first port:
1. **writeRefusal** — runtime invariant: builder physically cannot clobber existing files (Edit-only path + recovery guidance). Deny-list MUST enumerate `.facts`, `.facts.staging`, `.facts.evidence` (audit 2026-07-05: confirmed unmediated today); companion `permission` deny block lands in `writeServerConfig` (writeOpencodeConfig.ts:23).
2. **qualityMonitor** — in-loop detection of empty/hallucinated/looped responses.
3. **outputParser** — text-based tool-call extraction + JSON repair for small models.
4. **thinkingBudget** — cap with partial-thinking reuse; model-conditional parameter routing — strip the `thinking` block entirely for non-Anthropic providers (uniform passthrough silently 400s; C-02).
5. **checkpoint/rewind** — file snapshots before mutation; `.facts*` excluded from snapshot AND restore (the ledger moves only through the sanctioned pipeline — a rewind must never roll it back).
6. **majority-vote validateStage** — Agentless-style (atom B4 🔧).

**Baseline-poisoning semantics (the novel composition):**
`Context Baseline := {promoted facts + spec + pinned file SHAs}` — only facts-verified material admits.
Detector trip (qualityMonitor OR facts-check failure on a baseline member) ⇒ **DESTRUCTION PROTOCOL**: kill session · quarantine artifacts (never merge) · restore last verified checkpoint · write an evidence bundle of the kill. Automatic destructions capped at 3/session; past the cap, escalate to the human gate (an attacker-triggerable kill switch must not become a weapon — audit D2 amendment). Little-coder proves detect+rewind; the D1–D6 chain proves verify; destruction is what CanonClaw adds.

### §2.2 — Fingerprint verifier (atom A3 🔧, limits documented)
Probe library (LLMmap-style 8–32 prompts + latency/anomaly signals + logprob where exposed), embedded in normal traffic, results emitted as evidence bundles. **Documented limit:** catches cost-cutting resellers (the common case), NOT determined adversaries (parallel-serve side-channel defeats probe-after schemes; TEE out of scope). Relays are treated as untrusted regardless. Precondition for Lane-1 aggregator use. W4 adds a startup relay capability probe: one `logprobs: true` test request; if the field is absent, log `WARN: logprob fingerprinting disabled` and run probe-only mode (C-04).

### §2.3 — Interop & query surfaces
- **A2A (atom C1 ✅):** protocol-port (not code-port) of Agent_Zero's FastA2A seam — TS agent-card + tasks endpoints server-side; outbound `a2aAdapter` behind `executorPort`. **W6 precondition (C-01):** the referenced v0.2.4 spec is deprecated upstream — re-audit card/endpoint shapes against `a2a-protocol.org/latest` before writing `agent-card.test.ts`.
- **Headless architect:** `claudeCodeAdapter.ts` behind `executorPort` (`claude -p --output-format json`; `stop_reason:"refusal"` as distinct non-ok). Python client rejected.
- **TUI/query lane (atom C2 ✅):** already exists, zero build — `opencode serve` (:4096 headless HTTP) + `opencode run --attach`; crush/plandex are TUI-polish pattern libraries only.

## §3 — Reuse Map (licenses verified in ledger)

| Source | License | What ports | Discipline |
|---|---|---|---|
| little-coder | Apache-2.0 | abatement mechanisms 1–5 (§2.1) | clean-room per-mechanism; **NOTICES.md attribution is a W2 precondition** |
| kame-api-engine | MIT | provider-diversity rotation patterns | already ratified cluster; narrow, don't expand |
| oss-harness set | 5×MIT + 1×Apache | Agentless majority-vote (HARDEN class); mini-swe-agent loop TEMPLATE | per ADOPTION-LEDGER classes |
| free-llm-gateway | check at port time | penalty-decay, 7-gate, sticky SHA-256 | extraction ALREADY DONE (2026-06-27 §3/§7) — cite, don't redo |
| Agent_Zero FastA2A | (protocol shape only) | agent-card + tasks endpoint shapes | no code crosses; *.py reference-only per the Law |

## §4 — Redundancy & Replacement Verdicts (from 2026-07-05 reconciliation, unchanged)

| Component | Verdict |
|---|---|
| New-API as primary gateway | **Rejected** (duplicates LiteLLM+KAME rotation; AGPLv3+PG+Redis contradict repo stage). Narrow A2 aggregator-node role only, conditional (§2, G3) |
| CC Switch | Ops appendix — `cgc`/auto-retry owns launch |
| All API Hub | Redundant — `stack/ai-hub-manager` occupies the role, self-hosted + tested |
| Python headless client | Rejected — TS adapter behind existing `executorPort` seam |
| `fact_ledger.jsonl` | Rejected — ledger writes only through the sanctioned hook-protected pipeline |

## §5 — Implementation Waves (each gated on G1; one wave = one openspec change)

Per-wave contract: `/opsx:propose` → `facts:stage` acceptance atoms → red test (watched fail) → port/implement → green → `facts:promote` → scoped gates (`bun test tests/scripts/ tests/tier5/hooks/` + `bun test tests/ash tests/ui`) → commit.

| Wave | Scope | Facts tags | Red-first tests (representative) |
|---|---|---|---|
| W0 | openspec scaffold + stage this PRD's acceptance atoms | `prd-2026-07-05` | n/a (docs) — contextlint gate |
| W1 | S0 smoke: `.env` (G2) + simple-shuffle + boot `.venv/bin/litellm` + one free-coder call; **preflight health-check script** (§6.1); server manager passes `--port` explicitly (default 4096) + `OPENCODE_SERVER_PASSWORD` set (C-06); ratify `inference` tags | `inference` | `tests/ash/inference/litellm-smoke.test.ts` |
| W2 | abatement module ports (§2.1 mechanisms 1–5) + NOTICES.md | `abatement` | `tests/ash/abatement/write-refusal.test.ts`, `quality-monitor.test.ts`, `checkpoint-rewind.test.ts`, `thinking-budget-routing.test.ts` (C-02) |
| W3 | `claudeCodeAdapter.ts` + autonomous-loop MVP (`scripts/autonomous-loop.ts`): @spec fact → executorPort dispatch → scoped gates → facts:promote. D1–D6 is the reward signal this consumes. validateStage majority vote asserts ≥2/3 votes from distinct provider endpoints, else human gate (C-03) | `executor` | `tests/ash/executor/claude-code-adapter.test.ts`, `tests/scripts/autonomous-loop.test.ts`, `tests/ash/abatement/vote-diversity.test.ts` |
| W4 | fingerprint verifier (§2.2) + destruction protocol wiring (§2.1) | `fingerprint`, `abatement` | `tests/ash/abatement/destruction-protocol.test.ts`, `tests/ash/fingerprint/probe-library.test.ts` |
| W5 | aggregator node (conditional: G3 + W4 live) | `gateway-node` | `tests/ash/inference/aggregator-lane-scope.test.ts` (asserts free pools cannot route through it) |
| W6 | A2A lane (server + `a2aAdapter`) + LiteLLM config consolidation (infra/ canonical vs stack/) | `a2a`, `inference` | `tests/ash/a2a/agent-card.test.ts` |

### Facts to Stage (W0 staging list, tag `prd-2026-07-05`)

One acceptance atom per wave, staged via `bun run facts:stage` (never hand-edited):
- `prd-w1-inference-smoke` — LiteLLM boots from `.venv` with `.env`, one `free-coder` group call returns 200 through simple-shuffle.
- `prd-w2-abatement-core` — writeRefusal, qualityMonitor, outputParser, thinkingBudget, checkpoint/rewind exist behind `src/ash-core/abatement/` with green red-first tests; writeRefusal deny-list covers `.facts`/`.facts.staging`/`.facts.evidence` and `writeServerConfig` emits a matching permission-deny block; thinkingBudget strips `thinking` for non-Anthropic providers; checkpoint excludes `.facts*`; NOTICES.md carries Apache-2.0 attribution.
- `prd-w3-executor-loop` — `claudeCodeAdapter` implements `executorPort`; `scripts/autonomous-loop.ts` completes one @spec→dispatch→gate→promote cycle; validateStage asserts ≥2/3 vote-provider diversity.
- `prd-w4-destruction-protocol` — a poisoned-baseline fixture triggers kill+quarantine+restore+evidence-bundle; fingerprint probe library emits evidence bundles.
- `prd-w5-aggregator-scope` — (conditional) free pools provably cannot route through the aggregator node.
- `prd-w6-a2a-card` — agent-card + tasks endpoints respond per current A2A protocol shape (validated against a2a-protocol.org/latest; v0.2.4 deprecated — C-01).

### Tests to Write (TDD Contract)

Red-first, watched-fail, one behavior per test; guard state refreshed via scoped `bun run tdd-guard:report <path>` at every red/green transition:
- `tests/ash/inference/litellm-smoke.test.ts` (W1)
- `tests/ash/abatement/write-refusal.test.ts`, `quality-monitor.test.ts`, `output-parser.test.ts`, `checkpoint-rewind.test.ts`, `thinking-budget-routing.test.ts` (W2)
- `tests/ash/executor/claude-code-adapter.test.ts`, `tests/scripts/autonomous-loop.test.ts`, `tests/ash/abatement/vote-diversity.test.ts` (W3)
- `tests/ash/abatement/destruction-protocol.test.ts`, `tests/ash/fingerprint/probe-library.test.ts` (W4)
- `tests/ash/inference/aggregator-lane-scope.test.ts` (W5)
- `tests/ash/a2a/agent-card.test.ts` (W6)

Scoped gates per wave: `bun test tests/scripts/ tests/tier5/hooks/` AND `bun test tests/ash tests/ui`. Never bare `bun test` from root.

## Risks

| Risk | Mitigation |
|---|---|
| Fingerprint verifier gives false confidence vs determined adversaries | limit documented in-spec (§2.2); relays treated as untrusted regardless; probes embedded in normal traffic |
| Destruction protocol false-positive kills a healthy session | quarantine (never delete) + evidence bundle of every kill → auditable, reversible by operator |
| License contamination from ports | per-mechanism clean-room; NOTICES.md gate in W2; free-llm-gateway license check at port time |
| Free-tier quota volatility (limits changed once already) | provider-diversity rotation absorbs single-provider changes; ledger records limits with dates |
| Aggregator node leaks secrets through relays | precondition 3 in §2 Lane 1: no secrets through relays; node outside trust chain |
| Session limits killing long arcs | §6.5 durable ledgers + primers (proven twice this arc) |

## Review Checklist

- [x] Operator: ratify or amend the two-lane trust model (§2) — RATIFIED 2026-07-05 with audit amendment (crossing map added; per session-bridge pre-ratification).
- [x] Operator: clear G1 for W0+W1 — W0 CLEARED 2026-07-05; W1 ratified with amendments (C-06 preconditions), build starts once `.env` is wired (G2 keys file confirmed present).
- [x] Operator: confirm destruction-protocol semantics (§2.1) — RATIFIED 2026-07-05 + automatic-kill cap 3/session amendment.
- [x] Operator: confirm W5 stays conditional on G3 + fingerprint-live — KEPT 2026-07-05; relay capability assumptions recorded as CR-01/04/05/06 (§0), class-level only.
- [ ] Reviewer: every §8 atom traces to a ledger citation (spot-check ≥3).
- [ ] Reviewer: §5 tests are one-behavior-per-test and red-first compatible with TDD Guard.

## §6 — Non-Functional Requirements (insights-derived + standing doctrine)

1. **Tooling preflight (§6.1):** before any validation-dependent arc, a health-check probes each MCP/tool dependency once; dead tools surfaced and routed around BEFORE the loop starts. Lands as a W1 script + skill guard (already codified in `grounded-architecture-validation` §Failure-Handling Guards). Evidence: whole sessions lost to MCP reconnect loops.
2. **Fail-closed everywhere:** tool crash/unparseable output ⇒ abstain + human review; never upgrade uncertainty to a pass (Phase-7 D5 precedent: non-matching command stays staged, flagged needs-human-review).
3. **Environment parity:** dual NTFS/ext4 checkouts ⇒ case-collision discipline (no tracked names differing only in case), config parity (`core.ignoreCase` per-filesystem truth — 2026-07-05 defect resolved at 98bc845), CRLF discipline, hook path-normalization.
4. **Secrets:** never inline in tracked files; presence-check `.env`/key files before dependent steps (CLAUDE.md §8).
5. **Session-limit resilience:** durable ledgers updated per cluster; resume primers written before limits hit (this arc survived two session deaths losslessly by following this).

## §7 — Deferred / Horizon (from /insights; each with its unblock condition)

| Item | Why deferred | Unblocks when |
|---|---|---|
| Self-healing tooling auto-remediation (detect→diagnose→fix→retry loop) | repair automation before destruction/rewind semantics exist is inversion; manual preflight (§6.1) covers the gap | W2 checkpoint/rewind shipped |
| Parallel adversarial audit agents (secrets/bypass/injection swarm) | single-agent adversarial-audit mode codified in the skill covers current need; parallelization is optimization | operator asks, or audit backlog >1 target |
| markdownlint PostToolUse hook | not verified installed; PostToolUse stack already dense (facts-check + test-quality); hookify is the sanctioned path | operator opts in |
| Test-gated autonomous delivery | **NOT deferred — this IS W3.** The insights report independently converged on exactly this loop; cited as external confirmation | — |

## §8 — Verification Appendix (atom → verdict → source trace)

| Atom | Verdict | Where it landed in this PRD | Source |
|---|---|---|---|
| A1 LiteLLM native rotation | ✅ | §2 Lane 2 gateway | litellm-config.yaml; 6-27 ledger |
| A2 New-API aggregator node | 🔧 conditional | §2 Lane 1 + §4 + G3 | ledger Cluster A2; checkout verified |
| A3 fingerprinting buildable | 🔧 w/ limits | §2.2 | arXiv 2504.04715, 2604.21083, 2604.18179, 2606.16100; llm-verify |
| A4 KAME successor path | ✅ narrowed | §2 Lane 2 | ADR-0004; reconciliation |
| B1 little-coder ≤32B tactics | ✅ | §2.1, §3 | docs/claw-research/little-coder architecture.md |
| B2 poisoning-destruction spec | 🔧 greenfield | §2.1 destruction protocol, W4 | ledger B2 anchor (composition claim) |
| B3 facts chain = crypto anchor | ✅ | §1, §5 contract | Phase-7 D1–D6; ADR-0008 |
| B4 evaluator/reward patterns | 🔧 | §2.1(6), W3 reward signal | oss-harness MANIFEST |
| C1 A0 A2A real | ✅ | §2.3 | fasta2a_server/client.py |
| C2 TUI lane exists | ✅ | §2.3 | opencode serve/attach |
| C3 executorPort covers consumers | ✅ (by design) | §2.3 adapters | src/ash-core/executor/* |
| D1 CanonClaw as MCP/A2A service | 🔧 | §2.3 server lane, W6 | opencode.jsonc seam |
| D2 OpenRouter hosted agents | ❌→🔧 reframed | §2 Lane 2 rotation truth | official OR docs (alignment #1, #2) |
| E1 openspec fits | ✅ | §5 per-wave contract | AGENTIC-CONTRACT §OpenSpec↔.facts |

**Acceptance bar for this PRD itself:** W0 stages one acceptance fact per wave (tag `prd-2026-07-05`); the PRD is "accomplished" only when every wave's facts are `@implemented` — no fact removed, per the standing contract. Final mandate unchanged: the `## ash categorical superiority — e2e` section of `.facts` must be fully green before any "best architecture" claim.

## §9 — Corrections Log (alignment ledger, so drift is auditable)

1. OpenRouter "agents with abatement baked in" — refuted as stated; reframed to free tool-calling models via our rotation lane, abatement stays local.
2. Multi-account OpenRouter capacity — refuted by official docs; provider-diversity is the true multiplier.
3. "Port all HD code now" — sequenced into spec-gated waves (bulk import would break red-first + facts contract).
4. "/insights doesn't exist" (prior session) — corrected: it ran 2026-07-05; findings integrated in §0, §6, §7.
5. Perplexity tokenless dead — abstention recorded; WebSearch substituted; durable fix optional (G5).
6. External audit ingested 2026-07-05 (signed block in WORK_STATUS.md): C-01 A2A v0.2.4 deprecated → W6 re-audit vs `/latest`; C-02 thinking-budget model-conditional routing (W2 test); C-03 vote-diversity ≥2/3 distinct providers (W3 — audit said W2, but validateStage is mechanism 6 outside W2's 1–5 scope; mechanism placement wins, discrepancy surfaced); C-04 relay logprob capability probe (W4); C-05 NOTICES re-confirmed; C-06 no port literal on disk (server manager not yet built) — port-explicit + `OPENCODE_SERVER_PASSWORD` encoded in `.env.example`.
7. Adversarial finding CONFIRMED empirically: `.facts*` unmediated at executor level (`writeOpencodeConfig.ts` emits no `permission` block; harness applies no diffs — the executor's in-place writes are the crossing). Crossing map added to §2; three-part fix encoded in W2 staged fact.
8. Decisions D1–D4 executed 2026-07-05 per operator pre-ratification (session bridge): D1 amend-then-ratify, D2 ratify + kill-cap 3/session, D3 W0 cleared / W1 amended, D4 W5 kept conditional with CRs.
