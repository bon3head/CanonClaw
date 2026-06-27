# The INGEST → RESEARCH → SPEC Loop — reusable workflow (future agent skill)

> **Purpose:** capture the operator's blended phase-flow + seamless tool-call integration as a *reusable* procedure,
> so it never has to be re-stated. **Destination:** morph into a Claude Code agent skill (`tool-cleanroom-study` or
> similar) once proven on the TDD-Guard study (`2026-06-22-TDD-GUARD-CLEANROOM-STUDY.md`). Dated 2026-06-22.
> Token-budget aware: every phase **records to durable MD before advancing** so the loop survives context limits/compaction.

---

## The loop (phase-agnostic; resumable at any phase from the work-status doc)

```
INGEST ──► DERIVED RESEARCH (Perplexity) ──► GENTLEMAN-BOOK quick ref ──► sequentialthinking
   │                                                                            │
   └──────────────── record findings to work-status MD after each ─────────────┘
                                       │
                                       ▼
            AGENTIC GRANULAR SPEC (docs/superpowers/specs/, ordered markable task list)
                                       │
                                       ▼
       INDEPENDENT SUBAGENT ALIGNMENT AUDIT (plan vs session verbatim directives)
                          → YES | YES-WITH-EDITS | NO  (decision tree)
                                       │
                                       ▼
                        STOP & WAIT FOR OPERATOR PLAN APPROVAL
```

### Phase contracts + tool choreography

| Phase | Tools (in order) | Output (recorded where) | Guardrails |
|---|---|---|---|
| **1 INGEST** | `ls`/`find`/`wc` (structure) → **ast-grep `sg`** (every ref + precise intent) → `rg` (text/docs) → `Read` (load-bearing files only) | Findings + BOM → work-status MD `§INGESTION FINDINGS` | READ-ONLY on the source; **step back each pass to re-read the GUIDEPOST** (what we're improving) |
| **2 RESEARCH** | `mcp__perplexity__perplexity_ask` — few, targeted, gap-patch queries derived from §OPEN QUESTIONS; don't flood context | Cited answers → work-status MD | Questions DERIVED from ingestion gaps, not generic |
| **3 GENTLEMAN-BOOK** | `mcp__gentleman-book__search_book` / `read_chapter` (en) | Architecture cross-check note → work-status MD | Quick ref only — confirm/refute, don't re-derive |
| **4 SEQUENTIALTHINKING** | `mcp__sequential-thinking__sequentialthinking` | The integrated final shape → folded into spec | **Pausable/resumable** — if more context needed, pause, gather, resume |
| **5 SPEC** | `Write` (writing-plans discipline) | `docs/superpowers/specs/<date>-<topic>.md` — ordered, markable, agent-runnable, encodes deliverables+directives+prefs | No placeholders; cite source file:line |
| **6 AUDIT** | `Agent` (independent subagent) with session verbatim directives | YES / YES-WITH-EDITS / NO + context package | Subagent gets the directives + spec only — independent |
| **7 STOP** | — | Alert operator; await approval | NEVER proceed to implementation pre-approval |

### Token-budget / compaction survival
- **Record before advancing.** Each phase writes durable MD so a fresh context resumes from the work-status doc.
- **The `/goal` prompt is the relaunch handle** — it re-states the mission + phase plan + deliverables + non-negotiables
  so the loop continues after compaction.
- **sequentialthinking state is ephemeral** — fold its conclusions into MD immediately; never rely on the thought chain
  surviving a context boundary.
- **Hand bulk artifacts as files** (diff packages, review packages) — never paste large blobs into context.
- **Dated, non-overwriting docs** — every ledger/BOM/spec carries a date + distinct name; append-only.

### Commit discipline (high-signal, agent-reference)
One logical unit = one commit; dated docs; conventional prefixes; `Co-Authored-By: Claude Opus 4.8`. Commit messages
explain WHY (agent reference), not just what.

---

## The ZERO-TRUST CODE-REVIEW loop variant (proven 2026-06-22 on the TDD-Guard layer)

A second reusable choreography for *reviewing* (not building) — when the operator wants an adversarial,
"assume-every-line-is-wrong" pass on a finished unit. Skill: `superpowers:receiving-code-review` (how to RECEIVE
findings) + `requesting-code-review` (how to dispatch). Proven on the deterministic TDD-corralling layer.

```
INGEST review targets (full content, NOT a diff — zero-trust = every line suspect)
   ──► GROUND the review pillars (Perplexity ×N stack-specific + gentleman-book architecture + sequentialthinking)
   ──► WRITE two durable docs: a LEDGER (mission/invariant/BOM/cited-grounding/pillars/triage-table)
       + a REVIEW-PACKAGE (full file contents + attack surface + pillars), committed
   ──► ESTABLISH an auditor /loop scoped to the review phase (CronCreate)
   ──► DISPATCH a fresh adversarial reviewer subagent (most-capable model; background; self-assigned severities;
       writes its report to a FILE; returns only verdict+counts+path — never pollutes controller context)
   ──► TRIAGE (receiving-code-review): VERIFY each finding vs the codebase before accepting; push back on
       wrong-for-this-stack; no performative agreement; Critical/Important → fix-plan, Minor → defer
   ──► STOP: present the triaged plan; gate fixes on operator approval (fixes are their own RED-first commits)
```

| Phase | Tools (in order) | Output | Guardrails |
|---|---|---|---|
| **R1 INGEST** | `Read` all targets, `wc` LOC, `Bash` pin tool versions by name | full content in the package | NO diffs — every line is suspect; pin exact stack versions |
| **R2 GROUND** | `perplexity_ask` (stack-specific edge-cases + security: spawnSync/maxBuffer, ReDoS, Zod, framework) → `gentleman-book` (architecture principle) → `sequentialthinking` (synthesize pillars) | cited grounding + the 7 pillars → LEDGER | derive queries from the unit's real attack surface; pull resources INTO docs |
| **R3 PACKAGE** | `Write` LEDGER + REVIEW-PACKAGE, `git commit` | two durable, named, committed docs | naming convention `<date>-<TOPIC>-*` for easy location |
| **R4 LOOP** | `CronCreate` | review-phase auditor (read-only-clone, no-AI-judge-port, fail-closed invariant, ledger-synced, no-push, no-unauthorized-code-edit) | session-only ok; 7-day expiry |
| **R5 DISPATCH** | `Agent` (opus, `run_in_background`) | reviewer report FILE; controller gets verdict+counts+path only | DON'T pre-judge — arm with attack surface, not answers; require self-assigned severities |
| **R6 TRIAGE** | `Read` report, `Bash`/`Read` to verify each finding | LEDGER §triage filled (verified, severity, accept/push-back, action) | VERIFY before accept; push back with technical reasoning; no "you're absolutely right" |
| **R7 STOP** | — | present triaged fix-plan; await approval | fixes are operator-gated + RED-first; never auto-implement a review |

**Review-specific guardrails that earned their keep:** (a) the **sacred-invariant lens** — rank every finding by
closeness to the unit's worst failure (here: a silent false-ALLOW gate bypass); (b) hand the reviewer the FULL content
+ an **attack surface to probe**, never the suspected verdicts (zero-trust integrity); (c) reviewer writes to a FILE,
returns only a summary (controller context stays clean); (d) **receiving-code-review discipline on the way back** —
external findings are suggestions to VERIFY, not orders; disproving a suspicion is a valid, valuable outcome.

---

## FIX-DESIGN grounding (the R6→build bridge — proven 2026-06-22)

When triage surfaces a finding whose fix is non-trivial (a tool's expressiveness is in doubt, an API surface is
incompletely known), **ground the fix DESIGN before writing code** — same three-tool stack as R2, plus an empirical
probe, recorded before the RED-first build:

```
Perplexity (architecture / "is this even the right signal?") ──► context7 (EXACT live API + syntax, by version)
   ──► empirical PROBE (a corpus of hard cases run against the real tool) ──► record verified design to the ledger
   ──► only then RED-first implement
```

| Tool | Answers | 2026-06-22 worked example (C1 test-counter gap) |
|---|---|---|
| **Perplexity** | architecture / trade-offs / fail-safe direction | "over-count = false-BLOCK (safe); under-count = false-ALLOW (catastrophe); runner-collection-primary + AST tripwire" |
| **context7** | exact API + syntax, version-pinned (NOT memory) | ast-grep YAML `kind: call_expression` + `has:{field:function,regex}`; bun has **no** collect/list mode → AST is correct for a pre-write gate |
| **empirical probe** | does the designed fix actually work on hard cases? | one YAML regex-callee rule + byteOffset dedup → **14/14** corpus (variants/curry/deep-chain/computed all correct, zero false matches) |

**Lesson:** context7 beat both memory and Perplexity for the load-bearing syntax — Perplexity couldn't confirm the
YAML rule form or the bun collect-mode question; context7's version-pinned docs did. For "exact contract" questions,
go to context7 first. Always close with an empirical probe — a 14-case corpus turned a *plausible* fix into a *verified*
one and revealed the single-rule design is both more robust AND faster (1 spawn vs 12) than the enumerated patterns.

**Dogfooding signal (the system corralling its own author):** while probing, a `printf '…' > /tmp/x.ts` shell redirect
was **blocked by our own `block-tdd-bypass` hookify rule** (T4) — live proof the deterministic guard fires on a real
bypass attempt, even one the controller issued by reflex. Recorded as a positive enforcement event, not a nuisance.

### context7 worked example #2 — exact infra contracts (rotation-gateway arc, 2026-06-27)
Second demonstration of the FIX-DESIGN rule *"for exact-contract questions, go to context7 first"*, on real S0
dependencies. Both pulled **version-pinned** from context7 (`/websites/litellm_ai` · `/animir/node-rate-limiter-flexible`)
— ground truth a builder can cite instead of guessing from memory.

**LiteLLM `router_settings` (`docs.litellm.ai/docs/proxy/config_settings`):**
- `routing_strategy` ∈ `simple-shuffle` (DEFAULT, "RECOMMENDED for best performance") | `least-busy` |
  `usage-based-routing` | `latency-based-routing`. **`simple-shuffle` needs NO Redis for a single instance** —
  Redis (`redis_host/redis_password/redis_port`) is only for shared state across instances / usage-based TPM
  tracking. ⇒ confirms S0 **F2** (use `simple-shuffle`, not the repo's `usage-based-routing-v2` which pulls Redis).
- per-key pool = repeated `model_name` entries, each `api_key: os.environ/<VAR>` (the docs' own *"Free … Account"*
  example uses `os.environ/OPENAI_FREE_API_KEY` — exactly our free-tier pattern).
- failure knobs (exact keys): `allowed_fails: 3` + `cooldown_time: 30` + `retry_policy{AuthenticationErrorRetries,
  TimeoutErrorRetries, RateLimitErrorRetries, ContentPolicyViolationErrorRetries, InternalServerErrorRetries}` +
  `allowed_fails_policy{…ErrorAllowedFails}` (per-error-type) + `enable_pre_call_checks: true` (context-window guard).

**rate-limiter-flexible (the multi-process escape hatch for per-key reservation — grounding caveat from Task #10):**
- `new RateLimiterMemory({points, duration, blockDuration})` = in-memory, single-process (our local-first default);
  `RateLimiterRedis` swaps in for multi-process — same shared API.
- `consume(key, points=1, {customDuration})` → resolves `RateLimiterRes{consumedPoints, remainingPoints,
  msBeforeNext, isFirstInDuration}`; **rejects** with the same object on limit-exceeded (use `msBeforeNext` as
  retry-after) or with an `Error` on store failure. Shared API: `consume/get/set/block/delete/penalty/reward`;
  `keyPrefix` avoids collisions; `inMemoryBlockOnConsumed` = fast in-process DoS block; `insuranceLimiter` = fallback
  when the store is down.
- **Use-decision (recorded so a future builder doesn't reinvent it):** for single-agent local-first, our own
  `quotaTracker` atomic-synchronous-reserve suffices (zero deps); adopt `rate-limiter-flexible` ONLY if the gateway
  goes multi-process / worker_threads (the Task-#10 concurrency caveat — synchronous critical sections stop being
  atomic across processes).

**Lesson reinforced:** context7 gave the *exact* `routing_strategy` Literal + the Redis-only-for-shared-state nuance
that perplexity stated only fuzzily — and the precise `RateLimiterRes` shape. For "what are the exact config keys /
method signatures", context7 (version-pinned) beats both memory and web search.

## The ATOMIC-VALIDATION / PRIOR-ART CLEAN-ROOM loop variant (proven 2026-06-27 on the rotation-gateway arc)

A third reusable choreography — for *deciding whether & how to build a thing* when working prior art exists. The
operator's frame: **facts>vibes** — decompose the idea into atomic, testable claims and validate EACH against the
strongest available evidence before committing to an architecture. Proven on the SP2 rotation-gateway arc (validated
"Idea B" against LiteLLM source + KAME + free-llm-gateway + key-cycle-proxy → ADR-0004 + a 7-stage build plan).

```
DECOMPOSE idea → ATOMS (A1…E7: each a testable claim, verdict ✅/🔧/⬜ + crux + source + risk) → LEDGER
   ──► VALIDATE each atom by evidence STRENGTH order:
        (1) PRIMARY SOURCE   — read the actual dependency source (LiteLLM in .venv) + our own repo substrate
        (2) PRIOR ART        — repomix-pack the donor → background CLEAN-ROOM extraction subagent →
                               per-feature pseudocode (file:line + correctness-confidence); clean-room, NEVER fork
        (3) EXTERNAL         — perplexity (web+social+scholar), targeted gap-patch queries
   ──► ARBITER before any keystone output: perplexity ×N + gentleman-book ×N → sequentialthinking → write
   ──► RECORD after EACH cluster (atom table + per-atom evidence block + progress log) — compaction survival
   ──► DECIDE → formal ADR (conform to existing ADR format) + INCREMENTAL fact-gated build plan
       (each stage traced to a validated atom/pseudocode; TDD DONE-WHEN; critical path; YAGNI defer list)
   ──► MEASURE-FIRST gate: a thin S0 baseline de-risks the riskiest INFRA bet BEFORE building the domain
   ──► STOP at the build boundary: research/docs-only; first production code gated on operator authorization
```

| Phase | Tools (in order) | Output (recorded where) | Guardrails |
|---|---|---|---|
| **V1 DECOMPOSE** | `Write` the atom ledger | atoms A–E, each a falsifiable claim → LEDGER atom table | one claim = one atom; no vibes — every atom needs a verdict + crux + source |
| **V2 PRIMARY** | `Read`/`Bash` the dependency source (`.venv`) + own repo (`sg`/`rg`/`Read`) | per-atom verdict + `file:line` → LEDGER | read the SOURCE, not the docs, for load-bearing behavior; refuting a prior assumption is a valid win |
| **V3 PRIOR-ART** | `bun x repomix` → `Agent` (background clean-room extractor) | reimplementation pseudocode pkg (file:line + confidence) → CLEANROOM doc | clean-room only (read freely, never fork); subagent writes a FILE, returns summary — controller context stays clean |
| **V4 EXTERNAL** | `mcp__perplexity__perplexity_ask` (web/social/scholar), `WebFetch` repos | cited answers → LEDGER | queries DERIVED from atom gaps; cross-check ≥3 prior arts to prove a moat is *unmet field-wide* |
| **V5 ARBITER** | `perplexity ×N` + `gentleman-book ×N` → `sequentialthinking` | the decided shape → ADR | NEVER write a keystone (decision/plan/§) without the arbiter pass first |
| **V6 DECIDE** | `Write` ADR + incremental plan, `git commit` | `docs/decisions/ADR-NNNN-*.md` + `<date>-*-INCREMENTAL-PLAN.md` | ADR records rejected alternatives; plan stages trace to atoms; YAGNI defer list explicit |
| **V7 LOOP** | `CronCreate` (durable, self-replacing) | adaptive cron: read state→next unblocked unit→commit→CronDelete self+CronCreate successor | completion guard (delete-no-successor only when the terminal gate is GREEN); prune duplicates |
| **V8 STOP** | — | research/docs-only; await "build" | building = first production code; never cross the doc-only line unprompted |

**Variant-specific guardrails that earned their keep (2026-06-27):** (a) **evidence-strength order** — reading
LiteLLM's actual source REFUTED a prior "class-specific cooldown gap" assumption (B2) and a config stress-test
caught a `usage-based-routing-v2`-needs-Redis gotcha (S0 F2) *before* a line of code; (b) **MEASURE-FIRST on the
riskiest seam** — rent-vs-own transport is deferred behind a port to an empirical S0 latency checkpoint, not
pre-decided; (c) **3rd/4th prior-art cross-check** — validating the moat by confirming it's unmet across the WHOLE
field (FLG, KAME, key-cycle-proxy, Mirrowel), not just the primary donor; (d) **record-after-each-cluster** — the
arc survived multiple compaction/session-limit boundaries because every cluster wrote verdicts to the ledger +
progress log before advancing; (e) **adaptive self-replacing cron** kept the research progressing autonomously
between operator check-ins, with a hard STOP at the build boundary.

---

## Provenance
First exercised on: TDD-Guard clean-room study (2026-06-22). Derived verbatim from operator directives this session;
see `2026-06-22-TDD-GUARD-CLEANROOM-STUDY.md` §0 GUIDEPOST + §1 PHASE PLAN. The zero-trust review variant was proven on
the same layer (2026-06-22); see `2026-06-22-TDD-GUARD-ZEROTRUST-REVIEW-LEDGER.md`. The **atomic-validation / prior-art
clean-room variant** was proven on the SP2 rotation-gateway arc (2026-06-27); see
`2026-06-27-IDEA-B-VALIDATION-LEDGER.md`, `2026-06-27-CLEANROOM-EXTRACTION.md`,
`docs/decisions/ADR-0004-rotation-gateway-own-brain-rent-transport.md`, and
`2026-06-27-ROTATION-GATEWAY-INCREMENTAL-PLAN.md`. When this proves out, lift §"The loop" + §"Phase contracts" +
§"The ZERO-TRUST CODE-REVIEW loop variant" + §"The ATOMIC-VALIDATION / PRIOR-ART CLEAN-ROOM loop variant" into
`~/.claude/skills/` (or a plugin skill).
