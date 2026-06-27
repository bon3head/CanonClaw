# Idea-B Validation — Hyper-Granular Agentic Research Plan

**Date:** 2026-06-27 · **Owner:** Opus 4.8 (autonomous, loop-driven) · **Mode:** research/docs ONLY (no
production code; data-gather/organize scripts permitted, minimized) · **Status:** Phase 0 (this doc) →
Phase 1 gate pending.

> **One-sentence purpose.** Convert *"Idea B is the strategic pick"* into *"every atomic build-element of
> Idea B is independently VERIFIED / REFUTED / REFINED against primary sources, real DX-pain points, and
> local clean-room feasibility,"* and emit **two rigorously-grounded final recommendations**.

Companions (prior session, do not re-derive): `2026-06-26-PAINPOINTS-AND-DIFFERENTIATION.md`,
`2026-06-26-LITELLM-SOURCE-MAP.md`, `2026-06-26-KAME-PORT-ARCHITECTURE-OPTIONS.md`,
`2026-06-26-KAME-ROTATION-EXTRACTION.md`, `2026-06-26-INFERENCE-RUNTIME-DECISION.md`,
`2026-06-26-ROTATION-GATEWAY-USER-INTENT.md`, and root `RESUME-2026-06-26-LITELLM-ROTATION-RESEARCH.md`.
Live progress + verdicts: `2026-06-27-IDEA-B-VALIDATION-LEDGER.md`. Tool-flow dogfood:
`2026-06-27-MCP-RESEARCH-FLOW-DOGFOOD.md`.

---

## 0. What "Idea B" is (the thing under test)

> **"Own the brain, rent the transport."** A thin **TS/Bun** OpenAI-compatible gateway that *owns*
> (1) server-side key custody (masked, never in agent context), (2) the KAME 7-class failure state
> machine, (3) an agent-first composable config as a first-class CanonClaw port (hexagonal: rotation =
> infra adapter behind the inference port), (4) an immutable rotation-audit log + a control API the
> Claude orchestrator OR a standalone caller can read — and *delegates* the provider call to LiteLLM
> (transport / normalization / streaming). Renting the commodity, not rebuilding it.

This plan does **not** assume Idea B wins. "TS/Bun", "in front of LiteLLM", "hexagonal", "buffered
streaming" are **atoms to be tested**, not axioms.

---

## 1. Scope / Non-goals / Drift guards

**In scope:** validate atoms A1–D3 (§3); produce two final recommendations (§5); dogfood the tool-flow.
**Non-goals:** writing the gateway; re-litigating that the Fact Sheet is the IP / LiteLLM is commodity
(locked, CLAUDE.md §0); running Stage-0 (booting LiteLLM) — that is a *build* action, out of scope here.

**Drift guards (hard rules for every run, incl. loop wakeups):**
- **DG-1 No boil-the-ocean.** Atom-driven, just-in-time reads. Only open the file/section an atom needs.
  Use Explore/general-purpose subagents for fan-out so *excerpts*, not whole trees, hit main context.
- **DG-2 No confirmation bias.** Every atom gets an adversarial framing ("what would falsify this?").
  REFUTED/REFINED verdicts are first-class and must flow into REC-2. The Phase-5 audit-council exists to
  catch pro-B bias.
- **DG-3 No re-litigating settled strategy.** Scope = the gateway's build-atoms + market/feasibility only.
- **DG-4 No code creep.** Research + docs only. Scripts solely to gather/organize data; keep them trivial.
- **DG-5 No stale LiteLLM facts.** Reuse RESUME §D (21 source files @ commit `7acc0157`). Only fetch NEW
  LiteLLM facts a specific atom needs; honor "introspect LiteLLM docs directly" via live docs/source for
  *those* atoms.
- **DG-6 No token blowout.** Checkpoint the ledger after every atom cluster; heavy reads → subagents;
  Phase 5 strictly deferred. The plan is the durable artifact — the run is resumable at any atom.
- **DG-7 Think, never snap.** No split-second in-line decision. Every verdict is derived from a cited
  source or a subagent finding; sequentialthinking precedes every **heavy external tool call** (perplexity,
  gentleman-book queries, large subagent fan-outs, narsil index runs) and every cluster gate.
- **DG-8 Optimality over quirk.** Where evidence favors an option against an operator preference (esp. A2:
  if Go/Crush beats Bun/TS on velocity/DX), **REC-1 MUST reflect the finding** — Justin's Bun preference is
  a constraint to be *tested*, not an axiom. Go/Crush is a co-equal candidate, not a threat to disprove.

---

## 2. Tool-integration map ("the plan in the plan")

| Tool | Role | Used for atoms |
|---|---|---|
| `sequentialthinking` | Spine. Before every **heavy external tool call** (perplexity, gentleman-book, large subagent fan-outs, narsil runs) — shape query vs full project state — + at every cluster gate. | all |
| `perplexity_ask/search` (web+social) | DX/agentic-coding pain points + moat/gap from YC/HN/Reddit/bleeding-edge forums. `scholar` source → arxiv/prior-art. | C2, C3, B3, D-market, council |
| `WebFetch` + `gh api` | LiteLLM **primary** docs (docs.litellm.ai Mintlify) + raw GitHub @ pinned commit + PyPI version reality. | B2, B4, D3 |
| `context7` | Live library docs: Bun HTTP/streaming, Hono/Elysia, OpenCode SDK, (Go net/http if A2 needs it). | A1, A3, A2 |
| `gentleman-book` (semantic, en) | AI-systems architecture theory: ports/adapters for AI, gateway patterns, agent orchestration. | B1, B5, C1 |
| `narsil` + Explore/general-purpose subagents | Ingest LOCAL DNA (`kame-api-engine`, `oss-harness/opencode`, `crush`, `openrouter-mcp`, `master_harness_dna`) — excerpts only. | D1, D2, B1, B4, A2 |
| `Read` | Specific local file an atom pins (e.g., `kame_engine.py` classify, opencode adapter, openrouter-mcp consensus). | D1, D2, B4 |
| `Bash`/`gh` | License checks (D1), structural scans, the trivial data-organize scripts. | D1 |
| `Agent` (subagent-driven-development) | **Phase-1 gate**: review THIS plan. | gate |
| `Agent` (general-purpose ×N) | **Phase-5 audit-council**: independent differently-framed perplexity passes → delta/merge. | council |

**Precision vs breadth rule:** WebFetch/gh/context7/Read = precision (one primary source per atom);
subagents = breadth (only conclusions return); perplexity = market; gentleman-book = architecture theory.
Never use a heavy tool where a cheap one suffices.

---

## 3. The atom table (spine of the research run)

Each atom → a ledger row with verdict ∈ {✅VALIDATED, ❌REFUTED, 🔧REFINED, 🔬OPEN-SPIKE}. **Success
criterion per atom (all three required):** (a) ≥1 primary-source citation; (b) the specific pain-point it
patches + a market citation; (c) the clean-room DNA source (`docs/claw-research/...:line`) it can be built
from, OR an explicit "greenfield — no local DNA" note.

### Cluster A — Runtime / language
- **A1** Sidecar should be **TS/Bun** for stack-purity with the OpenCode runtime. *(tool: context7 Bun/runtime + DNA opencode; falsifier: Bun HTTP/streaming proxy immature vs Node/Go.)*
- **A2** **OpenCode is the right host runtime** vs Crush/Go (ADR-0003 OPEN). *(tool: DNA `crush` vs `oss-harness/opencode` + perplexity; falsifier: Crush's Go provider layer + Justin's Go strength dominate.)*
- **A3** A Bun OpenAI-compatible HTTP gateway with **streaming passthrough** is feasible + performant. *(tool: context7 Bun/Hono/Elysia + WebFetch LiteLLM streaming; falsifier: no clean streaming-proxy story in Bun.)*
- **A4** **Front-proxy latency/hop overhead** is acceptable (≤ a small p99 ms add; no DX degradation at streaming speeds). *(tool: context7 Bun HTTP + prior-art proxy benchmarks (Mirrowel, berry-13) + gentleman-book; falsifier: material overhead at sub-100ms completion latency / Bun proxy not proven at this throughput.)*

### Cluster B — Architecture / seam
- **B1** **Hexagonal**: rotation = infra adapter behind an inference PORT, matching how our `src/ash-core/executor/` adapters + OpenCode are structured. *(tool: Read src + DNA opencode + gentleman-book.)*
- **B2** **The seam works**: a sidecar in *front* of LiteLLM can inject per-request key AND control class-specific cooldown without rebuilding the router. *(tool: WebFetch/gh LiteLLM `clientside_credential_handler`, `cooldown_cache`, `CustomRoutingStrategyBase`; this is the decision-gating spike. falsifier: front-proxy can't reach router cooldown state.)*
- **B3** **Key custody server-side, masked, never in agent context.** *(tool: perplexity key-leak pain (OpenClaw #8615) + DNA kame masking; falsifier: custody can't be enforced at the seam.)*
- **B4** **KAME 7-class state machine** still maps to 2026 provider error semantics (Retry-After, 429 daily-vs-per-minute, insufficient_quota, auth). *(tool: Read `kame_engine.py` classify + WebFetch provider error docs.)*
- **B5** **Immutable rotation-audit log + dual-mode control API** (Claude-orchestrated OR standalone) is coherent + has a clean home. *(tool: gentleman-book + DNA master_harness_dna audit/log patterns.)*
- **B6** **Sidecar security attack surface** (it holds 25+ keys) is hardenable without an HSM (admin-API auth, localhost-only bind, key-at-rest scoping). *(tool: perplexity gateway-hardening/secret-at-rest + PAINPOINTS §2 OpenCode-RCE precedent + gentleman-book; falsifier: no viable hardening pattern for a stateful local-first key-holding gateway.)* Feeds categorical-superiority.
- **B7** **State store for cooldown persistence under local-first**: file-based (atomic write) state is safe under single-agent concurrent access + survives restart, OR Redis is genuinely required (cost: Docker dep vs 8GB-VRAM/sovereign budget). *(tool: context7 Bun atomic file I/O + perplexity local-first state + cross-check RESUME §D `cooldown_cache`=DualCache in-mem+Redis; falsifier: file state races under concurrent tool calls.)*
- **B8** **Sidecar observability**: a Prometheus endpoint + structured per-decision rotation logs (which key, which class, health snapshot) are feasible in thin Bun/TS without a native Bun Prometheus client. *(tool: context7 npm prom-client/Bun HTTP + WebFetch LiteLLM `cooldown_callbacks` (already mapped, RESUME §D); falsifier: no usable Prometheus client path on Bun. NB: LiteLLM telemetry covers only LiteLLM's side, not the sidecar's brain.)*

### Cluster C — Pillars / market
- **C1** Rotation gateway **coexists cleanly** with factsheet/CI hallucination control (shared infra or orthogonal?). *(tool: gentleman-book + Read ARCHITECTURE.md.)*
- **C2** **Categorical-superiority mapping**: which OpenClaw failure classes the gateway specifically defeats (token forgery, egress exfil, secret leak). *(tool: perplexity + RESUME §security.)*
- **C3** **Composable agent-first config** beats the YAML-density pain — what concrete format/shape. *(tool: perplexity LiteLLM-config pain + DNA configs.)*

### Cluster D — Feasibility / clean-room
- **D1** KAME engine is **legally + technically portable** from `kame-api-engine/` (license check). *(tool: Bash license + Read plugin.yaml/LICENSE.)*
- **D2** `openrouter-mcp` **consensus/semantic-grouping** module is reusable for the Phase-5 audit-council pattern. *(tool: Read openrouter-mcp consensus tests/src.)*
- **D3** **Buffered streaming sidesteps** the mid-stream retry limit, consistent with LiteLLM streaming semantics. *(tool: WebFetch LiteLLM streaming + B2 finding.)*

**Decisive questions** (gate REC-1 vs REC-2): **Q1 seam** = B2/D3/B7 · **Q2 language** = A1/A2/A3/A4 ·
**Q3 moat** = C2/C3 + council. **Security of the sidecar itself** (B6) feeds the categorical-superiority verdict.

---

## 4. Phase gates (enforced by the Task list dependencies)

`Phase 0 (plan)` → `Phase 1 (subagent review GATE)` → `Phase 2 (atom research A→B→C→D)` →
`Phase 3 (synthesis → 2 recs)` → {`Phase 4 (dogfood)`} → `Phase 5 (DEFERRED: validation-before-completion
+ perplexity audit-council delta/merge)`. Research (Phase 2) MUST NOT begin until Phase 1 passes.
One phase = one commit (explicit file staging; Co-Authored-By Opus 4.8; no push without authorization).

**Phase 2 preamble (current-state refresh — satisfies "FULL project state OF ALL BRANCHES AND CODE"):**
before the first atom, run `git log --oneline --all | head -20` and `ls src/ infra/ docs/canonclaw-direction/`,
and fold the output into the opening sequentialthinking block. Companion docs are prior-session — this
catches branch divergence since 2026-06-26.

**Phase 4 dogfood content contract (min):** the dogfood MD must contain (a) per-cluster seqthinking
query-shaping transcript (what was known before the call + why that query), (b) 2–3 brainstorming-style
self-Q&A pairs per cluster, (c) a proto-skill outline (inputs → tool sequence → output shape) usable as an
agent-skill scaffold. Not a raw notes dump.

**Phase 5 completion guard:** the loop may `CronDelete`-with-no-successor ONLY when the ledger shows Phase 5
GREEN (council delta = 0 ungrounded claims + verification-before-completion passed). If Phases 2–4 finish
while Phase 5 is still DEFERRED, the loop MUST adapt to a Phase-5-focused successor — never self-terminate early.

---

## 5. Output contract — the two recommendations

Phase 3 emits, traceable to atom verdicts:
- **REC-1** (working hypothesis): refined Idea B — with the atom-driven refinements (streaming strategy;
  where cooldown-duration lives per the B2 spike; the A2 Bun-vs-Go verdict).
- **REC-2** (honest alternative — verdicts choose which): (a) "Sculpt LiteLLM" (Idea A, Python custom
  strategy), (b) "Go-native gateway (Crush lineage)", or (c) "Own transport too (no LiteLLM)".
- Each rec: **what / why / tradeoff / which-fits-user-context**, plus the answers to Q1–Q3.

---

## 6. Adaptive autonomous loop protocol (documented; lives in the cron store)

A **durable, self-replacing** `CronCreate` job drives Phases 1→5 across wakeups (token-frugal,
compaction-proof). **Invariant context block** (survives every replacement): identity; state pointers
(read in order: this PLAN → LEDGER → RESUME primer → CLAUDE.md §0/§8 → Task list); mandate (next unblocked
task; rich seqthinking before every perplexity; LiteLLM primary-source; gentleman-book for architecture;
DNA for clean-room); safety rails; done-when.

**Each fire:** (1) load state; (2) `CronList` and prune any duplicate/stale loop; (3) execute the next
unblocked atom-cluster/phase; (4) update LEDGER + Task list + commit; (5) **adapt**: `CronDelete` self +
`CronCreate` a successor whose "CURRENT FOCUS" line = next cluster and with a one-line "LAST RUN DID: …"
appended, invariant block verbatim; (6) **completion:** when all phases done → one final
verification fire → `CronDelete` with **no** successor. **Completion guard:** delete-with-no-successor is
valid ONLY when the ledger shows Phase 5 GREEN (§4). Rule: **every run either freshly adapts the
successor or deletes outright — never leave a stale loop.**

**Safety rails (autonomous + self-replicating ⇒ strict):** research/docs only, NO production code; obey
all CLAUDE.md §8 invariants (no push, no `git add -A`, no `--no-verify`, never touch `.facts`, no blanket
`facts check`, explicit file staging); respect phase gates (no Phase 2 before Phase 1 passes); if a gate
is ambiguous or a verdict uncertain → STOP, leave a ledger note, do not guess.

---

## 7. Done-when

All atoms A1–D3 carry cited verdicts in the LEDGER · two recommendations emitted + traceable · dogfood doc
written · `superpowers:verification-before-completion` passed · perplexity audit-council delta/merge shows
no ungrounded claim + alignment with arxiv/prior-art/clean-room feasibility · loop deleted.
