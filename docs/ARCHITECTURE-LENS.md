# ASH Architecture Lens — Gentleman Programming Principles, Scoped to Tier 5

**Status:** reference / review rubric. **Scope:** Antonio Sovereign Harness (ASH) / CanonClaw / Tier 5 GoldenClaw Agent Integration.

This doc encodes the architectural principles from the **Gentleman Programming Book** (Alan "The Gentleman" Buscaglia) *through the ASH project lens* — i.e., not a generic summary, but a mapping of each principle onto ASH's concrete artifacts (`.facts`, the four-layer trust model, the tdd-guard shim, the Layer 3 hooks, the sovereignty mandate). It is the canonical rubric for code↔spec alignment reviews on this repo.

> Source (installed locally): `/home/justin/dev/gentleman-programming-book/src/data/book/en/`
> Chapters used: `Ch03 Hexagonal Architecture`, `Ch07 Clean Architecture`, `Ch15 AI-Driven Development`, `Ch19 AI Orchestration Patterns`. Chapter content is the book's; the **ASH mapping** column is project-specific interpretation.

Precedence note: this lens is **subordinate** to the authoritative doc hierarchy in `CLAUDE.md §2` (`.facts` → compendium → MASTER_SPEC → impl plan → design spec → PRD). Where this lens and a higher-precedence doc conflict, the higher-precedence doc wins; update this lens to match.

---

## 0. The one-paragraph thesis

ASH is an **AI orchestration system**, and the Gentleman book's single most load-bearing rule for such systems is the **Sacred Principle**: *"LLMs interpret and orchestrate. The domain validates and executes."* ASH's entire Tier 5 epic is a structural embodiment of that sentence — agents (stochastic) author and propose; a deterministic, bot-only **merge gate** (Layer 4) validates before any `@implemented` claim becomes canonical. Everything below is a refinement of that mapping.

---

## 1. The Sacred Principle ⇄ Tier 5 four-layer trust model

> Ch19: *"LLMs are external infrastructure, not domain logic. Treat Claude/GPT-4 the same way you'd treat a database or third-party API… never put critical business logic in an LLM. Your domain layer must validate EVERYTHING that comes from the agent before executing it."*

| Gentleman (Ch19) | ASH artifact | Notes |
|---|---|---|
| LLM = external infrastructure (stochastic, may hallucinate) | The implementing **agent** (Claude/codex in a session) | Soft, bypassable. Lives in Layers 1–3. |
| "LLMs interpret and orchestrate" | Layers 1–3: authoring surface, ledger pipeline, local hooks | Agents stage facts, write code, run local TDD. All **bypassable** — by design. |
| "The domain validates and executes" | **Layer 4 — CI integrity (hard trust boundary)** | `spec-staging-lint`, `facts-consistency`, `facts-driven-tests`, `test-quality-lint`, `contextlint`, `promote-facts.yml`. **Bot identity is the only writer of canonical `.facts` on protected.** |
| "Validate EVERYTHING from the agent before executing" | The merge-gate invariant: *an `@implemented` fact may never be a lying claim* | Tier 5's whole mandate (`CLAUDE.md §1`). |
| Bad: `agent.process()` → `service.execute()` | An agent self-promoting `@spec`→`@implemented` and merging | This is the failure class Tier 5 eliminates. |
| Good: `agent.parseIntent()` → `factory.create()` → `validator.validate()` → execute | agent `facts:stage` → implement+TDD → **CI bot ratifies** post-merge | The validator is **machine, not model**. |

**Review question:** does any path let an LLM-authored claim reach canonical `.facts` *without* passing the deterministic Layer-4 validator under bot identity? If yes, that is a Sacred-Principle violation regardless of how clean the code is.

---

## 2. Clean Architecture — the dependency rule (Ch07) ⇄ `.facts` as domain

> Ch07: dependencies flow **inward only**; layers Entities → Use Cases → Interface Adapters → Frameworks & Drivers; *"the domain is autonomous and should not depend on anything beyond itself… completely agnostic regarding technology."*

| Clean Arch layer | ASH analogue |
|---|---|
| **Entities / domain** (pure, untouchable, tech-agnostic) | **`.facts`** — the authoritative ledger of truth. Read-only by default; never edited directly; `protect-facts` hook + bot-only writes enforce "untouchable." A fact is a tech-agnostic *claim*, not an implementation detail. |
| **Use cases** | The facts lifecycle: `@draft → @spec → @implemented`; `facts:stage/promote/demote`; evidence-bundle hashing. |
| **Interface adapters** | The hooks + lint scripts + the **tdd-guard shim** (translate between tool formats and ASH's model). |
| **Frameworks & drivers** | bun, `bun:test`, `tdd-guard`, ESLint, GitHub Actions, the `@avcodes/facts` binary. |

**Dependency-rule test for ASH:** the ledger/domain (`.facts`, its schema, the lifecycle rules) must not depend on any particular tool. Swapping `tdd-guard`, the test runner, or the lint engine must touch only adapters — never the meaning of a fact. (Mirrors Ch07's "MySQL→PostgreSQL only touches the adapter.")

---

## 3. Hexagonal (Ch03) ⇄ the tdd-guard shim is a textbook adapter

> Ch03: business logic lives in hexagons; **adapters mediate/translate** between entities that speak different languages ("username" vs "userIdentifier"); **drivers** = primary actors, **drivens** = secondary actors/resources; build **stub adapters first, then TDD the hexagon**; the service depends on a **port (interface)**, injected.

ASH's `scripts/lib/tddGuardBunReporter.ts` + `scripts/tdd-guard-bun-reporter.ts` *are* a hexagon + adapter:

| Hexagonal concept | Shim component |
|---|---|
| Pure hexagon logic (no I/O, deterministic) | `parseJunitXml`, `buildTddGuardReport` — pure transforms; zero deps; the "domain" of the shim. |
| Adapter that translates between two languages | bun JUnit XML ↔ tdd-guard `TestResultSchema`. Exactly the "username ↔ userIdentifier" translation. |
| Driver (primary actor initiating) | the developer/agent running `bun run tdd-guard:report`. |
| Driven (secondary resource) | the `bun test` subprocess + the filesystem (`.claude/tdd-guard/data/test.json`). |
| Side-effect isolation | `writeTddGuardReport` (atomic tmp+rename) + the runner own all I/O; the transform core is pure. |
| "Stub adapters, then TDD the hexagon" | The pure core was built test-first (9 unit tests on fixture XML) before wiring the real runner. |

**Review question:** is the pure transform genuinely free of I/O and framework knowledge (so it's 100% unit-testable), with all process/FS effects pushed to the runner edge? (Currently: yes.)

---

## 4. Testing strategy — Ch19 §"Testing: The Elephant in the Room" + Ch01/Ch15 TDD

> Ch19 layered strategy for non-deterministic AI systems:
> - **Domain unit tests:** 100% deterministic, no AI. Validators/factories/business rules fully covered.
> - **Agent component tests:** fixed inputs; evaluate **output structure, not exact content** (did it call the right tools? does the plan make sense?).
> - **LLM-as-judge** for quality.
> - **Regression datasets:** every production bug becomes a test case.
>
> Ch15 RULES: *NEVER write code without concrete functionality; NEVER implement without failing tests; ALWAYS lint.* Ch01: TDD red→green→refactor.

ASH mapping:

| Gentleman testing layer | ASH analogue |
|---|---|
| Deterministic domain tests (no AI) | The shim's pure-transform unit tests; the ESLint rule tests via `RuleTester`; `factsStaging` validation tests. **These must be 100% deterministic** — they are. |
| "Evaluate structure, not exact content" | The lint rules assert on **AST shape** (`no-trivial-literal-expect`, `require-expect-in-bun-test`), and the shim tests assert on **schema shape** (`TestResultSchema`), not on a model's prose. |
| Regression dataset (bug → test) | Each Tier 5 hotfix should land with a failing-first test (e.g., the `fullName` double-escape bug → the nested-ancestry test). `HOTFIX_LOG.md` is the audit trail. |
| LLM-as-judge | Not currently used; the deterministic merge gate is preferred (sovereignty: no cloud judge). Note as a deliberate non-adoption. |
| TDD RULES | Enforced by **strict tdd-guard** (the shim re-armed it). One test at a time; red watched before green. |

**Review question:** is every assertion deterministic and structure-based? Any test whose pass/fail depends on model output or wall-clock/network is a smell.

---

## 5. Screaming Architecture & Scope Rule (Ch15) ⇄ ASH layout

> Ch15: **"Scope determines structure"** — used by 2+ features → global/`shared`; 1 feature → local; *no exceptions*. **Screaming Architecture** — the directory layout must immediately communicate what the system does (`features/shopping-cart/`, not `components/`).

ASH mapping & tensions:

- ASH's structure screams its **mandate**: `.facts`, `.facts.staging`, `HOTFIX_LOG.md`, `.claude/hooks/`, `scripts/lib/`, `docs/superpowers/{specs,plans}` — a reader sees "a facts-enforced, hook-guarded, spec-driven harness." ✅ aligned.
- **Scope Rule applied:** shared transform logic lives in `scripts/lib/` (reused by runner + tests); single-use scripts stay top-level in `scripts/`. ESLint custom rules in `scripts/eslint-rules/` (a cohesive group). Keep this discipline as Phase 5 grows: a helper used by 2+ lint scripts → `scripts/lib/`; a helper for one → inline/local.
- **Watch-item:** as the lint scripts multiply (`spec-staging-lint`, `test-quality-lint`, `check-staging-chronology`, `run-contextlint`), shared parsing (`factsStaging.ts`, evidence bundle) must not be duplicated across them — that would violate the Scope Rule.

---

## 6. AI orchestration patterns (Ch19) relevant to ASH

ASH's MASTER_SPEC mandates **sequential baton-passing, no parallel subagents, Hub Manager ≤512MB**. Through the Ch19 pattern catalog:

| Pattern | ASH relevance |
|---|---|
| **Supervisor (hub-and-spoke)** | The Hub Manager / sequential baton-passing is a constrained Supervisor. ASH deliberately forbids the concurrency that makes Supervisor a bottleneck — sovereignty/VRAM over throughput. |
| **Plan-and-Execute** | Maps to ASH's spec→implement split; Ch19 notes its **security benefit**: "once the plan is created, tool data cannot modify it" — anti prompt-injection. Aligns with Tier 5's "a fact is locked spec before code." |
| **Magentic / Task Ledger** | `.facts` + `.facts.staging` *are* a durable task/claim ledger with status + dependencies + evidence. |
| **MCP (Host/Client/Server; primitives Tools/Resources/Prompts/Sampling)** | ASH consumes MCP (perplexity, typescript, tree-sitter, playwright). Ch19's decision framework (MCP for reusable/external, direct for core) supports ASH keeping `.facts`/gate logic as **direct core**, MCP only at the edges. |
| **Code Execution pattern** (write code vs many tool calls; ~98.7% token cut) | Aligns with the `[skip-tdd]`-audited scripted pipeline and sovereignty (fewer round-trips, local-first). |

---

## 7. Derived review checklist (use this on every Tier 5 PR)

1. **Sacred Principle:** no LLM-authored claim reaches canonical `.facts` without the deterministic, bot-only Layer-4 validator. *(integrity > velocity)*
2. **Dependency rule:** the ledger/domain meaning never depends on a tool; tool swaps touch only adapters.
3. **Hexagon purity:** transform/business logic is I/O-free and 100% unit-tested; effects live at the runner/adapter edge.
4. **Deterministic, structure-based tests:** no test depends on model output, network, or wall-clock; assertions check shape/schema/AST.
5. **TDD discipline:** failing test watched before implementation; one behavior at a time (tdd-guard strict).
6. **Scope Rule:** shared code in `scripts/lib/`; no duplicated parsing across lint scripts; structure screams the mandate.
7. **Sovereignty:** 100% local, no cloud telemetry, no LLM-as-judge in the gate, ≤ VRAM/RAM budgets.
8. **Spec alignment:** the code fulfills the *named* spec deliverable (impl plan / design spec / PRD), and `.facts` reflects true state — no fact removed.

---

## 8. Deliberate divergences from the book (called out, with rationale)

- **Commits mention the AI co-author.** The book's Ch15 says "NEVER mention Claude in commits"; ASH's `CLAUDE.md` invariant I *requires* a `Co-Authored-By` line with the session model. **ASH wins** — that rule is for the book's own repo, not a universal principle.
- **RED and GREEN are one commit, not two.** Ch15 commits RED then GREEN separately; ASH invariant H is "one phase = one commit." ASH wins for this repo.
- **No LLM-as-judge.** Ch19 lists it as a testing layer; ASH omits it from the gate for sovereignty (no cloud judge). Deterministic gate preferred.
- **No parallel subagents in the product.** Ch19's patterns assume concurrency is available; ASH's MASTER_SPEC forbids parallel subagent execution. (Reviews/tooling may still use subagents; the *harness* may not.)
