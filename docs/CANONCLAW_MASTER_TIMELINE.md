# CanonClaw — Master Timeline & Definition-of-Done Ledger

> **Status:** CHECKPOINT v1 · 2026-06-18 · author session: Claude Opus 4.8
> **What this is:** the single hyper-granular checklist that defines "everything done" for the
> CanonClaw vision after the 2026-06-18 strategic pivot. Structured like a `.facts` ledger:
> every line is a verifiable claim with a stable ID and a checkbox. This file is the
> **research-preserving checkpoint** so that building the crown-jewel Fact Sheet does not lose
> the design findings for the other three sub-systems.
>
> **Research foundation:** [`docs/claw-research/2026-06-18-AGENTIC-HARNESS-RESEARCH-DOSSIER.md`](claw-research/2026-06-18-AGENTIC-HARNESS-RESEARCH-DOSSIER.md)
> (13 Perplexity passes + Gentleman book + 4 repo READMEs, fully cited).
>
> **This is NOT `.facts`.** It is a planning ledger. Real `.facts` claims are authored per
> sub-project via `bun run facts:stage/promote` once each sub-project's spec→plan cycle begins.
> Checkbox legend: `[ ]` todo · `[~]` in progress · `[x]` done+verified · `[!]` blocked/needs decision.

---

## 0. North Star

> An intelligent **paid Claude Code** (and, opportunistically, **free Codex**) orchestrator
> commands **free implementer agents** that draw maximum free inference across 20+ API keys —
> and **every line they write is bound to a spec decision and a meaningful, mutation-proven
> test in the Agentic Fact Sheet, so hallucinated or spec-divergent code is impossible to merge
> without the system knowing it hallucinated.** Free where possible, frontier where it must be,
> provenance always.

**The product is the Agentic Fact Sheet.** Free inference is a hard-required utility. The
harness is the long-game vehicle. The rotor is a commodity (LiteLLM).

---

## 1. Architecture (locked — Clean Architecture, per Gentleman book §AI-Orchestration)

```
┌─ DOMAIN (pure, no AI deps) ──────────────────────────────────────────────┐
│  THE AGENTIC FACT SHEET                                                    │
│   provenance graph: spec-decision → code → meaningful(mutation-proven) test│
│   un-fakeable merge gate · confidence/abstention annotation                │
│   8 anti-hallucination layers A–H (see §5)                                 │
├─ APPLICATION (orchestration) ────────────────────────────────────────────┤
│  Plan-and-Execute loop (prompt-injection-resistant: fixed plan ⇏ new acts) │
│   Claude Code (paid PLANNER/REVIEWER) writes failing test + spec           │
│    → bounded task → free EXECUTOR (headless) → Fact-Sheet gate → review     │
│   free Codex = secondary planner/executor (sparingly; burns limits fast)   │
├─ INFRASTRUCTURE (swappable adapters behind PORTS) ───────────────────────┤
│  ▸ LiteLLM proxy ← 20+ free keys, native rotate/cooldown/fallback, /ui     │
│  ▸ LM Studio (3070 Ti, 8GB) ← util/mechanical only                         │
│  ▸ Executor adapter ← Codex | OpenCode | A0 | (later) custom Go-TUI         │
└──────────────────────────────────────────────────────────────────────────┘
```

**Sacred Principle (the whole design in one line):** *LLMs interpret and orchestrate; the
Fact Sheet (domain) validates and executes the gate.* No agent claim is trusted; only the
ledger's mechanical + signed verification is.

---

## 2. The four sub-projects & build order

| # | Sub-project | Role | Order | Own spec→plan cycle |
|---|---|---|---|---|
| **SP1** | **Agentic Fact Sheet** | DOMAIN — the IP | **FIRST** | yes |
| SP2 | Inference Gateway (LiteLLM) | INFRA utility | 2nd | yes |
| SP3 | Free-Offload Orchestration | APPLICATION spine | 3rd (needs SP1+SP2) | yes |
| SP4 | Custom TUI Harness (Go/Bubbletea) | the vehicle | 4th (long game) | yes |

Each sub-project is its own `brainstorm → spec → plan → TDD implement → review` cycle.
**SP1 is the user's chosen first build and is specced in full granularity below (§4–§5).**
SP2–SP4 carry full research findings (§6–§8) but defer granular task breakdown to their cycles.

---

## 3. DEFINITION OF DONE — top-level gate (the master checklist)

CanonClaw is "done as envisioned" only when ALL of these hold:

- [ ] **DOD-1** SP1 Fact Sheet: an `@implemented` claim is impossible to fake (bot-identity
      signed) AND impossible to silently mis-implement (layers A–H all green for the claim).
- [ ] **DOD-2** SP1: when an implementer is uncertain, the ledger records an explicit
      `needs-human-review`/abstain state rather than a false `@implemented` ("knows it hallucinated").
- [ ] **DOD-3** SP1: every fact's test is **mutation-proven** (kills ≥1 injected mutant) — no
      trivial/tautological/over-fit test can satisfy a claim.
- [ ] **DOD-4** SP2: one LiteLLM endpoint serves all 20+ keys; dashboard shows live keys +
      active model; a dead key cools down and traffic fails over automatically.
- [ ] **DOD-5** SP3: Claude (paid) orchestrates a real feature end-to-end where ≥1 bounded
      implementation task is done by a FREE executor and passes the Fact-Sheet gate, with zero
      hallucinated symbols reaching commit.
- [ ] **DOD-6** SP3: a fleet run spreads bounded tasks across ≥2 distinct free provider:model
      identities (all key pools exercised) without manual key juggling.
- [ ] **DOD-7** SP4: a custom Go/Bubbletea TUI drives the same loop against the same proxy +
      Fact Sheet, visibly showing which model/agent is working — "Claude Code capability, free."
- [ ] **DOD-8** Independent subagent review APPROVES the assembled system (AGENTIC_CONTRACT §5)
      + `superpowers:verification-before-completion` passes.
- [ ] **DOD-9** Constraints held throughout: no key/token in any tracked file; no paid model
      pinned in a free pool; no KAME/Python edits; tdd-guard strict; no unauthorized push.

---

## 4. SP1 — AGENTIC FACT SHEET — granular build ledger (FIRST)

> **✅ PHASE 1 COMPLETE (2026-06-18) — deterministic gate (layers A–D).** Independent opus
> whole-branch review = **APPROVE**. 35/35 tests, DOD-1 (hallucinated-symbol rejection) proven
> end-to-end, mutation-verified, not flaky/bogus. Code: `src/ash-core/factsheet/`. Full human-readable
> write-up + resume point: [`docs/SP1-AGENTIC-FACT-SHEET-BASELINE-REPORT.md`](SP1-AGENTIC-FACT-SHEET-BASELINE-REPORT.md).
> **Phase 2 = layers E/F/G/H** (round-trip, confidence/abstention, judge+mutation, tamper-evidence) —
> own spec→plan→TDD cycle; needs an `LlmClient` (SP2 proxy) + Stryker + the Tier-5 CI bot.
> Done so far: FS-0.*, FS-A.2/A.3, FS-B.1/B.2, FS-C.1/C.2, FS-D.1/D.4 + the tsc adapter + composition
> + **facts entered** (`fs-gate-failclosed`, `fs-layer-a/b/c/d` promoted `@implemented` in `.facts`, commit `d4e8a8e`).
> **✅ PHASE 2 COMPLETE (2026-06-19) — layers E/F/G/H + adapters + full-gate composition + DOD-1/2/3 e2e.**
> Every layer reviewed-APPROVED, fail-closed + tool-failure-closed; the aggregation kernel was opus-verified
> after a dual-`"G"` collision bug was caught + fixed (positional correlation). All 11 fact-sheet facts
> `@implemented` (`fs-layer-a..h`, `fs-gate-failclosed`, `fs-full-gate`). Council ADRs 2/3/4 in the alignment
> ledger §6. **SP1 SPEC IMPLEMENTATION COMPLETE — A through H.**
> Remaining (NOT spec-blocking): FS-A.1 (OpenSpec wiring), FS-D.2/D.3 (slopsquat/RAG), the 2 adapter
> integration follow-ups (Stryker JSON-file read + OpenAI `model` field — need real Stryker + endpoint),
> and the **MASTER REVIEW PHASE** (tool-rich audit; `PHASE2_RESUME_PRIMER.md`).
> (Pre-existing Tier-5 tooling gaps surfaced: `facts:sync` + `scripts/recompute_facts_baselines.ts` are missing
> scripts — non-blocking warnings on promote/commit; the facts-baseline-doc sync is a separate Tier-5 chore.)

> Goal: the most advanced anti-hallucination provenance workflow, fusing av/facts + OpenSpec +
> TDD-Guard and adding the missing layers D/E/F/G so "@implemented can't lie OR silently diverge."
> Built test-first (TDD Guard strict), Claude-driven (no free-inference dependency for SP1 itself).

### SP1.0 — Foundation & decisions
- [ ] **FS-0.1** Decide the ledger substrate: extend existing CanonClaw `.facts` (Markdown+YAML +
      Tier-5 evidence blocks) vs port to a Go/Rust engine for speed. **Recommendation:** start by
      *extending* `.facts` (reuse Tier-5 gate); port hot paths to Go later if profiling demands.
- [ ] **FS-0.2** Lock the extended record schema (from Dossier §6): add `confidence_score`,
      `mutation_score`, `consistency_score`, `symbol_verified`, `spec_ref`, `signer_id` to the
      evidence block. Author as a spec, NOT a hand-edit of `.facts`.
- [ ] **FS-0.3** Decide language for the NEW verifier layers: TS (in-repo, bun:test gate) for
      D/E/F/G glue; call rust-analyzer/narsil/context7 MCPs for symbol truth. Confirm `tsc`,
      `go vet`, `rust-analyzer` available on WSL.
- [ ] **FS-0.4** Map each layer to an existing asset vs new build (see §5 table).

### SP1.A — Spec provenance (have; harden)
- [ ] **FS-A.1** Wire OpenSpec opsx so every capability's `--spec` back-ref lands in the staged
      fact (CanonClaw §13 already mandates this) — verify the link survives promote.
- [ ] **FS-A.2** Add a build/gate check: a fact tagged `@implemented` MUST carry a resolvable
      `spec_ref` to an `openspec/specs/**` clause (ReqToCode "Traceable" semantics — orphan code fails).
- [ ] **FS-A.3** Test (red→green): a fact with no/dangling `spec_ref` is rejected by the gate.

### SP1.B — Test-first enforcement (have; confirm)
- [ ] **FS-B.1** Confirm TDD Guard strict (`guardEnabled:true`) blocks impl-before-failing-test
      for SP1's own code (dogfood). Resolve the bun:test→tdd-guard reporter shim if still open.
- [ ] **FS-B.2** Test: writing impl before a red test is blocked; over-impl beyond the test is blocked.

### SP1.C — Execution grounding (have; this is the strongest layer)
- [ ] **FS-C.1** Confirm every command-backed fact runs its shell cmd (exit 0 ⟺ true) in the gate.
- [ ] **FS-C.2** Add: a fact's `command` MUST point at an existing file/symbol (no dangling cmd) —
      already a Tier-5 success metric; assert it in the gate.

### SP1.D — Symbol / API verification (NEW — kills invented identifiers)
- [ ] **FS-D.1** Build `verifySymbols(diff)`: parse changed files' AST; for each external symbol
      (import/call/type), resolve against the real type system — `tsc --noEmit` (TS),
      `go vet`/`go build` (Go), `rust-analyzer` diagnostics (Rust).
- [ ] **FS-D.2** Add package-existence / **slopsquatting** check: every imported package resolves
      in the lockfile/registry; flag near-miss names.
- [ ] **FS-D.3** RAG pre-accept: before a fact goes `@implemented`, confirm any new external API
      signature against real docs via **context7** / **docs-rs** / **narsil** MCP.
- [ ] **FS-D.4** Test (red→green): a diff calling a non-existent function/import is rejected with
      a precise "symbol X not found" reason.

### SP1.E — Self-consistency / round-trip (NEW — catches spec↔impl divergence)
- [ ] **FS-E.1** Build round-trip check (IdentityChain-style): NL spec → impl exists → generate
      NL summary of impl → compare to spec (Test-Output-Match). Low match ⇒ flag divergence.
- [ ] **FS-E.2** Add metamorphic-relation hooks where invariants are declarable (e.g. idempotence,
      ordering) — output must obey the relation under input transforms.
- [ ] **FS-E.3** Record `consistency_score` on the fact; below threshold → `needs-human-review`.
- [x] **FS-E.4** Test: an impl that passes its own narrow test but contradicts the spec summary
      is flagged (not silently `@implemented`). *(2026-07-12: roundTrip.test.ts — low match ⇒ needs-human-review)*

### SP1.F — Confidence / abstention (NEW — "the model knows it hallucinated")
- [ ] **FS-F.1** Capture per-implementation uncertainty signals available from the executor:
      token-logprob entropy (top<10 suffices per arXiv:2509.04492) and/or ensemble disagreement
      (2 samples) and/or semantic-entropy proxy.
- [ ] **FS-F.2** Calibrate a threshold τ on a held-out set; map signals → calibrated `confidence_score`.
- [ ] **FS-F.3** Gate policy: `confidence ≥ τ` AND layers A–E,G green → eligible `@implemented`;
      else → `needs-human-review` (abstain), surfaced to the orchestrator.
- [x] **FS-F.4** Test: a low-confidence generation is routed to abstain, never auto-promoted. *(2026-07-12: confidence.test.ts — high disagreement ⇒ needs-human-review)*

### SP1.G — LLM-as-judge jury + mutation testing (upgrade test-quality-lint)
- [ ] **FS-G.1** Add **mutation testing**: a fact's test must kill ≥1 injected mutant. Tooling per
      lang: Stryker (TS), go-mutesting (Go), cargo-mutants (Rust). Record `mutation_score`.
      *(2026-07-13: Stryker(TS) adapter v2 REAL + live-smoked — conf-file invocation, schema-walk
      report parse, real run parsed 45/61 killed; fact `fact-sheet-stryker-adapter-v2` @implemented.
      Checkbox stays open: gate wiring into promote path, `mutation_score` recording, and go/rust
      tooling not built.)*
- [ ] **FS-G.2** Cross-model judge (rubric-based, ≥2 models): (a) is the test meaningful/non-
      tautological? (b) does impl satisfy the requirement? (c) is the test over-fit? Mitigate judge
      bias via jury + require evidence (test output) not vibes.
- [ ] **FS-G.3** Integrate PGS-style property generation where feasible (Generator/Tester loop).
- [x] **FS-G.4** Test: a trivially-passing/over-fit test fails the gate even though `bun test` is green. *(2026-07-12: mutation.test.ts — 0 mutants killed ⇒ fail, DOD-3)*

### SP1.H — Tamper-evident provenance (have via Tier 5; integrate)
- [ ] **FS-H.1** Confirm only the CI bot identity (`facts-bot[bot]`) can write canonical
      `@implemented` on protected branch (Tier-5 Layer 4).
- [ ] **FS-H.2** Bind each `@implemented` evidence block to `impl_hash` + `test_hash` at the
      claimed commit; chain to prior record (hash-chain / git-provenance).
- [x] **FS-H.3** Test: a locally-promoted fact (non-bot signer) is NOT trusted by the merge gate. *(2026-07-12: tamperEvidence.test.ts — local-promote ⇒ needs-human-review; unknown signer ⇒ fail)*

### SP1.Z — SP1 done-gate
- [ ] **FS-Z.1** All layers A–H pass for a real sample feature, test-first, gated, reviewed.
- [ ] **FS-Z.2** Independent subagent review APPROVES SP1. `verification-before-completion` green.
- [ ] **FS-Z.3** DOD-1, DOD-2, DOD-3 satisfied with evidence.

---

## 5. SP1 layer → asset map (quick reference)

| Layer | Have? | New build | MCP/tool leverage |
|---|---|---|---|
| A spec provenance | ✅ OpenSpec | gate check for `spec_ref` | opsx |
| B test-first | ✅ TDD Guard | dogfood + shim | tdd-guard |
| C execution grounding | ✅ facts cmds | dangling-cmd assert | @avcodes/facts |
| D symbol/API verify | ⚠️ | `verifySymbols` + RAG | rust-analyzer, narsil, context7, docs-rs |
| E round-trip consistency | ⚠️ | IdentityChain harness | LLM via proxy |
| F confidence/abstention | ⚠️ | UQ signals + τ gate | executor logprobs |
| G judge + mutation | ⚠️ partial | mutation + jury | Stryker/go-mutesting/cargo-mutants |
| H tamper-evidence | ✅ Tier 5 | bind hash + chain | facts-bot[bot], git |

---

## 6. SP2 — Inference Gateway — findings + checklist

> **▶ BUILD CYCLE STARTED 2026-06-19 — spec written, source-audited, hardened, OpenSpec+.facts-bound.**
> Realized as the **KAME-Rotor Verified Free-Inference Integration**: the *existing, already-gate-built*
> A0+KAME deployment + a Bun `/recommend` preset/health layer — **NOT a fresh standalone LiteLLM proxy**
> (that re-platform is deferred; KAME ≡ a LiteLLM-Router subset, and the A0+KAME path already exists on
> `a0/impl`, TDD-built by free agents). Honest divergence from the original IG-1/IG-4 framing: a fresh
> proxy + `/ui` dashboard are **SUPERSEDED for this cycle** by the Bun health service (revisit for SP4).
> Nature = verify + harden + integrate, not greenfield. Artifacts: design
> `docs/superpowers/specs/2026-06-19-kame-rotor-verified-integration-design.md`; OpenSpec
> `openspec/changes/kame-rotor-verified-integration/` (validated `--strict`); plan
> `docs/superpowers/plans/2026-06-19-kame-rotor-verified-integration.md`; goal/resume
> `KAME_INTEGRATION_RESUME.md`. 11 `ki-*` facts (staged at impl-start, after `a0/impl` lands on-branch).
> Five fail-closed gaps to harden: probeGen try/catch + AbortSignal; util-model liveness; single-pool
> fleet flag; evidence-carrying health `kind`.
>
> **▶ HARDENING COMPLETE + INDEPENDENT REVIEW APPROVE (2026-06-19).** a0/impl merged (`066e097`); all 5
> capabilities hardened RED→GREEN under strict TDD; **11/11 `ki-*` facts @implemented**; suite 234 pass /
> 2 known-live-docker fail; security clean; opus review APPROVE (5/5 fail-closed mutants killed, refactor
> behavior-preserving, facts honest, leak-clean). Commits `ac9b22f`→`ea20eef`.
>
> **▶ ANTI-HALLUCINATION CHAIN CLOSED + LIVE-VERIFIED (2026-06-19, `798e9d7`).** The §8 e2e sub-clause (b)
> blocker — the host gate was decoupled from A0's output — is FIXED (`ki-gate-tree-coupling`, **14/14
> `ki-*` facts**). Root cause: `runHostGate` ran `bun test` with no `cwd`, testing the controller repo
> instead of the A0 git-worktree it writes into. Fix: gate runs in the project's bind-mounted worktree
> (per-preset). **Live-proven:** (1) coupling — worktree-FAILS/live-PASSES drives gate `ok:false`;
> (2) full A0 chain — free `gpt-oss-120b:free` implemented in the worktree, gate GREEN, mutation reverting
> A0's impl → RED. **Review wave APPROVE** (Perplexity research + Gentleman-book hexagonal council + tsc/narsil).
> **REMAINING for "verified":** the ≥2-pool fleet *spread* still gates against config-only preset dirs —
> make each preset a code-bearing worktree so fleet jobs gate against their own tree; A0 token rotation
> (runbook ready; user-executed with A0 restart). Then SP2 "verified" + `/opsx:archive`.

- [ ] **IG-1** Stand up LiteLLM proxy; model_list = each of the 20+ keys as a deployment under
      logical `model_name`s (e.g. `free-coder`, `free-util`).
- [ ] **IG-2** Configure `cooldown_time`, `allowed_fails`, `num_retries`, cross-provider `fallbacks`.
- [ ] **IG-3** Free-only guard: assert no paid model id is reachable through a "free" model_name.
- [ ] **IG-4** Expose `/ui` dashboard (live keys + active model) — satisfies the visibility ask.
- [ ] **IG-5** Health/recommend surface (reuse existing `/recommend` semantics or LiteLLM-native).
- [ ] **IG-6** Reconcile with KAME: KAME stays reference-only; capacity-aware pick is optional polish.
- Findings: Dossier §1, §2. KAME ≡ LiteLLM subset; ~32k ctx wall; verify live rate limits before pinning.

## 7. SP3 — Free-Offload Orchestration — findings + checklist (needs SP1+SP2)

- [ ] **FO-1** `claude -p … --output-format json --max-turns N` headless dispatch wrapper.
- [ ] **FO-2** Executor adapters behind a port: Codex (`codex exec`, bounded/sparingly),
      OpenCode→proxy (pure code-gen across pool), A0 (legacy). Router picks per task class.
- [ ] **FO-3** Task-chunker: keep each delegated task under the ~32k effective-context wall.
- [ ] **FO-4** Spine: failing test (Claude) → dispatch → diff → **Fact-Sheet gate (SP1)** → review → commit.
- [ ] **FO-5** Fleet spread across ≥2 free provider:model identities (DOD-6).
- [ ] **FO-6** Token-budget instrumentation: measure paid burn saved; confirm offload pays for itself.
- Findings: Dossier §4. Codex free = frontier/low-halluc but burns limits fast (~10k TPM, unofficial
  ~10k req/mo); free open-weight = scalable but must be gated hard. Code-Execution pattern for token cuts.

## 8. SP4 — Custom TUI Harness (Go + Bubbletea) — findings + checklist (long game)

- [ ] **HX-1** Core agentic loop: perceive→plan→tool-use→observe; context compaction; permission layer.
- [ ] **HX-2** Bubbletea TUI: streaming output pane, diff review, model/agent indicator, key-pool view.
- [ ] **HX-3** Single gateway = LiteLLM proxy (SP2); Fact-Sheet domain (SP1) as the gate.
- [ ] **HX-4** Clean-room reference Claude-Code + OpenClaw (rights granted) for loop + tool design.
- [ ] **HX-5** Hard parts checklist: streaming/backpressure, sandboxed reversible tool exec, diff UX.
- Findings: Dossier §5. Go/Bubbletea chosen for Go background + installed bubbletea MCP skill +
  static-binary velocity. "Claude Code capability at a fraction of the price."

---

## 9. Cross-cutting constraints (carry into every sub-project)

- No API key / X-API-KEY token in any tracked file (live values in `~/.a0_api_key`, `.env`, chmod 600).
- FREE models only in free pools — never pin a paid model id.
- No edits to the KAME Python plugin (`api_rotation_by_kame/**`, any `*.py`) — reference-only.
- TDD Guard strict (`guardEnabled:true`); failing-test-first always; no `--no-verify`.
- `.facts` only via `facts:stage/promote/demote` — never hand-edit. OpenSpec for the spec layer.
- No `git push` without explicit user authorization. No `git add -A`. Co-Authored-By: Claude Opus 4.8.
- Rotate the leaked A0 `X-API-KEY` (compromised via chat history) — open USER action.

---

## 10. Open decisions (need a call before/early in SP1)

- [ ] **OD-1** Ledger substrate: extend `.facts` now vs port to Go/Rust now. (Rec: extend now.)
- [ ] **OD-2** First free EXECUTOR for SP3: OpenCode→proxy (free, gated hard) vs free Codex
      (frontier, limit-hungry). (Rec: OpenCode→proxy for pure code-gen; Codex sparingly for agentic.)
- [ ] **OD-3** Does SP1 reuse the existing Tier-5 `feature/tier5-agent-integration` branch + gate,
      or start a fresh `feature/agentic-fact-sheet` epic? (Rec: extend Tier-5 — the gate exists.)
- [ ] **OD-4** Confidence signals (FS-F): which executor exposes usable logprobs? (proxy can pass
      OpenRouter logprobs; Codex may not.) Determines how strong layer F can be.

---

## 11. Next action

SP1 (Agentic Fact Sheet) **COMPLETE + master-review APPROVE** (HEAD `21f1651`). **Now: SP2 — KAME-Rotor
Verified Free-Inference Integration** — design spec + OpenSpec change (`--strict` valid) + granular TDD
plan written 2026-06-19; `/goal` + durable `/loop` (id `c026c5ed`) set and locked to it. Resume via
**`KAME_INTEGRATION_RESUME.md`**: restart A0 + fire the §10 doc-bot prompt → Phase 0 integrate `a0/impl`
+ rotate token → `superpowers:subagent-driven-development` per capability (RED→GREEN→`facts:stage`→
`facts:promote`→review) → live e2e (≥2 pools, anti-hallucination chain) → review → `/opsx:archive`. SP3's
fleet-spread (FO-5) folds into this cycle; SP4 follows. This file is the durable checkpoint; tick
checkboxes as work lands.
