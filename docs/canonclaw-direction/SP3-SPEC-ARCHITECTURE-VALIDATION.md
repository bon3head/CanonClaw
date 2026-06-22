# SP3 Spec — Architecture Validation & Reasoning-Pitfall Audit

> **Purpose:** independent validation that `docs/superpowers/specs/2026-06-22-sp3-free-routing-consensus-design.md`
> is **intentionally built for this use case**, understands the human use case + likely situations, and guards
> against common AI reasoning pitfalls (the "car wash problem" family).
> **Method:** Gentleman Programming Book MCP (architecture canon) + Perplexity (reasoning-pitfall research) +
> sequentialthinking audit (4 thoughts). **Produced:** 2026-06-22. Docs/research only.
> **Verdict:** ✅ **Architecture validated — sound and industry-canonical.** No rewrite needed; 4 surgical
> hardening deltas folded into the spec (§3 below).

---

## 1. Independent architecture validation — The Gentleman Programming Book

Source: chapter **AI Orchestration Patterns** (`mcp__gentleman-book`, `ai-orchestration-patterns`, locale en).
The book independently states — almost verbatim — the laws the SP3 spec is built on. That convergence is the
strongest signal that the design is intentional and canonical, not idiosyncratic.

| Spec mechanism | Book confirmation (chapter section) | Verdict |
|---|---|---|
| **Sacred Principle** "LLMs orchestrate; the Fact Sheet validates" | *"The Sacred Principle: LLMs interpret and orchestrate. The domain validates and executes… never, ever, put critical business logic in an LLM… Your domain layer must validate EVERYTHING that comes from the agent before executing it."* | ✅ verbatim |
| Plan-Execute loop (Opus planner + free Haiku executors) | **Plan-and-Execute Pattern**: *"a Planner (large, capable model) generates a complete plan… Executors (smaller, cheaper) execute each step."* + **Security benefit**: *"once the plan is created, tool data cannot modify it… protects against prompt injection."* | ✅ exact |
| `FACTS_TEST_WORK_STATUS.md` additive ledger + durable progress | **Magentic Pattern**: *"a Manager that maintains a Task Ledger — tasks, status, dependencies, results… dynamic re-planning."* | ✅ |
| Deterministic gate catches "compiles-but-wrong" patches | **Three error types**: execution / **semantic ("technically valid but incorrect… treacherous")** / planning | ✅ the gate = the semantic-error catcher |
| Pure factsheet core + injected effects; layer G2 judge advisory | **Testing strategy**: *"Domain unit tests: 100% deterministic, no AI"* + *"LLM-as-judge evaluation"* + *"regression datasets — each production bug becomes a test case."* | ✅ |
| `quotaTracker` cooldown + free-model fallback rotation | **Production**: *"Circuit breaker… Fallback LLMs… retry with exponential backoff + jitter."* | ✅ |
| Dogfood precision/recall on hallucinations | **Observability Quality metrics**: *"Accuracy (LLM-as-judge), hallucination rate, task success rate."* | ✅ |

Book's closing law (quote, `ai-orchestration-patterns` Conclusion): *"We're not building applications that use AI.
We're building software systems where AI is just another component… that must respect the same architecture rules as
any other external dependency."* — exactly CanonClaw's posture.

---

## 2. The "car wash problem" and the reasoning-pitfall family

Source: Perplexity (web), corroborated by arXiv **2602.06176** "Large Language Model Reasoning Failures", the
WisPaper variable-isolation study (Claude 3.5 Sonnet; STAR reasoning → 100% on implicit-constraint tasks), the viral
HN/Reddit threads (1,499 pts), and abvx "The Most Expensive Mistake in AI."

**The problem:** "I want to wash my car. The car wash is 50 m away. Should I walk or drive?" → most LLMs answer
**"walk"** (optimizing the salient surface cue = *distance*) while missing the **implicit constraint** that *the car
must be present to be washed*. It is a failure of **goal-state tracking + implicit-constraint satisfaction**, not arithmetic.

**The family (and where SP3 stands on each):**

| Pitfall | Risk to SP3 | Mechanism (KEEP) / Guard (ADD) |
|---|---|---|
| **Consensus collapse** — N models share biases → agree on the same WRONG patch → biggest vote bloc wins | **Real** — semantic grouping in `validateStage` could amplify a popular-but-wrong bloc | The deterministic `(minReg ∧ repro)` filter runs **before** grouping = the independent refuter; a wrong-but-popular patch that fails tests is never eligible. **ADD (D1):** record bloc **provider/model diversity** + invariant test "3 agreeing WRONG patches lose to 1 test-passing patch." |
| **Surface-cue optimization / lost goal-state** ("walk to the car wash") | Mitigated by design | **KEEP:** the Fact Sheet forces "state the task first" — layer A (`specRef` required) + layer B (RED test before impl). abvx's diagnosis ("nobody made them state the actual task") *is* what facts mandate. |
| **Premature convergence / local-optimum lock-in** in rotation | Low | **KEEP:** usage-count decay prevents starvation; adaptive-α (≤0.7, gated ≥5 reqs) prevents premature trust. **ADD (D2):** document static reputation as a **floor**; test "no single bad run tanks a model below min selectable score." |
| **Semantic errors** (compiles, wrong — book's "treacherous" type 2) | This is the target | **VALIDATE:** layers C/D/G1 catch them; the dogfood's Haiku arm manufacturing a **non-existent symbol** is a designed semantic error → tests the catcher (layer D). |
| **Context-rot / ReAct accumulation** — long loops forget early state | Medium | **TIE-IN:** the additive-only status ledger + Magentic task-ledger keep state outside the window; **`computeBundleHash` determinism** = content-addressed context (D4). |

**Canonical mitigations (Perplexity/STAR literature) the spec already embodies:** explicit task specification + verification
gates (= facts A/B + the gate); structured state tracking (= the ledger); multi-model consensus **with diversity + an
independent refuter** (= deterministic gate over the eligible set); counterfactual/adversarial testing (= the dogfood arms).

---

## 3. Hardening deltas folded into the spec

- **D1 — `validateStage` consensus-collapse guard:** vote-bloc evidence records **distinct provider/model count**;
  a single-model bloc is weaker than a multi-provider bloc. New invariant test: *3 identical wrong patches (max
  agreement) that fail reproduction LOSE to 1 correct patch that passes.* Ties to `fleetSpread` ≥2-pool spread.
- **D2 — `freeModelScore` reputation floor:** static provider reputation is a floor; live perf raises trust only
  gradually (α≤0.7). Test: a single failed run never drops a model below its minimum selectable score.
- **D3 — new spec section "Reasoning-Pitfall Guards"** citing car-wash + the book, mapping each pitfall → mechanism.
- **D4 — `computeBundleHash` determinism task** reframed as **context-rot / context-bundling defense** (content-addressed,
  cross-checkout-stable context), not just tamper-evidence.

None require an architectural change. The audit's net finding: **the spec is correctly shaped; these reinforce it.**

---

## 4. Sources

Gentleman Programming Book — `ai-orchestration-patterns`, `hexagonal_architecture`, `clean-architecture` (MCP, en).
Perplexity (web, 2026): arXiv 2602.06176 (LLM Reasoning Failures); WisPaper car-wash variable-isolation study;
abvx.substack "The Most Expensive Mistake in AI"; aiindigo "Car Wash Reality Check"; HN 47087746. STAR prompting
(Situation-Task-Act-Result). Cross-links: `OPENROUTER-MCP-INGEST-LEDGER.md`, `FACTS_SYSTEM_CANONICAL_GUIDE.md`,
the SP3 design spec. Memory: `[[facts_system_arc]]`, `[[canonclaw_strategic_pivot]]`.
