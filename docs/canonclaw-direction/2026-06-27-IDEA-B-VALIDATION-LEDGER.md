# Idea-B Validation — Live Ledger (atom verdicts + progress)

**Date opened:** 2026-06-27 · **Plan:** `2026-06-27-IDEA-B-VALIDATION-PLAN.md` · **Mode:** research/docs
only. Fill **additively** — each atom cluster checkpoints here before moving on (drift guard DG-6).

**Verdict legend:** ✅ VALIDATED · ❌ REFUTED · 🔧 REFINED · 🔬 OPEN-SPIKE · ⬜ not started.

---

## CROSS-ARC STATUS & OPEN ITEMS (2026-06-27) — read first

Three related research arcs now feed the **unified agent execution substrate** (Pillars 1–4). This block is the single
index of what is DONE vs OPEN across all three, so nothing is lost. Findings live in each arc's own ledger (pointers
below, not duplicated here). Canonical live-state mirror: [`docs/CONTEXT.md`](../CONTEXT.md).

| Arc | Ledger | State | Open items (marked) |
|---|---|---|---|
| **Idea-B / Rotation Gateway** (this doc) | this file + `ADR-0004…` + `…ROTATION-GATEWAY-INCREMENTAL-PLAN.md` | ✅ **RESEARCH COMPLETE** (Phases 0–5; Clusters A–E green; ADR-0004 HOLD) | 🔬 **S0+ build operator-gated** (not started — first code needs explicit go-ahead). 🔬 C-MF1 (S1: native-rotation vs KAME-carousel on free tiers), C-MF2 (S0: 8GB footprint/supervision/version-pin) = measure-first gates deferred to build. |
| **Code Provenance Audit** (laptop GoldenClaw-ASH + memory-stack) | `2026-06-27-CANONCLAW-CODE-PROVENANCE-BOM.md` (§8 status) + `RESUME-2026-06-27-CANONCLAW-PROVENANCE-AUDIT.md` | ⏳ **PAUSED mid-stream** (Phase 0 done: connect, git archaeology, staging, empirical baseline, BOM) | ⬜ Phase-3 pilot subagents (2) not dispatched · ⬜ METHOD + FINDINGS councils · ⬜ 3 diffs (laptop↔WSL, ported↔upstream, .facts↔.facts) · 🚨 **leaked PAT in laptop `.git/config` — operator must revoke/rotate** · ⬜ recover 6 dangling security commits · ⬜ verdict/extract/theatre lists (BOM §5–§7). |
| **little-coder Clean-Room Extraction** | `2026-06-27-LITTLE-CODER-EXTRACTION-LEDGER.md` (§12 status) | ⏳ **IN PROGRESS** (structure mapped; Q1–Q4 grounded+cited; port matrix + integration map + ADR-0005/6/7 candidates + risk register written) | ⬜ SA-1/2/3 source-read subagents (pseudocode packages drafted, §11) · 🔬 R-A hashline failure-mode spike (oh-my-pi react-edit-benchmark) · 🔬 R-1 Aider-Polyglot run vs CanonClaw harness · O-1/O-2/O-4 open questions (ledger §10). |

**Build boundary (all arcs):** every arc STOPS at first code — implementation of any S0/middleware/spike is operator-gated.
No `src/` edits, no push, this session is research/docs-only.

---

## Progress log (newest last)
- **2026-06-27** — Phase 0: plan + ledger + dogfood skeletons written; adaptive cron loop created
  (id recorded below); Phase 1 subagent review dispatched. Research clusters A–D not yet started.
- **2026-06-27** — Phase 1 GATE PASSED: verdict MINOR-FIX (no re-review). Applied all 8 fixes: +atoms
  A4/B6/B7/B8; broadened seqthinking mandate (DG-7); +DG-8 (optimality over quirk); Phase-2 branch-state
  preamble; dogfood content contract; Phase-5-before-loop-deletion guard. Loop prompt updated to match.
  Plan FROZEN. Next: Phase 2 cluster A (loop-driven).
- **2026-06-27** — Phase 2 CLUSTER A done (runtime/language). **MAJOR FINDING:** Idea B is NOT greenfield —
  the codebase already ships TS clean-room primitives for the inference port, LiteLLM adapter, KAME-style
  quota tracker, key-custody (ZeroizingString) and immutable audit (MerkleChain). A1✅ A2🔧 A3✅ A4✅, plus
  code-grounded head-start B1✅ B3✅ B5✅(half) B7🔧 D2🔧. Architectural refinement: the gateway is an
  OpenAI-compatible endpoint ⇒ **host-decoupled** (A2 low-stakes for Idea B). Next: cluster B (seam/security).
- **2026-06-27** — Phase 2 CLUSTER B done (seam/security/state/observability) + free-llm-gateway clean-room
  STARTED. LiteLLM source proves B2 ✅ (per-req key via clientside_credential_handler + per-entry cooldown_time
  → prior "gap" REFUTED). KAME source proves B4 ✅ (7-class). B5✅ B6🔧 B7✅(no Redis) B8🔧. Machine sweep +
  user pulled **free-llm-gateway** (PRIMARY prior art, ~80% of Idea B shipped) → new clean-room ledger
  `2026-06-27-CLEANROOM-EXTRACTION.md` (3 modules encoded by main agent; extraction subagent running for the
  rest + KAME carousel). Added extracted-feature atoms E1–E7. Next: integrate subagent output → §4/§5; cluster C.
- **2026-06-27** — Clean-room extraction subagent COMPLETE (149k tok, 22 tool-uses). CLEANROOM-EXTRACTION.md
  finalized: full per-feature pseudocode (§3-cont), §4 moat (6 pillar gaps), §5 port plan, §7 **combined target
  architecture** (FLG provider-layer × KAME key-layer × our pillars — validated vs gentleman-book separation-of-
  concerns), §8 top-8-extract/top-5-avoid, §9 divergence matrix. Key synthesis: ONE `classifyError` (KAME's,
  5xx-wins) replaces FLG's 3 divergent dispatchers; re-rotate only pre-first-chunk (D3✅). E3✅ E5🔧 confirmed.
  REC-2 (fork-FLG-Python) further weakened by subagent's top-5-defects. Next: cluster C + berry-13 check → Phase 3.
- **2026-06-27** — ARCHITECTURE DECISION made (3 perplexity + 2 gentleman-book → 5 seqthinking): "own the brain,
  rent the transport, grow incrementally." Then PHASE 3 synthesis → **incremental build plan** (S0-S6, fact-gated,
  critical path S0→S1→S5) written + **ADR-0004** formalized. REC-1 finalized = the build target; REC-2 (fork)
  documented as rejected. Docs: `ADR-0004-rotation-gateway-own-brain-rent-transport.md` +
  `2026-06-27-ROTATION-GATEWAY-INCREMENTAL-PLAN.md`. Remaining (research): cluster C completeness, Phase-4 dogfood
  append → INGEST-RESEARCH-SPEC-LOOP.md, Phase-5 audit-council. Build of S0+ = first code → needs operator go-ahead.
- **2026-06-27** — S0-READINESS RESEARCH DONE (Task #7). Perplexity P-A/P-B/P-C + LiteLLM routing doc (primary).
  Wrote `…-INCREMENTAL-PLAN.md` §S0-READINESS (F1–F5). Findings: **F1** native key-rotation is config — on 429
  `num_retries` rotates to a DIFFERENT deployment (`metadata._failover_excluded_ids`), per-key cooldown via
  `cooldown_time`/`allowed_fails`, `allowed_fails_policy`+`retry_policy` decouple by error type (coarse map of
  our 7-class) → refines **B2 ✅**. **F2 (stress-test result):** repo config uses `usage-based-routing-v2` which
  **requires Redis** — contradicts B7/ADR-0004 no-Redis → **S0 must use `simple-shuffle`** (Redis-free) with a
  minimal S0 config, NOT the repo config unchanged. **F3** env resolves at startup (restart to rotate), bind
  127.0.0.1 + master_key. **F4** TDD split confirmed (DI fetchFn + hand-written SSE fakes > cassettes; fake-timers;
  gated `tests/smoke/` SMOKE_LITELLM=1). **F5** secrets: .env chmod 600 native-fs, secret-scan pre-commit,
  minimal-env child spawn (→ Pillar 4). S0 DONE-WHEN refined. Next: cluster C → Phase 4 dogfood → Phase 5 council.
- **2026-06-27** — CLUSTER C DONE (arbiter: 3 perplexity + gentleman-book + WebFetch + repo reads → seqthinking).
  **C1 ✅** gateway slots UNDER the existing factsheet pipeline (`factsheet/*` + 9 layers) + CI Layer-4 — no parallel
  trust path; MerkleChain ≅ `layers/tamperEvidence.ts`. **C2 ✅** `.facts` `# ash categorical superiority — e2e`
  (L749+) already covers all 6 OpenClaw classes (perplexity-confirmed real/current: Trend Micro, securitysandman,
  Cisco oh-my-opencode); gateway adds the **key-exfil-via-agent** fact (Pillar 2+4 = S5 DONE-WHEN). **C3 ✅(refined)**
  static-YAML pain real & LiteLLM-acknowledged (GH Disc #1000; our F2 Redis = instance) → Pillar-5 control-plane is
  a genuine differentiator, YAGNI-bound to S5. **3rd/4th prior art:** berry-13/key-cycle-proxy is **Rust**
  (`round_robin_health_weighted`+`unhealthy_penalty`+Prometheus) — independent 3rd confirmation of the two-layer
  design, SAME moat gaps, nothing to extract; Mirrowel same category, no moat evidence. **Net: the moat is unmet
  across the entire field → hardens ADR-0004.** Clusters A–E all green. Next: Phase 4 dogfood → Phase 5 council.
- **2026-06-27** — PHASE 4 DOGFOOD done. Appended the **ATOMIC-VALIDATION / PRIOR-ART CLEAN-ROOM loop variant**
  (V1–V8 phase table + guardrails + provenance) to `2026-06-22-INGEST-RESEARCH-SPEC-LOOP.md` — the reusable
  methodology this arc proved (decompose→atoms; validate by evidence-strength order primary>prior-art>external;
  repomix+clean-room subagent; arbiter perplexity+gentleman→seqthinking before keystones; record-per-cluster;
  ADR+incremental plan; measure-first; adaptive self-replacing cron; STOP at build boundary). Next: Phase 5 council.
- **2026-06-27** — PHASE 5 AUDIT COUNCIL done (4 adversarial perplexity frames + seqthinking merge). **VERDICT:
  ADR-0004 HOLDS — sharpened, not reversed.** No frame reversed it; strongest anti-thesis (own-transport-in-TS for a
  lean machine) is absorbed by the reversible-port+measure-first design; strongest pro-thesis (custody+audit+gov is an
  unfilled gap) independently CONFIRMED at scholar level. 3 refinements: **R1** justify "own the brain" on the MOAT +
  free-tier specificity, NOT generic rotation superiority (LiteLLM native rotation suffices for paid tiers); **R2**
  sharpen S0 criteria — measure 8GB sidecar footprint, define supervision/startup-order, **pin LiteLLM version**
  (drift proven); **R3** OS-keychain/short-lived-tokens rejected for this context (free static keys + co-located
  prompt-injectable agent). 2 new measure-first checkpoints: **C-MF1** (S1: native-rotation vs KAME-carousel on free
  providers — build carousel only if it beats native on free-tier edges) + **C-MF2** (S0: footprint/supervision/
  version-pin = rent-vs-own gate inputs). Recorded in ADR-0004 §Amendments + plan S0/S1. **Research arc COMPLETE;
  build of S0+ gated on operator authorization.**

## POST-ARC REVIEW (2026-06-27) — ADR-0004 seqthinking review + S0-readiness verification
- **ADR-0004 seqthinking review (4 thoughts):** decision is SOUND + well-hardened; Phase-5 amendments hold; no change
  warranted. Spine validated: (a) moat is the real differentiator & unmet field-wide ✅, (b) 24-adapter tax is the
  dominant cost LiteLLM removes ✅, (c) rent-vs-own is reversible behind `InferencePort` ✅ (protected by R1 owning
  `classifyError` so the domain stays portable — the MySQL→Postgres analogy only holds if we don't leak LiteLLM-
  specific semantics into the domain). **Two under-headlined properties surfaced** (candidates for novel-pillars step):
  (1) **deterministic key-reservation** (no double-spend of a rate-limited key under concurrent agent calls) — buried
  in cleanroom §4 pillar-6, arguably a load-bearing correctness property; (2) **observability == the other face of the
  agent-control-plane** (Pillar 5 needs per-decision introspection: which key served & why). Action: dispatch a
  read-only subagent to statically confirm S0 readiness (substrate shape, config↔.env contract, test baseline) WITHOUT
  building or touching secrets.

### S0-readiness subagent verdict + best-practice grounding (2026-06-27)
- **Subagent (read-only, no secrets, no boot):** **S0-READY-WITH-GAPS (4)**. Substrate present & shape-correct —
  `InferencePort.chat(req)` single-method (key bound at construction; S1 adds per-call injection); `quotaTracker`
  **atomic synchronous reserve CONFIRMED** (no await in critical section; single global, per-key is S1);
  `ZeroizingString`/`MerkleChain.verify()`/`factsheet` + `layers/tamperEvidence.ts` all match S1 assumptions.
  Config: free-* groups + `os.environ` wiring correct; `routing_strategy: usage-based-routing-v2` (Redis) confirmed;
  **env-var names all match `.env.example` (no mismatch)**. LiteLLM **1.89.2** in `.venv` (unpinned). Report:
  `$CLAUDE_JOB_DIR/tmp/s0-readiness-review.md`.
  **4 gaps = S0's own build steps:** (1) no minimal `simple-shuffle` S0 config; (2) `.env` not populated; (3) no
  `tests/smoke/` scaffold; (4) LiteLLM unpinned. **Corrections to repo lore:** test baseline is **197 pass / 0 fail**
  (CLAUDE.md "42 pass / 1 RED" is STALE); one stray `vitest` import in `tests/ash/memory/dwm-scaling.test.ts`.
- **Best-practice grounding (perplexity ×2 + gentleman-book) — all findings GROUNDED, none contradicts best practice:**
  - **Per-call credential injection** = documented best practice: an explicit `CredentialProvider` port (domain selects
    key → adapter consumes per-call, credential-stateless → fetchFn injected for tests → zeroize in success+failure
    paths). Matches KeySelector→ZeroizingString→adapter. **Refinement:** name the S1 seam `CredentialProvider` (WHAT,
    not HOW) rather than just parameterizing `chat()`.
  - **Atomic synchronous reserve** sound **iff** single-process + no-await-in-critical-section + no worker_threads
    (true for local-first). Breaks under multi-process → external atomic store (`rate-limiter-flexible`/Redis).
    **Refinement:** make the single-process assumption an EXPLICIT documented invariant; keep no-await-in-critical-
    section as a guarded property; note the external-atomic-store escape hatch for any future multi-process mode.
  - **Version pinning** confirmed (pin exact + lockfile + in-repo wrapper to insulate upstream drift — `InferencePort`
    is that wrapper). gentleman-book reconfirms ports/adapters reversibility ("ports define WHAT not HOW").

## PHASE 5 — AUDIT COUNCIL (adversarial stress-test of ADR-0004, 2026-06-27)
Method: 4 differently-framed perplexity calls (steelman the rejected alternatives) → sequentialthinking delta/merge.

| Frame | Adversarial thesis | Finding | Effect on ADR-0004 |
|---|---|---|---|
| **F1 NIH** | "Just use LiteLLM end-to-end; a custom rotation brain is NIH" | LiteLLM natively does retries+backoff+fallback+cooldown+routing; custom brain "overkill unless gains proven beyond config" | **HOLD + R1:** reframe — own the brain for the MOAT + free-tier edges, not rotation superiority. New checkpoint C-MF1. |
| **F2 sidecar cost** | "Own transport in TS; the Python sidecar is hidden cost for a solo dev" | Real costs: supervision, startup order, **version drift (we hit it)**, double memory on 8GB; "own-transport-in-TS typically simpler on a lean machine" | **HOLD + R2:** already reversible behind the port + measure-first; sharpen S0 (footprint/supervision/version-pin). New checkpoint C-MF2. |
| **F3 extra hop** | "Bespoke gateway in front of OSS gateway not worth it for a lone user" | Justified only for "niche req: strict credential isolation / custom routing"; simpler alts = short-lived tokens, OS keychain | **HOLD + R3:** our niche IS strict isolation of free static keys from a co-located prompt-injectable agent; simpler alts don't apply. Latency localhost ≈ sub-ms (A4). |
| **F4 scholar/prior-art** | "Maybe the moat already exists in the literature" | "A fully integrated framework with server-side key custody + tamper-evident per-request audit + agent-immutable governance for a key-rotation proxy is NOT yet standard — a gap"; alts Portkey/Bifrost/Cloudflare/Vercel/OpenRouter lack the combo | **STRENGTHENS** — independent scholar-level confirmation of the moat (corroborates Cluster C). |

**Net:** the council made ADR-0004 *more rigorous* without overturning it — the "survive stress tests" bar is met.
The honest residual risk (F2 own-transport) is explicitly a measured, reversible call at S0, not a silent assumption.

- **2026-06-27** — POST-ARC REVIEW REQUEST (tasks #8–#12). #8 ADR-0004 seqthinking review DONE (sound, no change).
  #9 read-only S0-readiness subagent DONE → **S0-READY-WITH-GAPS(4)** (baseline corrected 197 pass/0 fail; quotaTracker
  atomic confirmed). #10 best-practice grounding DONE (CredentialProvider port; single-process atomic invariant +
  rate-limiter-flexible escape hatch; version-pin). #11 context7 seed DONE (LiteLLM router_settings + rate-limiter-
  flexible contracts → skill-info doc). Commit `06c07e2`. **#12 NOVEL-PILLARS HUNT IN PROGRESS** — iter-1 Q1 done;
  3 candidate novel pillars surfaced: **P7 untrusted-provider response containment / two-way trust** (strongest),
  **P8 active confused-deputy hardening at agent control plane**, **P9 quota-as-ledgered-economy**. **EXACT resume =
  RESUME primer §K** (next: fire Q2 on provider-response trust → Q3 quota+control-plane → synthesize → append to
  CLEANROOM §4). Research/docs-only; S0+ gated.
- **2026-06-27** — **#12 NOVEL-PILLARS HUNT COMPLETE.** iter-2 Q2 (provider-response trust, web+scholar) + iter-3 Q3
  (quota-economy + control-plane confused-deputy) fired, each digested via sequentialthinking, grounded once more via
  gentleman-book (hexagonal/clean-separation framing). Synthesis: all three candidates survive as DISTINCT, cited,
  project-grounded pillars → **CLEANROOM §4 extended 6→9** (new §4.1): **P7** untrusted-provider response containment
  / two-way trust boundary (moat = rotation-as-cheap-cross-provider-consensus; cite arXiv 2510.27140, 2410.21218,
  2504.21034, Countermind); **P8** bounded-delegation / confused-deputy containment for the agent-driven control plane
  (resolves the P4↔P5 tension; cite Hardy 1988, Macaroons, OAuth2.1, SAGA); **P9** quota-as-ledgered-economy (reuses
  MerkleChain as the append-only quota ledger; WFQ/DRR fair-queueing + daily-reset horizon planning; cite arXiv
  2503.17691, 2309.07363). Key insight: every surveyed secure gateway treats trust as one-directional (agent untrusted,
  provider trusted) — P7 inverts it for free-tier rotation. Arc novel-pillars work DONE; auto-resume cron `2b2bb73c`
  may now self-retire. Research/docs-only; S0+ still gated.
- **2026-06-27** — **ARCH-VALIDATION PASS STARTED (Task #13).** Operator: adversarially validate/critique ALL critical
  code/pseudo-code/spec'd arch (language, libs, stack, pillars) against independent best practice (high-profile sites,
  agentic-system docs, GitHub, PyPI, context7) via thinking↔perplexity back-and-forth + subagents w/ context packages;
  produce a NEW synthesis MD (`2026-06-27-ARCHITECTURE-VALIDATION-AND-DX-SYNTHESIS.md`) incl. OpenSpec+facts workflow
  comprehension + solo-DX-velocity validation; then append a derived dogfoodable agent-skill workflow. Framing (3
  seqthinking thoughts): 6 adversarial clusters — (1) Bun/TS vs Go for the hot path [aligns w/ Justin's Go expertise;
  is Bun-mandatory reversible?], (2) rent-LiteLLM vs Portkey/Bifrost/LangDB + version-pin/port-thinness, (3) security
  primitives [ZeroizingString = real or V8 theatre?; MerkleChain vs transparency-log; macaroons], (4) concurrency
  [event-loop atomic-reserve soundness; KAME backoff vs token-bucket/AIMD; WFQ/DRR YAGNI], (5) 9 pillars vs OWASP LLM
  Top10/NIST AI RMF, (6) OpenSpec+facts+skills + velocity/YAGNI. Intent-gaps derived from memory: fact-sheet is the IP
  so the gateway must be velocity-optimized not gold-plated (YAGNI is a correctness criterion); rotation still UNPROVEN
  pre-measurement. Dispatching 3 subagents next. Research/docs-only; S0+ gated.
- **2026-06-27** — **ARCH-VALIDATION: 3 subagents RETURNED + first-party cross-exam.** Code-grounded, adversarial.
  • **SA-1 stack/transport:** Bun/TS correct for the BRAIN (LiteLLM carries the bytes → "is Bun good at SSE" is moot);
    reframe the reversibility hatch "→Bun-native" ⇒ "→Go-native" (Justin's lane; Go/Rust better for sustained SSE on
    8GB; Bifrost proves it); scope "Bun-mandatory" to the brain. **LiteLLM March-2026 supply-chain incident CONFIRMED
    independently** (malicious 1.82.7/1.82.8 swept AWS/SSH/K8s creds, ~3.4M daily installs, Mar 23–24; root = compromised
    CI tooling; official advisory docs.litellm.ai/blog/security-update-march-2026; Strobes). We pin 1.89.2 (past it) but
    isolation now NON-NEGOTIABLE: pin-by-digest + container/minimal-env + egress-restrict (treat the TRANSPORT as
    untrusted — extends P4/P7). `litellm-config.yaml:44` ships `usage-based-routing-v2` (needs Redis) → LIVE BUG vs the
    simple-shuffle S0 plan (context7-confirmed simple-shuffle = Redis-free default). InferencePort too thin → versioned
    contract + conformance suite.
  • **SA-2 security primitives (I re-read the src myself):** **ZeroizingString = THEATRE/partial** — Buffer-backed
    (`zeroizable-string.ts:13,22`) ✓ but ctor takes `string` (`:20`) + `getValue()` mints a fresh un-wipeable String each
    read (`:36`); 3-pass "magnetic remanence" overwrite (`:80-98`) is disk-wipe cargo-cult for RAM. **MerkleChain =
    THEATRE** — linear hash chain not a tree; `verify()` (`:58-76`) checks against in-process `this.hashes`; "OS-keychain
    head" (`:5-9`) NEVER implemented → defeatable by the co-located agent. Also: ExecutionProof default HMAC key +
    non-const-time compare; CausalDAG signature never verified; key-at-rest needs KDF+salt not bare SHA256(master); P8 →
    `biscuit-wasm` not dead JS macaroons; P7 model-swap detection real if statistical (LLMPrint arXiv 2509.25448).
  • **SA-3 pillars/concurrency/DX:** atomic reserve = **VALIDATE** (reserveAndRecord async-but-zero-await → run-to-
    completion atomic; HARDEN: drop `async`, assert single-process in .facts). KAME rotation sound but **NO JITTER**
    (AWS/Google-SRE canon; ~3-line fix). **YAGNI headline:** moat = Fact Sheet (P3)+custody/audit/governance (P1/P2/P4);
    DEFER WFQ/DRR (P9), dual-control (P8 — you ARE the human), cross-provider consensus (**P7c burns the very quota P9
    conserves — self-contradiction**). 9 pillars → defensible **4** for S0/S1; P5/P6 mis-categorized (attack-surface /
    table-stakes); GENUINE GAP = input-side prompt injection (OWASP LLM01) unowned. **OpenSpec/facts:** no value for THIS
    research; for S0 build = the right scaffold (opsx:propose → facts:stage/cap → TDD → facts:promote → opsx:verify → CI
    ratify). Next: synthesis → write `2026-06-27-ARCHITECTURE-VALIDATION-AND-DX-SYNTHESIS.md` + append dogfoodable skill.
- **2026-06-27** — **ARCH-VALIDATION PASS COMPLETE (Tasks #13–#17).** Wrote
  `docs/canonclaw-direction/2026-06-27-ARCHITECTURE-VALIDATION-AND-DX-SYNTHESIS.md` (19-row verdict table + §2–§9 cluster
  analyses + §10 dogfoodable `adversarial-architecture-validation` skill). Adjudicated verdicts (mine, not rubber-stamped):
  STACK ✅ brain=Bun/TS, amend hatch →Go-native, scope Bun-mandatory to brain. TRANSPORT ✅ rent LiteLLM **+ mandatory
  isolation** (Mar-2026 supply-chain incident confirmed) + fix live `usage-based-routing-v2`→`simple-shuffle` config bug +
  versioned port contract. SECURITY ❌ ZeroizingString = theatre/partial (fix I/O boundary or re-scope claim), MerkleChain
  = theatre as-built (needs out-of-process anchor + signature or downgrade claim), key-at-rest→argon2id, ExecutionProof
  default-HMAC + non-const-time → fix, CausalDAG signature unverified, P8→biscuit-wasm. CONCURRENCY ✅ atomic reserve
  (drop `async`), add JITTER to KAME. PILLARS ⚠️ 9→**4 (+2 cheap)** for S0/S1; P5/P6 reclassified; **P7c↔P9 quota
  self-contradiction** flagged; **OWASP LLM01 input-injection GAP** named. WORKFLOW: OpenSpec/facts = no for research, YES
  for S0 build (propose→stage→TDD→promote→verify→ratify), and each moat fix should become a staged fact. Boundary kept:
  docs-only, no ADR/config edited (recommendations only), S0+ gated. Ledger registry corrected (crons retired; CronList
  empty).
- **2026-06-27** — **CODE PROVENANCE AUDIT started (laptop ingest over Tailscale SSH).** New task per operator: ingest +
  forensically audit pre-existing CanonClaw code built on the laptop (lacks .facts/factsheet/CI); theatre hypothesis
  (falsifiable); falsify overstated claims AND surgically EXTRACT validated+E2E-functional parts (perplexity-grounded).
  Skills used: brainstorming (plan), receiving-code-review, using-superpowers, verification-before-completion (=/validation),
  sequentialthinking (5-thought phase map), perplexity SOTA agent-grounding call. **Full state → `RESUME-2026-06-27-
  CANONCLAW-PROVENANCE-AUDIT.md` (root)** + BOM `docs/canonclaw-direction/2026-06-27-CANONCLAW-CODE-PROVENANCE-BOM.md`.
  Phase-0 findings: Tailscale SSH live to justinlaptop (100.86.249.61, /var/home/justin, check-mode 12h window);
  laptop repo `…/Misc/LinkedInAntonio(GoldenClaw-ASH)` 7.3G branch `stage3-hub-manager`; **🚨 leaked GitHub PAT in laptop
  .git/config — user must revoke**; 6 dangling commits (orphaned security features); module delta (laptop-only:
  architecture/plugins/repo/state/supply_chain/swarm); many commits = "port CC verbatim" (Claude Code, not novel) →
  diff vs upstream CC. **memory-stack** (2364 LOC, ~35 tests, live qdrant+redis): empirical baseline **5 fail/204 pass/3
  skip** — F1 ingest BROKEN E2E (2048 vs 1024-dim), F2 redis 512MB-claim vs 2GB-deploy; conftest flushdb disclosure (use
  redis db15 henceforth). PAUSED at 91% ctx right before dispatching 2 pilot subagents (Seat A retrieval/embedding, Seat B
  consolidation/router/tiered — specs in RESUME §H). Boundary: WSL docs-only/no-push; laptop read/run/scratch, never delete.

## Adaptive loop registry
- ~~Active cron id: **53c745cc**~~ (durable, recurring `17 */3 * * *`) — **RETIRED** (research arc complete; CronDelete,
  no successor; commit `3804abf`). Chain: 5da3c0f1 → 771bc531 → 618ef8e1 → 68ebe044 → 117a6717 → a4c5b1a2 → 53c745cc.
- Resume cron **2b2bb73c** (3:10 PM daily, created+self-retired 2026-06-27 after Task #12 novel-pillars hunt completed
  live). **`CronList` is currently EMPTY** — no scheduled jobs active.
- Replacement count: 6 · **RESEARCH ARC COMPLETE** — Phases 0–5 all done; Clusters A–E green; ADR-0004 holds
  (Phase-5 council sharpened, not reversed). Per the completion guard (delete-no-successor only when Phase 5 GREEN),
  the loop is to be **RETIRED (CronDelete, no successor)** — the next step (build S0) is operator-gated, not loop-driven.
- Phase 3 COMPLETE (ADR-0004 + plan). **S0-readiness DONE** (Task #7). **Cluster C DONE** (moat unmet field-wide).
  **Phase 4 dogfood DONE**. **Phase 5 audit-council DONE** (ADR-0004 HOLD + R1/R2/R3 + C-MF1/C-MF2). Build of S0+
  gated on operator auth.
- Resume primer: `RESUME-2026-06-27-ROTATION-GATEWAY-RESEARCH.md`.
- Protocol: each fire self-replaces (CronDelete self + CronCreate adapted successor) and prunes duplicates;
  deletes outright on completion. See PLAN §6.
- **2026-06-27 — LOOP RETIRED:** `CronDelete 53c745cc` executed, NO successor (Phase-5-GREEN completion guard
  satisfied; research arc complete; next step = operator-gated build, not loop-driven). `CronList` now empty for this arc.

---

## Repo map + key code locations (2026-06-27 full-tree recon)
Full dir tree (4546 dirs) saved to `$CLAUDE_JOB_DIR/tmp/treemap_dirs.txt`. High-signal locations:
- **Existing TS substrate** `src/ash-core/`: `inference/` (port, liteLLMAdapter, quotaTracker, freeModelScore,
  freeOnlyGuard), `vault/` (zeroizable-string), `audit/` (merkle-chain, causal-dag, execution-proof, types),
  `executor/` (openCode* adapters, a0Adapter), `factsheet/` (adapters, layers), `auth/`, `security/`, `sandbox/`,
  `isolation/`, `claims/`, `contract/`, `orchestration/`, `memory/`, `dwm/`, `elasticity/`, `ko/`, `watchdog/`.
- **LiteLLM INSTALLED LOCALLY** `.venv/.../litellm/` v**1.89.2** → primary source on disk: `router.py`,
  `router_utils/clientside_credential_handler.py`, `router_utils/cooldown_cache.py` + `cooldown_handlers.py` +
  `cooldown_callbacks.py`, `router_strategy/base_routing_strategy.py` (+ lowest_tpm_rpm_v2, budget_limiter,
  tag_based_routing), `caching/dual_cache.py`+`redis_cache.py`+`in_memory_cache.py`. (B2/B4/B7/B8/D3 primary source.)
- **DNA** `docs/claw-research/`: `kame-api-engine/{kame_engine.py,hooks.py,default_config.yaml,extensions}` (B4 brain),
  `openrouter-mcp/src/openrouter_mcp/collective_intelligence/consensus_engine.py` + `free/quota.py` (D2 council + quota),
  `master_harness_dna/` (claude_* + hermes_* + openclaw_* DNA: streaming, sandbox, gateway_protocol — B5/B8),
  `crush/internal/*` (Go runtime ref: oauth, permission, lsp, server — A2/REC-2(b)).
- **CI gates** `.github/workflows/`: adversarial-review, promote-facts, quality-gate, spec-staging-lint, test-gate,
  test-quality-lint + `.github/scripts/adversarial_review.py` (C1 factsheet/CI coexist; C2 categorical-sup). `.git/hooks/`: commit-msg, pre-commit.

## Machine-wide DNA (OUTSIDE the repo — 2026-06-27 ingestion sweep; the appended task paid off)
Best-practice sweep (fd/find on ~, venvs, sibling checkouts) surfaced live DNA the repo alone hid:
- **Live KAME plugin install:** `~/agent-zero/agent-zero/usr/plugins/api_rotation_by_kame/` — KAME running in a real Agent Zero (its production context; compare vs the `docs/claw-research/kame-api-engine` copy).
- **TWO MORE CanonClaw LiteLLM stacks (in A0):** `~/agent-zero/agent-zero/usr/projects/canonclaw/stack/litellm/` and `~/agent-zero/agent-zero/usr/projects/canonclaw-gptoss/stack/litellm/` — prior wiring of LiteLLM under the CanonClaw banner; inspect their configs for how rotation was attempted (D1/B2 context).
- **Standalone KAME checkout:** `~/projects/kame-api-engine/` (possibly newer than the claw-research copy — diff before porting, D1).
- **Agent Zero checkouts:** `~/projects/Agent_Zero/agent-zero/`, `~/agent-zero/agent-zero/`, `~/.agent-zero/`.
- **OpenCode installed/configured (the runtime):** `~/.config/opencode/`, `~/.local/share/opencode/`, `~/.local/state/opencode/`, `~/.cache/opencode/` (A2 host evidence — OpenCode is the live runtime on this box).
- **GPU inference:** `~/inference-server/`. · Gemini-CLI A0 traces: `~/.gemini/{history,tmp}/agent-zero/`.
- ⚠️ NOT relevant: `~/linux/.../crush` = Ceph kernel CRUSH, NOT Charm Crush — ignore.
- **In-repo LiteLLM (v1.89.2) primary-source files** `.venv/.../litellm/`: `router.py`,
  `router_utils/{clientside_credential_handler,cooldown_cache,cooldown_handlers,cooldown_callbacks}.py`,
  `router_strategy/base_routing_strategy.py`, `caching/{dual_cache,in_memory_cache,redis_cache}.py`.
- **KAME IP map** `docs/claw-research/kame-api-engine/kame_engine.py` (1715 ln): `_classify_error` L812,
  `_get_best_key` L1040, `_mark_key_health` L614, `_thaw_server_cooled_keys` L699, `_extract_retry_delay` L739,
  `_is_auth_error` L1117, `_get_all_api_keys` L1157, registry `_KAME_KEY_HEALTH` L164 (threading.Lock).
- **Prior art (external):** github.com/MrFadiAi/free-llm-gateway (OpenAI-compat, 14+ providers, fallback +
  rate-limit tracking + dashboard) — closest analog to Idea B; github.com/Mirrowel/LLM-API-Key-Proxy,
  github.com/berry-13/key-cycle-proxy (from RESUME prior-art).

## Phase-4 dogfood target (IDENTIFIED)
Append the MCP research flow into the PRE-EXISTING skill draft **`docs/canonclaw-direction/2026-06-22-INGEST-RESEARCH-SPEC-LOOP.md`**
(header: "reusable workflow (future agent skill)"; already has phase contracts + tool choreography). The from-scratch
`2026-06-27-MCP-RESEARCH-FLOW-DOGFOOD.md` consolidates INTO it at Phase 4 (don't maintain two).

## Atom verdict table

| Atom | Claim (abbrev) | Verdict | Primary source | Pain-point patched (cite) | Clean-room DNA | Notes |
|---|---|---|---|---|---|---|
| A1 | Sidecar = TS/Bun for stack-purity | ✅ | `src/ash-core/inference/*.ts` + `executor/*.ts` all TS | polyglot-maint / stack-purity | own substrate | gateway = COMPOSE existing TS port+adapter, not greenfield |
| A2 | OpenCode host vs Crush/Go (ADR-0003) | 🔧 | perplexity 2026 + `executor/openCode*Adapter.ts` | runtime lock-in / DX | opencode adapters wired | **gateway is HOST-DECOUPLED** (OpenAI-compat HTTP) → A2 doesn't gate gateway lang; keep OpenCode host; Crush=REC-2(b) only if Go aids the proxy (unsupported) |
| A3 | Bun OpenAI-compat gateway + streaming feasible | ✅ | Bun docs `oven-sh/bun` http/sse.mdx | streaming-proxy feasibility | greenfield (Bun.serve) | `Response(upstream.body)` passthrough; `server.timeout(req,0)`; `cancel()` on disconnect; ReadableStream+async-gen |
| A4 | Front-proxy latency/hop overhead acceptable | ✅ | perplexity forum synth + Bun streaming | DX latency | greenfield | localhost colocation ≈ sub-ms; SSE **passthrough not buffering**. ⚠️TENSION w/ D3 (buffering aids retry, hurts latency) |
| B1 | Hexagonal: rotation = infra adapter behind port | ✅ | `inference/inferencePort.ts:4`, `executor/executorPort.ts:3` | tangled infra | own code | ports ALREADY exist |
| B2 | Front-of-LiteLLM seam: per-req key + class cooldown | ✅ | LiteLLM `clientside_credential_handler.py` (per-request api_key) + `cooldown_cache.py` `CooldownCacheValue.cooldown_time` (per-entry duration) | "which key served" opacity | free-llm-gateway `rate_tracker.set_cooldown`/`is_on_cooldown` | **Seam works BOTH ways:** LiteLLM accepts per-req key + per-entry cooldown_time (prior "gap" REFUTED); AND free-llm-gateway rotates+cools WITHOUT LiteLLM at all. So gateway can rent OR replace transport. |
| B3 | Server-side key custody, masked, off agent context | ✅ | `vault/zeroizable-string.ts` (MASTER_SPEC §5.1) | key-leak-into-context (OpenClaw #8615) | own code | ZeroizingString 3-pass erase + FinalizationRegistry |
| B4 | KAME 7-class state machine maps to 2026 errors | ✅ | `kame_engine.py` `_classify_error` L812, `_extract_retry_delay` L739 | misclassified cooldowns / dead-key re-probe | KAME (port concept) | 7 classes timeout/server/per_minute/daily/insufficient_quota/auth/other; 5xx-status-wins, daily-vs-minute markers, ignore-misleading-retryDelay, Google RetryInfo + Groq compound parse. **Exceeds** LiteLLM's status-only + free-llm-gateway's simpler categorization. |
| B5 | Immutable audit log + dual-mode control API | ✅ | `audit/merkle-chain.ts` (§6.1) + perplexity inference-gateway pattern ([tianpan.co 2026-04](https://tianpan.co/blog/2026-04-13-inference-gateway-pattern)) | audit tampering; "which key served" | merkle-chain + free-llm-gateway analytics/admin API + fgk roles | audit half = SHA256(prev‖entry) verify(); control-plane pattern = data/control split + read-only scoped tokens + hash-chained log; free-llm-gateway is the control-plane reference impl |
| B6 | Sidecar security attack surface hardenable (no HSM) | 🔧 | perplexity web+social+scholar (loopback bind, OS keychain/DPAPI, dedicated-user+seccomp, egress allow-list, OWASP LLM01); free-llm-gateway `key_encryptor.py`+`gateway_auth.py` | key-leak-into-context; agent-runtime RCE (OpenCode HN 46581095) | free-llm-gateway (AES-256-GCM + fgk roles + timing-safe) — but with custody GAPS to fix | hardenable w/o HSM; their gap: resident decrypted dict + raw `get_keys` → we add JIT-decrypt + ZeroizingString + egress control. Prior art: MrFadiAi/free-llm-gateway, Mirrowel, berry-13 |
| B7 | Cooldown state store: file-atomic vs Redis (local-first) | ✅ | LiteLLM `base_routing_strategy.py` (in-mem first, Redis only multi-instance) + `inference/quotaTracker.ts` + free-llm-gateway SQLite | LiteLLM state/budget bugs (HN 45986731) | quotaTracker (in-mem) + free-llm-gateway `request_db.py` (SQLite persist) | **No Redis needed** single-agent local-first: in-mem atomic + optional SQLite/file persistence across restart |
| B8 | Sidecar observability (Prometheus + per-decision logs) | 🔧 | LiteLLM `cooldown_callbacks.py` (Prometheus, deployment-level only) + free-llm-gateway `request_db.py` 5 analytics endpoints | budget blowouts / opacity | free-llm-gateway analytics (product-grade) | LiteLLM telemetry = its side only; OWN richer per-key/per-class metrics. Bun Prometheus via npm prom-client (confirm). Observability-as-product is an EXTRACT target (E1) |
| C1 | Coexists with factsheet/CI control | ✅ | `src/ash-core/factsheet/{deterministicGate,fullGate,pipeline,semanticConsensus,validateStage}.ts` + `layers/{tamperEvidence,executionGrounding,specProvenance,symbolVerify,mutation,testFirst,judge,confidence,roundTrip}.ts`; CLAUDE.md §3 four-layer | parallel/competing trust path | own code + gentleman-book (domain-pure) | gateway = INFRASTRUCTURE adapter behind InferencePort; its claims become @spec→@implemented facts under the SAME pipeline + CI-bot Layer-4 gate; MerkleChain audit aligns 1:1 with existing `layers/tamperEvidence.ts`. Slots UNDER the gate by construction, not beside it. |
| C2 | Defeats OpenClaw failure classes (categorical-sup) | ✅ | `.facts` `# ash categorical superiority — e2e` (L749+): CVE-2026-44118 (L740/753), TOCTOU (L756), egress-kill (L769), runaway soft-land (L771); perplexity web+social (Trend Micro "CISOs in a Pinch", securitysandman, Cisco oh-my-opencode PI Feb-2026) | the 6 OpenClaw classes + key-exfil | `.facts` E2E section + pillars | classes confirmed REAL/current; map each→pillar (header-spoof→IdentityAnchor, TOCTOU→boundary, audit→MerkleChain, egress→allow-list, runaway→terminal fallback, token-forge→fgk hmac). **Adds gateway-specific fact: prompt-injected agent cannot exfil a provider key (Pillar 2 custody + Pillar 4 gov)** = already S5 DONE-WHEN. |
| C3 | Composable agent-first config beats YAML pain | ✅ (refined) | perplexity (LiteLLM GH Disc #1000 "YAML Config v2.0", dev.to "docs failing"); our F2 Redis gotcha = a literal instance | static-YAML drift/hidden-deps/no-hot-reload/merge-friction | Pillar-5 control-plane API + typed TS config | pain is real & LiteLLM-acknowledged; trend = programmatic/typed/API-driven config. Differentiator real BUT **YAGNI-bounded**: S0 keeps minimal static YAML (rented transport); agent-drivable composable layer = S5, not now (no config DSL prematurely). |
| D1 | KAME portable (license + technical) | ✅ | `kame-api-engine/LICENSE` present; pure-Python algorithm | — | KAME (concept→TS) | free-to-use (user-confirmed); algorithm is portable; 3 copies (docs=v1.0.3 canonical) |
| D2 | openrouter-mcp consensus reusable for council | 🔧 | `inference/quotaTracker.ts` header (clean-room of openrouter-mcp `free/quota.py`) + `openrouter-mcp/.../collective_intelligence/consensus_engine.py` | — | openrouter-mcp | quota reuse PROVEN once; consensus_engine.py located (D2 read pending for Phase-5 council) |
| D3 | Streaming: passthrough vs buffered (mid-stream retry) | ✅ | free-llm-gateway `main.py:219-246` `safe_stream` + KAME `got_any_chunk` guard | DX latency vs resilience | PORT-IMPROVED | **A4↔D3 RESOLVED:** SSE passthrough (low latency); on mid-stream error emit terminal `data:{error}`+`[DONE]`; re-rotate ONLY pre-first-chunk, after first chunk fail clean |
| **E1** | Observability-as-product (request log + analytics) | 🔧 | free-llm-gateway `request_db.py` (SQLite + 5 analytics endpoints) | budget/opacity pain | request_db.py → MerkleChain | PORT-IMPROVED: analytics queries over our tamper-evident log |
| **E2** | Dashboard (web UI) | 🔧 | free-llm-gateway `templates/` `static/` (18 tabs) | DX | extract Keys/RateTracking/Logs/Fallbacks | the "webui" half of the harness; extract subset |
| **E3** | Tool-call OpenAI↔Gemini translation | ✅ | free-llm-gateway `tool_call_translator.py:1-297` + `format_translator.py:1-523` | cross-provider tool calling | PORT-AS-IS (fix stable IDs, per-group merge) | type-map STRING/NUMBER/OBJECT/ARRAY; OpenAI-canonical ↔ claude/gemini/vertex |
| **E4** | Token pre-flight estimation | ✅ | free-llm-gateway `token_estimator.py` + `rate_tracker.would_exceed_token_limit` | avoid hitting TPM/TPD mid-call | PORT-AS-IS | pre-route TPM/TPD guard |
| **E5** | Sticky sessions (provider affinity) | 🔧 | free-llm-gateway `sticky_sessions.py:1-216` (TTL 1800s) | conversation continuity | PORT-IMPROVED | use SHA-256 conv-id (their `hash()` is PYTHONHASHSEED-unstable) |
| **E6** | Model auto-discovery + alias/tier map | ✅ | free-llm-gateway `sync_providers.py` + `smart_router.py` + `models.yaml` | "260+ free models" upkeep | PORT-AS-IS (free-only filter) | aliases→config; auto-sync awesome-free-llm-apis |
| **E7** | Gateway keys (fgk-) + roles + timing-safe auth | 🔧 | free-llm-gateway `gateway_auth.py` | access control | PORT-IMPROVED | bind to governance/immutability; the client-facing auth layer |

## Decisive-question rollup
- **Q1 seam (B2/D3/B7):** **ANSWERED.** The front-proxy seam works *two ways*: (a) rent LiteLLM (it accepts
  per-request api_key + per-entry cooldown_time — the prior "class-specific cooldown gap" is REFUTED), OR
  (b) own transport entirely (free-llm-gateway proves a from-scratch rotating proxy works w/o LiteLLM). State
  is in-mem + optional SQLite/file; no Redis for single-agent local-first (B7✅).
- **Q2 language (A1/A2/A3/A4):** **ANSWERED → TS/Bun.** Settled by existing TS substrate (A1✅) + Bun streaming
  feasibility (A3✅) + acceptable localhost latency (A4✅). Gateway is host-decoupled, so OpenCode-vs-Crush (A2)
  does NOT change this. Go would have to re-port 5 existing TS primitives to compete — net negative (DG-8 honest).
- **Q3 moat (C2/C3+council):** _pending cluster C_ — early signal: custody (B3✅) + immutable audit (B5✅)
  primitives already exist, which competitors lack.

## Two-recommendation draft (sharpened each phase)
- **REC-1 (strengthening):** "Compose + extract, then layer the moat." Assemble EXISTING TS primitives
  (`inferencePort`, `quotaTracker`, `vault/ZeroizingString`, `audit/MerkleChain`) + KAME's rotation brain
  (7-class classify + RPM-aware round-robin) + **extracted free-llm-gateway commodity** (per-key RPM/RPD/TPM/TPD
  tracker, smart-router alias/tier map, SSE passthrough, analytics, tool-call translation, dashboard subset)
  into a **Bun OpenAI-compatible gateway**. Seam: B2 shows we can rent LiteLLM OR own transport — **lean
  own-transport** (free-llm-gateway proves it; drops the Python dep; keeps stack-purity). Layer the 6 pillars
  (custody+zeroize / factsheet / immutable-audit / categorical-sup / agent-control-plane / free-only).
- **REC-2 (the honest alternative):** **"Fork free-llm-gateway (Python) wholesale + layer our IP."** + fastest
  to a running 24-provider gateway (it already works); − off-stack (Python vs our TS substrate), vibe-coded
  (trust/correctness risk), custody GAPS (resident decrypted dict, raw get_keys), harder to weld our TS
  factsheet/merkle/vault onto. (Idea A "Sculpt LiteLLM" demoted: B2 shows LiteLLM is rent-able transport, not
  the differentiator.) Atom verdicts favor REC-1 for our stack+pillars; REC-2 is the speed-over-purity fallback.

## ARCHITECTURE DECISION (2026-06-27) — "Own the brain, rent the transport, grow incrementally"
Grounded in 3 perplexity (fork-vs-rewrite-vs-wrap · own-transport-vs-rent-LiteLLM · MVP/YAGNI+language) + 2
gentleman-book (Hexagonal/Ports-Adapters · Plugins; plus the **"AI Orchestration Patterns"** chapter: "LLMs
are external infrastructure; domain stays pure; adapters live in infrastructure; never let the model make
architecture decisions") → 5 sequentialthinking. **→ Flag ADR-0004.**
- **Verdict:** build **REC-1, refined.** DOMAIN/APPLICATION (KAME rotation brain + single `classifyError` +
  `vault` custody + `MerkleChain` audit + Fact-Sheet/governance) = **ours, TS/Bun, stack-pure.** INFRASTRUCTURE
  **transport = RENT LiteLLM behind a swappable `InferencePort` adapter** — it absorbs the biggest solo-dev
  maintenance tax (24+ provider auth/drift/**tool-call formats**/streaming) that FLG had to hand-build
  (`format_translator`+`tool_call_translator` = that tax made visible). Python is contained to a **transport
  service boundary** (not codebase-polyglot), and is **REVERSIBLE** — the book's MySQL→PostgreSQL analogy: a
  later swap to own-adapters/Bun-native transport touches only the infra layer, never the domain.
- **Rejected:** FORK FLG wholesale (REC-2) — its security defects (raw keys in RAM, unlocked globals, mutable
  SQLite audit, TOCTOU) are disqualifying + off-stack Python. CLEAN-ROOM the good algorithms into TS
  **incrementally** (strangler-style behind the port); never fork.
- **Sequence (YAGNI):** rotation-only MVP (KeySelector+vault+1 LiteLLM adapter+Merkle, 2-3 free providers) →
  rate-tracker+pre-flight → penalty+queue → tool-translation → control-plane+analytics → TUI subset.
  Defer: oauth, benchmarks, combos-as-product, dashboard breadth, sticky (until multi-turn needs it).
- **Why it resolves the uncertainty:** captures REC-1's stack-purity + pillar-moat WITHOUT its feared cost
  (rebuilding transport) — rented away, reversibly; the only open call (own-transport later) is deferred behind
  a port = measure-first. Sources: P1 strangler/refactor-not-rewrite; P2 thin-brain-front-of-LiteLLM common +
  24-adapter tax is the dominant cost; P3 rotation-first MVP + TS-repo/LiteLLM-as-service; book: hexagonal =
  canonical + infra swaps are reversible.

## Per-atom evidence blocks
### Cluster C (2026-06-27) — coexistence / categorical-superiority / config + 3rd-4th prior art
- **C1 (factsheet/CI coexist) ✅:** repo ships the full gate — `factsheet/{deterministicGate,fullGate,pipeline,
  semanticConsensus,validateStage}.ts` + `layers/{tamperEvidence,executionGrounding,specProvenance,symbolVerify,
  mutation,roundTrip,testFirst,judge,confidence}.ts`. The gateway is an INFRASTRUCTURE adapter behind
  `InferencePort`; its claims flow @spec→@implemented through the SAME pipeline + CI-bot Layer-4 (CLAUDE.md §3).
  Gateway `MerkleChain` audit ≅ existing `layers/tamperEvidence.ts`. gentleman-book (AI-Orchestration-Patterns
  "Clean Architecture still applies; domain pure; AI adapters in infra"). ⇒ slots UNDER the gate, no parallel path.
- **C2 (categorical superiority) ✅:** `.facts` `# ash categorical superiority — e2e` (L749+) already encodes E2E
  facts for every named OpenClaw class — CVE-2026-44118 header-spoof (Ed25519 IdentityAnchor ignores caller
  `is-owner`, L740/753), TOCTOU symlink abort (L756-7), egress kill (L769), runaway soft-landing (L771-2),
  L7 egress/DNS-rebinding (L583/674). perplexity web+social confirms classes are REAL/current (Trend Micro
  "CISOs in a Pinch: A Security Analysis of OpenClaw"; securitysandman "Your AI Agent Is The Attacker"; Cisco
  flagged oh-my-opencode prompt injection Feb-2026). Gateway-specific ADDITION: a prompt-injectable agent must
  not be able to exfil a provider key ⇒ keys never reach agent (Pillar 2 vault/ZeroizingString + Pillar 4 gov) =
  already the S5 DONE-WHEN. Map class→pillar recorded in atom table.
- **C3 (config) ✅ refined:** perplexity confirms static-YAML pain is real AND LiteLLM-acknowledged (GH Discussion
  #1000 "YAML Config v2.0"; dev.to guide "docs failing a lot"): drift, hidden-deps (our F2 Redis = literal
  instance), env-interp precedence, no hot-reload, validation gaps, merge friction. Trend → programmatic/typed/
  API-driven composable config + runtime control plane = our Pillar-5 agent-drivable control-plane + typed TS
  config. **YAGNI-bound:** S0 keeps minimal static YAML (rented transport); composable/agent-drivable layer = S5.
- **3rd prior art — berry-13/key-cycle-proxy (WebFetch of repo):** **Rust** (87.6%), `round_robin_health_weighted`
  + model-based routing + `unhealthy_penalty`(5) + latency monitoring + exp backoff (50→2000ms) + per-key RPS(3)/
  global(50)/burst + Prometheus + `/health`. Keys in config.json/env, "redacted logging" but NO encryption,
  OpenAI-compatible only. ⇒ INDEPENDENT THIRD confirmation of the two-layer design (provider health-weight × key
  rotation + penalty + backoff) — but SAME moat gaps (no custody/encryption, no tamper-evident audit, no
  governance, not 25+ providers). Nothing new to extract; Rust+Prometheus = observability reference only.
- **4th prior art — Mirrowel:** same category (LLM key rotation/load-balancer, per-key cooldown/backoff);
  perplexity surfaced no custody/audit/governance specifics. Category-confirming; not worth a deeper dig unless a
  specific feature surfaces. **Net Cluster-C cross-check: the moat (custody / tamper-audit / governance / fact
  sheet) is unmet across the ENTIRE field (FLG, KAME, key-cycle-proxy, Mirrowel) — hardens ADR-0004.**

### Cluster A (2026-06-27)
- **A1 (TS/Bun):** `src/ash-core/inference/{inferencePort,liteLLMAdapter,quotaTracker,freeModelScore,freeOnlyGuard}.ts`,
  `vault/zeroizable-string.ts`, `audit/merkle-chain.ts`, `executor/*.ts` — entire substrate is TS. A polyglot
  gateway would fork maintenance; TS keeps one port/adapter model. VERDICT ✅.
- **A2 (host):** perplexity (web+social, 2026): OpenCode=flexible/model-agnostic/local, Crush=polished UX/MCP
  plugins, sentiment split; OpenCode RCE reports "tied to misconfig/insecure plugins." Local: `executor/openCodeAdapter.ts`,
  `openCodeServerAdapter.ts`, `opencodeClient.ts`, `writeOpencodeConfig.ts` already integrate OpenCode (TS).
  KEY: gateway exposes OpenAI-compat HTTP ⇒ any runtime can point at it ⇒ host choice is orthogonal to gateway
  lang. VERDICT 🔧 (keep OpenCode host; gateway TS regardless; ADR-0003 leans OpenCode).
- **A3 (Bun streaming):** Bun docs (github.com/oven-sh/bun docs/guides/http/sse.mdx): SSE via `ReadableStream`
  and async generator; `Response` accepts upstream `fetch().body` / any async iterable (proxy passthrough);
  `server.timeout(req,0)` for long streams; `cancel()` on client disconnect. VERDICT ✅.
- **A4 (latency):** perplexity forum synth — proxy adds tens→low-hundreds ms PER HOP, dominated by network
  topology; SSE passthrough (minimal buffering) preserves chunk arrival; colocate proxy w/ inference. Our case
  = single-user local-first ⇒ localhost hop ≈ sub-ms ⇒ negligible. ⚠️ TENSION: buffering (D3, for mid-stream
  retry) trades latency — resolve in cluster B/D (retry pre-first-chunk, passthrough after). VERDICT ✅(refined).

### Code-grounded head-start (recorded in cluster A; deepen in B)
- **B1:** `inference/inferencePort.ts:4` (`InferencePort.chat`), `executor/executorPort.ts:3` (`ExecutorAdapter`).
- **B3:** `vault/zeroizable-string.ts` `ZeroizingString` (3-pass random/inverted/zero erase, FinalizationRegistry).
- **B5:** `audit/merkle-chain.ts` `MerkleChain` (SHA-256(prev‖canonical-json(entry)), `verify()`, head in OS keychain).
- **B7:** `inference/quotaTracker.ts` — daily+minute, **synchronous check→increment = atomic, no mutex** (doc'd,
  concurrent-reserve test); `QuotaExceededError.resetTime`. File/Redis persistence = the open question.
- **D2:** `quotaTracker.ts` header states it is a clean-room of openrouter-mcp `free/quota.py` ⇒ porting
  openrouter-mcp logic into CanonClaw TS is already proven once.
