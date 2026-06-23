# CanonClaw — PROJECT OVERVIEW + DUAL VALIDATION (architectural + syntactic)

> **2026-06-22.** Operator-directed: sequentialthinking (×3) + Perplexity grounding + gentleman-book alignment to
> validate that what CanonClaw has built / is building is **architecturally AND syntactically** sound. Evidence-first;
> all verdicts backed by a tool run. Naming sibling of the `2026-06-22-TDD-GUARD-*` ledgers.

---

## 1. Architecture map (as actually present in `src/ash-core/`)

CanonClaw is Clean-Architecture-layered (locked per CLAUDE.md §0). Verified against the real tree:

| Layer | Responsibility | Real files (recon'd this pass) |
|---|---|---|
| **DOMAIN** (pure, deterministic) | The **Agentic Fact Sheet** — the un-fakeable validator. spec↔code↔test provenance + 8 anti-hallucination layers A–H | `factsheet/`: `deterministicGate.ts`, `fullGate.ts`, `pipeline.ts`, `layers/`, `semanticConsensus.ts`, `validateStage.ts`, `types.ts` |
| **APPLICATION** (orchestrates) | Plan-and-Execute loop; paid strong model orchestrates, free executors implement bounded TDD tasks | `orchestration/`, `executor/` |
| **INFRASTRUCTURE** (swappable, behind ports) | Free inference + the deterministic **TDD-corralling** PreToolUse adapter | `inference/`: `inferencePort.ts`, `liteLLMAdapter.ts`, `freeModelScore.ts`, `freeOnlyGuard.ts`, `quotaTracker.ts`; `scripts/lib/tdd*.ts` (the corralling layer) |

**Sacred principle:** LLMs interpret/orchestrate; the deterministic Fact Sheet validates. The TDD-guard verdict lives
in the deterministic domain (`tddRules`), the hook is the infrastructure adapter — the model never decides the block.

## 2. ARCHITECTURAL validation → **VALIDATED** (both independent sources concur)

- **gentleman-book (clean-architecture + AI-orchestration-patterns) — near-verbatim match:**
  - *AI Orchestration Patterns, "The Path Forward":* **"Clean Architecture still applies. LLMs are external
    infrastructure. Your domain must be pure, your application layer orchestrates, and AI adapters live in
    infrastructure. Never let the model make [the decision]."** → exactly CanonClaw's DOMAIN/APPLICATION/INFRASTRUCTURE
    split and the deterministic-verdict choice.
  - *Ch11 "Long-Term Maintenance":* "switch the database … mainly affects the infrastructure layer; the domain
    [is untouched]." → validates the §0 pivot **"free inference demoted to a swappable port."**
  - *Ch8:* "business-rule validation belongs in the domain"; "information flows from the core outward, respecting the
    domain's authority." → the Fact Sheet as authoritative domain validator is textbook-correct.
- **Perplexity (2026 agentic-SE literature) — confirms the separation + the hardening is SOTA:**
  - "Yes … LLMs as interpretive/planning agents, deterministic layers for verification and invariants … the literature
    consistently supports multi-layer validation, cross-agent verification, and clear separation between domain logic
    and AI components." (cites arXiv 2601.09822, SALLMA SATrends_2025, arXiv 2408.02479.)
  - The hardening it lists as state-of-the-art — **multi-layer validation, fail-closed, over-block-not-under-block,
    mutation testing, cryptographic provenance, human-in-the-loop for ambiguity** — **already exists** in the Fact
    Sheet (8 layers A–H, G1 mutation, H tamper-evidence, `needs-human-review` escalation). Strong confirmation, not new work.

## 3. SYNTACTIC validation → **CLEAN (for the active layer)**

Evidence (run this pass):
- **TDD-guard layer type-check:** project `tsc --noEmit` → **0 errors mentioning `scripts/lib/tdd*` or
  `tests/scripts/tdd*`** (our files are type-clean).
- **Tests:** `bun test` the 5 TDD units → **28 pass / 0 fail**. Import smoke: Zod schema parses, `toPermissionDecision`
  type-narrows (`needs-human-review`→`ask`).
- **Flag (out-of-scope):** the project-wide `tsc` reports **2 pre-existing error lines elsewhere** (NOT in the
  TDD-guard layer, NOT in `factsheet/`/`inference/` from this work) — a separate housekeeping item, not this arc's.

## 4. HONEST GAP — architecture sound, but one adapter is not yet sound

The architecture validates, the active code is syntactically clean — **but the zero-trust review proved the TDD-corralling
*adapter* (the test-counter) is not yet behaviorally sound:** C1 (confirmed false-ALLOW: `test.failing`/variants counted 0)
and C2 (fail-open on `maxBuffer` overflow). This is an **instance-level correctness bug in one infrastructure adapter, not
an architectural flaw.** The C1 fix is **designed + empirically verified** (single `sg scan` YAML regex-callee rule,
14/14 corpus — see ZEROTRUST-REVIEW-LEDGER §7), **pending RED-first implementation**. Net: *architecturally validated,
syntactically clean, one corralling adapter has a known-and-now-solved soundness bug awaiting build.*

## 5. Two NEW forward callouts from this validation (minor; not yet in our docs)

1. **Version-pin the AST patterns + a drift-check (Perplexity).** ast-grep grammar evolution could change match behavior
   across versions; we pin `ast-grep 0.43.0`, but the counter's test suite should include a canary that fails if a future
   ast-grep changes the test-call match set — so a silent grammar drift can't become a silent undercount.
2. **Optional fast-path before the full 8-layer gate (Perplexity, latency).** A cheap sanity pre-filter for the common
   case, reserving the heavy layers (mutation G1) for high-risk edits. Forward-looking optimization, not urgent.

## 6. NET VERDICT

**Architecture: VALIDATED** (gentleman-book verbatim + 2026 Perplexity lit). **Syntax: CLEAN** for the active layer
(0 tsc errors on our files, 28/0). **Behavioral soundness of the TDD-corralling adapter: NOT YET** (C1/C2 — fix designed
+ verified, build pending). The deterministic-domain / LLM-as-infrastructure separation is the correct, literature-backed
design; the remaining work is to land the verified C1/C2/I2 fixes (RED-first) so the corralling adapter matches the
soundness the architecture promises. No code edited this pass — overview/validation only.

**Tools run (agentic):** `tsc --noEmit`, `bun test`, import smoke, `gentleman-book search_book`, `perplexity_ask`,
`sequentialthinking ×3`. Recon: `src/ash-core/` tree.
