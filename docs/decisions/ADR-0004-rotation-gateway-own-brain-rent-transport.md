# ADR-0004 — Rotation gateway: own the brain, rent the transport

- **Status:** Accepted
- **Date:** 2026-06-27
- **Deciders:** Justin Poli + Claude Opus 4.8
- **Evidence:** `docs/canonclaw-direction/2026-06-27-IDEA-B-VALIDATION-LEDGER.md` (atoms A1–A4,B1–B8,C,D,E),
  `…-CLEANROOM-EXTRACTION.md` (free-llm-gateway + KAME pseudocode, §7 combined architecture), `…-IDEA-B-VALIDATION-PLAN.md`.
  Method: 3 primary-source code passes (LiteLLM v1.89.2 `.venv`, KAME `kame_engine.py`, free-llm-gateway repo) +
  forum/market perplexity + gentleman-book (Hexagonal / AI-Orchestration-Patterns) + ~50 sequential-thinking steps.

## Context
CanonClaw needs a bespoke API-key rotation gateway across 25+ free providers (the SP2 "Inference Gateway").
Two working prior arts exist on this machine: **free-llm-gateway** (Python, vibe-coded, ~80% of the desired
feature set: 24+ providers, rotation, rate-tracking, SSE, analytics, dashboard) and **KAME** (the Agent Zero
rotation plugin that inspired the project). The repo already ships TS/Bun primitives for the hard parts:
`inference/inferencePort.ts`, `quotaTracker.ts`, `vault/zeroizable-string.ts`, `audit/merkle-chain.ts`,
`freeOnlyGuard.ts`. Research settled the open questions: language → **TS/Bun** (existing substrate); the
front-proxy seam works **both** by renting LiteLLM (it natively accepts a per-request `api_key` and a per-entry
`cooldown_time` — the prior "class-specific cooldown gap" was REFUTED) **or** by owning transport. The genuine
differentiators (the moat) are things **neither** prior art has: server-side key custody + zeroization,
tamper-evident audit, the Agentic Fact Sheet, agent-can't-override governance, an agent-orchestratable control
plane. The hardest *recurring* cost is maintaining 24+ provider adapters (auth quirks, endpoint drift,
tool-call formats, streaming) — exactly what free-llm-gateway had to hand-build and what LiteLLM already solves.

## Decision
Build the gateway as **"own the brain, rent the transport, grow incrementally"** (refined Idea-B / REC-1):
1. **DOMAIN + APPLICATION are ours, TS/Bun, stack-pure:** the rotation brain (KAME-derived RPM-aware key
   carousel + a single `classifyError` 7-class state machine, 5xx-status-wins), key custody (`vault`/
   `ZeroizingString`, JIT-decrypt, never in agent context), tamper-evident audit (`MerkleChain`), the Fact Sheet,
   and governance/policy. *"LLMs are external infrastructure; the domain stays pure; never let the model make
   architecture decisions"* (gentleman-book, AI-Orchestration-Patterns).
2. **INFRASTRUCTURE transport is RENTED from LiteLLM behind a swappable `InferencePort` adapter.** LiteLLM
   absorbs the 24+ provider normalization / tool-translation / streaming maintenance tax. Python is contained to
   a **transport service boundary** (not codebase polyglot).
3. **Reversible by design:** because transport sits behind the port, a later swap to own Bun-native adapters
   (for the hot path or specific providers) touches only the infrastructure layer, never the domain
   (the MySQL→PostgreSQL analogy). The one genuinely-uncertain sub-decision (own transport eventually?) is
   therefore **deferred to a measure-first checkpoint**, not pre-committed.
4. **Clean-room, never fork:** port free-llm-gateway's good algorithms into TS **incrementally** (strangler-style
   behind the port). Do **not** fork its Python — its security defects (raw keys resident in RAM, unlocked global
   state, mutable SQLite audit, tumbling-window TOCTOU, tripled error classification) are disqualifying.
5. **Build in 7 fact-gated increments** S0→S6 (see `…-ROTATION-GATEWAY-INCREMENTAL-PLAN.md`); critical path
   S0(transport baseline) → S1(rotation MVP) → S5(the moat: control-plane + custody/audit + categorical-superiority
   E2E). Each increment is TDD red-first with a testable DONE-WHEN; security claims become `.facts` E2E entries.
6. **YAGNI-defer** (explicit non-goals for now): OAuth provider flows, benchmarks, combos-as-product, sticky
   sessions (until multi-turn proves need), cost-savings reporting, and the full 18-tab dashboard.

## Consequences
- **Positive:** captures stack-purity + the full pillar-moat **without** paying to rebuild 24 transport adapters
  (rented away, reversibly); fastest safe path for a solo dev; reuses the existing TS substrate; the security-
  critical layer (custody/audit/governance) is owned and testable; the transport bet is reversible behind a port.
- **Negative / accepted:** a Python LiteLLM process runs alongside the TS gateway (a service dependency, not in-
  repo polyglot) — accepted because it is contained and reversible; one extra localhost hop (measured negligible
  for single-user local-first, A4).
- **Rejected alternatives:** (a) **Fork free-llm-gateway wholesale** — inherits its security defects + off-stack
  Python; (b) **Sculpt LiteLLM** (Python `CustomRoutingStrategy`) — demoted: LiteLLM is rentable transport, not
  the differentiator; (c) **Own all transport from day one** — the 24-adapter maintenance tax is the dominant
  solo-dev cost and is exactly what LiteLLM removes; kept as a reversible later option behind the port.
- **Out of scope here:** actually writing the gateway code. Executing S0+ is the first production code of this arc
  and requires Justin's explicit authorization (the arc has been research/docs-only); never pushed without
  per-action approval (`[[ash_push_policy]]`).

## Amendments

### 2026-06-27 — Phase-5 audit-council refinements (decision HELD, sharpened)
A 4-frame adversarial perplexity council (NIH/just-use-LiteLLM · Python-sidecar hidden costs · extra-hop maintenance ·
scholar/prior-art) stress-tested this ADR. **Verdict: HOLD** — no frame reversed the decision; the strongest
anti-thesis (own-transport-in-TS for a lean solo machine) is already absorbed by the reversible-port + measure-first
design, and the strongest pro-thesis (the custody+audit+governance combination is an unfilled gap) was independently
confirmed at scholar level. Three refinements + two new measure-first checkpoints:

- **R1 (justification reframe).** Justify "own the brain" primarily on the **MOAT** (server-side key custody,
  tamper-evident audit, fact-sheet, agent-can't-override governance — which LiteLLM/Portkey/Bifrost/Cloudflare/
  Vercel/OpenRouter all lack) **and on free-tier specificity** (daily-vs-minute classification, misleading-retry-hint
  parsing, Groq compound delays, free-only enforcement that LiteLLM's coarse `allowed_fails_policy` buckets crudely)
  — **NOT** on generic rotation superiority. LiteLLM's native rotation is largely sufficient for paid tiers; the
  custom brain must earn its place on the moat + free-tier edges, not on out-rotating LiteLLM.
- **R2 (S0 acceptance criteria sharpened).** The Python-sidecar costs are real (process supervision, startup
  ordering, port mgmt, cross-language debugging, double memory on 8GB, and **config-schema drift — already hit via
  `usage-based-routing-v2`→Redis**). S0 must therefore additionally: measure sidecar memory footprint on 8GB; define
  process supervision + startup ordering; and **pin the LiteLLM version**. If S0 shows the sidecar is too heavy/
  fragile, the reversible port → Bun-native transport.
- **R3 (alternatives explicitly rejected for THIS context).** OS-keychain / short-lived scoped tokens / env-isolation
  (the council's "simpler" credential options) do not apply here: free providers issue only static keys (no
  short-lived token flow), and a coding agent co-located on the same host with env access cannot be kept from keys by
  OS-keychain alone — a custody proxy is the fitting control. Build-vs-buy gateways (Portkey/Bifrost/Cloudflare/
  Vercel/OpenRouter) do not provide integrated custody+audit+governance for free-tier local-first sovereignty.
- **New measure-first checkpoint C-MF1 (at S1).** Empirically compare LiteLLM-native rotation vs the KAME key
  carousel on FREE providers; build the custom carousel only if it measurably beats native on free-tier edge cases —
  otherwise rent rotation too and concentrate effort on the moat. (Recorded in the incremental plan S1.)
- **New measure-first checkpoint C-MF2 (at S0).** R2's footprint/supervision/version-pin measurements are the S0
  gate inputs for the rent-vs-own-transport reversibility call.