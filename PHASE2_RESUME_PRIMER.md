# PHASE 2 RESUME PRIMER — Agentic Fact Sheet (SP1) — leave-off 2026-06-19

> **Session checkpoint at 91% limit.** This is the authoritative resume point. Read this first, then
> the [Phase-2 plan](docs/superpowers/plans/2026-06-18-agentic-fact-sheet-phase2.md) + [spec](docs/superpowers/specs/2026-06-18-agentic-fact-sheet-phase2-design.md).
> Branch `feature/tier5-agent-integration`. Module `src/ash-core/factsheet/` (tests `tests/ash/factsheet/`).

## WHERE WE ARE (precise)

**SP1 Phase 1 (deterministic gate A–D): COMPLETE + opus-APPROVED + facts entered.** See
[`docs/SP1-AGENTIC-FACT-SHEET-BASELINE-REPORT.md`](docs/SP1-AGENTIC-FACT-SHEET-BASELINE-REPORT.md).

**SP1 Phase 2 (neural + tamper-evidence E–H): IN PROGRESS.** Module suite **77 pass / 0 fail**.
Subagent-driven, same cadence (impl → book+alignment review → fix → record §4 → commit). Done so far:

| P2 Task | Layer | Status | Commits |
|---|---|---|---|
| 1 | ports/types (LlmClient, Sampler, MutationRunner, GitProvenance) | ✅ done | `dabb6a5` |
| 2 | **F** confidence (ensemble disagreement, ADR-3) | ✅ done + reviewed APPROVE + §4 | `a52c71c`,`8b34b26` |
| 3 | **G1** mutation (DOD-3 hard gate, ADR-4) | ✅ done + reviewed APPROVE + §4 | `470910f`,`8fed23e` |
| 4 | **E** round-trip (advisory, ADR-2) | ✅ done + reviewed APPROVE + §4 | `356784b`,`68cc4fc` |
| 5 | **G2** judge jury (advisory, ADR-4) | ✅ done + reviewed APPROVE + §4 | `a380342`,`6de6a80` |
| **6** | **H** tamper-evidence (bot-signed, hash-bound) | ⚠️ **IMPLEMENTED, REVIEW PENDING** | `7df7208` |
| 7 | real adapters (OpenAI Sampler + Stryker MutationRunner) | ⬜ TODO | — |
| 8 | full-gate composition (A–H) + DOD-2/DOD-3 e2e | ⬜ TODO | — |

All implemented layers are **fail-closed + tool-failure-closed** (rubric item 6: adapter throw ⇒ abstain).
Alignment findings + the council ADRs (2/3/4) are in [`docs/claw-research/2026-06-18-FACT-SHEET-ALIGNMENT-AND-NOVELTY.md`](docs/claw-research/2026-06-18-FACT-SHEET-ALIGNMENT-AND-NOVELTY.md) §4/§6.

## RESUME — exact next steps

1. **Review Layer H** (Task 6, commit `7df7208`): generate review package
   `bash <skill>/scripts/review-package e669a27 7df7208`; dispatch a fail-closed reviewer (sonnet) +
   book consult. Verify: no-git⇒needs-human-review; hash mismatch⇒fail; `facts-bot[bot]`⇒pass;
   `local-promote`⇒needs-human-review; unknown identity⇒fail; git-throw⇒needs-human-review. Record §4
   (Layer H entry) + ledger; fix Importants if any.
2. **Task 7 — real adapters** (`docs/.../phase2.md` Task 7): `makeOpenAiSampler(fetchFn,…)` +
   `makeStrykerMutationRunner(run)`; injected `fetchFn`/`run` so tests use fakes/fixtures (NO real
   network/Stryker in unit tests). Fail-closed parsing: non-200/garbage ⇒ empty/zero (caller abstains/fails,
   never fabricated agreement). Add dev-dep `@stryker-mutator/core`. NO key literal in code.
3. **Task 8 — full-gate composition**: `ALL_LAYERS=[A,B,C,D,roundTrip(E),confidence(F),mutation(G1),judge(G2),tamperEvidence(H)]`;
   `runFullGate`; barrel export. E2E tests: **DOD-3** (mutation killed=0 ⇒ overall `fail`); **DOD-2**
   (high sampler disagreement ⇒ overall `needs-human-review`); advisory E/G2 fail while required pass ⇒ overall `pass`.
4. **Per-layer closeout**: tick FS-E/F/G/H in [`docs/CANONCLAW_MASTER_TIMELINE.md`](docs/CANONCLAW_MASTER_TIMELINE.md);
   stage+promote the E/F/G/H facts (`bun run facts:stage/promote`, bound to the Phase-2 spec + tests).
5. **THEN run the MASTER REVIEW PHASE** (verbatim spec below) — the capstone, after ALL spec phases complete.

## Working notes (don't relearn)
- tdd-guard strict: run tests via `bun run tdd-guard:report <path>` (NOT bare `bun test`) so the guard sees RED→GREEN; else impl writes are blocked.
- Subagent-driven: fresh impl subagent (sonnet; haiku for tiny transcription fixes) + independent fail-closed reviewer per task; brief via `scripts/task-brief PLAN N`; review pkg via `scripts/review-package BASE HEAD`. Ledger: `.git/sdd/progress.md`.
- Council-as-arbiter: for any decision, 3 Perplexity calls + Gentleman book; record the ADR in §6.
- Pre-existing Tier-5 tooling gaps (non-blocking): `facts:sync` + `scripts/recompute_facts_baselines.ts` missing scripts (warn on promote/commit).
- Constraints: no key/token in tracked files; FREE models only; no KAME/`*.py` edits; no `git push` w/o auth; no `git add -A`; `Co-Authored-By: Claude Opus 4.8`.

---

## THE ENTIRE GOAL (verbatim — do not lose)

**Operative goal (current /goal):** *"Total spec completion with intelligent tool usage and markdown
document updates."* Build SP1 to full spec (layers A–H, fail-closed, spec-faithful, research-aligned,
each conforming to the alignment rubric §1/§5/item-6, novelty recorded, independent review APPROVE,
DOD-1/2/3 satisfied, facts entered), THEN execute the master review phase below.

**MASTER REVIEW PHASE — the user's directive, verbatim (MUST run after all spec phases complete):**

> Use perplexity+gentlemans book+sequentialthinking+any and all available mcp and plugin skills to
> ensure a tight review loop. when reviewing tasks for completion, and ensure chapter alignment and
> research (arxiv) alignment (focus at least one call on ensuring you understand how to turn arxiv
> paper research into proper code adn integrate, similar to teh PaperCoder arxiv paepr/repo) as the
> arbiter for any decisions you need me to make and to ensure port construction has been done
> correctly. use calls to receieve bleeding edge research, verify its architecturally applicable
> (book), and ensure you understand how to turn that research into preorply integrated code with spec
> adherence. use context7 and the rust mcps as needed for code analyis and documetnation reference as
> well. all mcp tools avasilable should be used in the master audit loop of phase two,
> sequentialthinking loop should be intergrated seamlessly as an ideally placed step somehwer with the
> perplexity research of improtant details and gentlemans book mcp calls along with and code mcps.
> sequential thinking can be used in tandem with verifcation verfore completion logic and all
> aviaalble tools to create a robust thought loop for auditing using mcp srver tools. execute this as
> the master review phase after all spec phases are compleeted and do not forget any details or steps,
> all tool calls must be used and this must be tought out by opus really hard-- this must be novel and
> high quality and I have given opus the tools needded to ensure that.

### Master-review-phase execution checklist (derived from the verbatim directive — do ALL)
1. **`sequentialthinking` MCP** drives the audit as a structured thought loop, integrated with
   `superpowers:verification-before-completion` — one ideally-placed step that plans + sequences the audit.
2. **Perplexity** — multiple calls for bleeding-edge research on each layer's technique + spec details;
   **at least one call** specifically on **turning arXiv research into properly-integrated code (PaperCoder
   pattern — arXiv "PaperCoder")** to verify our ports/layers correctly realize the cited papers.
3. **Gentleman book** — per-section chapter-alignment: verify each layer/port is architecturally applicable
   (Clean-Arch / ports-adapters / Sacred Principle).
4. **arXiv alignment** — verify each layer faithfully implements its cited paper (IdentityChain/E,
   ESE 2603.27098/F, SWE-Mutation+2506.09443/G, ReqToCode/A, CodeHalu/C, GSAR 2604.23366/D, Krausz+Evidence-Chain/H).
5. **context7** + **rust MCPs** (`rust-analyzer`, `rust-mcp`) + **narsil** — code analysis, docs reference,
   code-graph/security/type checks on the assembled module + verify **port construction is correct**.
6. **Spec-adherence review** — every layer matches the design spec §3/§4 contract; every ADR honored.
7. **verification-before-completion** — fresh evidence: full suite green, mutation spot-checks on the new
   fail-closed paths, DOD-1/2/3 proven, no flaky/bogus tests.
8. Output a novel, high-quality master audit report; record in docs; APPROVE/REJECT. **All available tool
   classes must be exercised.** Opus must think hard; this is the differentiating capstone.

**DONE (whole goal):** all of A–H green + spec-faithful + facts entered + the master review phase
APPROVES with the full tool-rich audit recorded. Then SP2 (Inference Gateway) → SP3 (Free-Offload) → SP4 (Go/Bubbletea TUI) per the master timeline.
