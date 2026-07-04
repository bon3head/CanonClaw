# Perplexity Pro Deep Research Prompt: Optimal Claude Fable 5 Utilization Strategy for CanonClaw Agentic Harness

## Research Objective

I need a comprehensive, actionable research document (minimum 10,000 words) that will serve as the foundation for a Claude Fable 5 prompt document. The document must synthesize best practices for leveraging Claude Fable 5 (Anthropic's Mythos-class model) within Claude Code for a complex, multi-subsystem TypeScript/Python codebase called **CanonClaw** (the "Antonio Sovereign Harness" / ASH). The final output must be structured as a Fable 5 session prompt — highly directive, context-dense, and engineered to prevent accidental model fallback and token waste.

---

## CRITICAL CONSTRAINT: Fable 5 Model Fallback Prevention

Anthropic's official documentation (https://support.claude.com/en/articles/15363606-why-claude-switched-models-in-your-conversation-with-fable-5) confirms Fable 5 runs automated safety checks on **every request**, including everything the model reads — memory, connectors, files, and web results. Fallback triggers include:

1. **Offensive cybersecurity techniques** — exploits, malware, attack tooling (high false-positive rate on benign security code)
2. **Biology/chemistry/life sciences** — lab methods, molecular mechanisms
3. **Distillation attacks** — attempts to extract summarized thinking
4. **Frontier LLM development** — distributed training, ML accelerator design, kernel development for non-standard chips

**CanonClaw contains a security-critical `bash-parser` subsystem, sandbox/isolation modules, and adversarial LLM review mechanisms.** These could trigger cybersecurity fallback if not framed carefully. The research must address:
- How to frame security-related code review/implementation to avoid triggering the cybersecurity filter
- Best practices for wording prompts that involve "adversarial review," "attack this code," "exploit detection," and "vulnerability assessment" — all legitimate parts of our CI/CD pipeline
- Whether to disable automatic model switching (`Config > MODEL & OUTPUT > Switch models when a message is flagged` OFF) and handle blocks manually vs. allowing silent fallback to Opus 4.8
- How conversation context pollution from `.facts` ledger entries mentioning security concepts could trigger downstream fallback

---

## Project Context for Research Grounding

### What CanonClaw Is

CanonClaw / ASH (Antonio Sovereign Harness) is a **sovereign, local-first agentic coding harness** whose core product/IP is the **Agentic Fact Sheet** — a cryptographically-linked `spec → code → test` provenance ledger (`.facts`) with an un-fakeable merge gate and 8 anti-hallucination layers (A–H). Free inference is a swappable port behind LiteLLM. The system enables a paid Claude orchestrator to command free implementer agents that draw maximum free inference across 25+ API keys, while every line they write is bound to a spec decision and a meaningful, mutation-proven test.

**Sacred Principle:** *LLMs interpret and orchestrate; the Fact Sheet validates and executes the gate.* No agent claim is trusted; only the ledger's mechanical + signed verification is.

### Architecture (Clean Architecture, locked)

```
┌─ DOMAIN (pure, no AI deps) ──────────────────────────────────────────────┐
│  THE AGENTIC FACT SHEET                                                    │
│   provenance graph: spec-decision → code → meaningful(mutation-proven) test│
│   un-fakeable merge gate · confidence/abstention annotation                │
│   8 anti-hallucination layers A–H                                          │
├─ APPLICATION (orchestration) ────────────────────────────────────────────┤
│  Plan-and-Execute loop (prompt-injection-resistant: fixed plan ⇏ new acts) │
│   Claude Code (paid PLANNER/REVIEWER) writes failing test + spec           │
│    → bounded task → free EXECUTOR (headless) → Fact-Sheet gate → review    │
├─ INFRASTRUCTURE (swappable adapters behind PORTS) ───────────────────────┤
│  ▸ LiteLLM proxy ← 25+ free keys, native rotate/cooldown/fallback, /ui    │
│  ▸ LM Studio (3070 Ti, 8GB) ← util/mechanical only                        │
│  ▸ Executor adapter ← Codex | OpenCode | A0 | (later) custom Go-TUI       │
└──────────────────────────────────────────────────────────────────────────┘
```

### Four Sub-Projects & Build Order

| # | Sub-project | Status | What Fable 5 Needs To Do |
|---|---|---|---|
| **SP1** | Agentic Fact Sheet (DOMAIN — the IP) | ✅ Phase 1 complete (layers A–D, opus-reviewed). **Phase 2 (layers E–H) NOT started.** | Architect + implement layers E–H with production quality |
| **SP2** | Inference Gateway (LiteLLM config) | Hardened but incomplete. Config exists, not all providers wired. | Validate true rotation state, wire remaining providers, ensure budget protection |
| **SP3** | Free-Offload Orchestration | In progress (research complete, code incomplete) | Build the Plan-and-Execute loop where paid Claude orchestrates free executors through fact-sheet gate |
| **SP4** | Custom TUI Harness (Go/Bubbletea) | Future | Not for this session |

### Tier 5 Agent Integration Framework (Current Epic)

**Branch:** `feature/tier5-agent-integration` — 221 commits ahead of origin (NOT pushed).

**Phase Status:**
- Phases 0–6: ✅ COMPLETE
- Phase 7 (CI bot promotion workflow): **NEXT** — the HARD trust boundary
- Phase 5.9 deferred tasks: facts entries for lint scripts not yet staged

**Key files for Phase 7:**
- `scripts/ci-promote-facts.ts` — the bot that re-verifies staged facts under CI identity
- `scripts/lib/evidenceBundle.ts` — must verify `computeBundleHash` exists
- GitHub App + branch rulesets setup (human-only, cannot be automated)

### The `.facts` Ledger System

- 305 facts (141 `@implemented` / 130 `@spec` / 34 untagged)
- Write-protected by `protect-facts.sh` hook (blocks ALL direct writes)
- Lifecycle: `@draft → @spec → @implemented` via `bun run facts:stage/promote/demote`
- CI ratification under `facts-bot[bot]` identity is the ONLY trusted writer

### Key Technical Decisions (ADRs)

| ADR | Status | Relevance |
|---|---|---|
| 0004 | **Accepted** — "own the brain, rent the transport" | Rotation Gateway architecture settled |
| 0005 | **Rejected** — CanonClaw doesn't own inner loop; executor is black-box | Don't try to build inline guard hooks |
| 0006 | **Rejected** as-written — hashline edit transport needs spike first | Don't implement until R-A clears |
| 0007 | **Superseded by 0008** | Evidence→.facts approach changed |
| 0008 | **Proposed** — Evidence→.facts as decoupled call-site | Next ratification candidate |

### Negative Knowledge (Rejected Designs — Do NOT Rediscover)

These have been explicitly explored and rejected. Fable 5 must not propose them:
- Adopt `pi` as substrate (lock-in, monkey-patching)
- Hashline as wholesale `str_replace` replacement (undocumented failure modes)
- Port `turn-cap` (duplicates CanonClaw loop governance)
- Port `permission-gate` (weaker than ASH `action_class` gate)
- `executeUnsafe` side-channel (bypasses security gate)
- Fork free-llm-gateway Python (security defects — raw keys in RAM, mutable audit, TOCTOU)
- Inline guard hooks H2/H3/H4 over current executor (black-box `run()→{ok,diff,output}`)
- Promote model-authored `command` into staging (injection/privesc via CI `execSync`)
- Prevent security gate bypasses via direct file edits (handled via git/hashline signatures)

### Repository Knowledge System

The codebase has a layered knowledge graph system (all on PATH in WSL2):
- **code-review-graph 2.3.6** (MIT) — 2,218 nodes / 19,195 edges, blast-radius analysis
- **graphify 0.9.0** (MIT) — 6,662 nodes, orientation graph (code AST + markdown links)
- **repomix 1.15.0** (MIT) — codebase compression/packaging
- **dg 0.1.3** (AGPL-3.0) — governance/decision graph

Navigation: `docs/INDEX/MASTER-INDEX.md` → `docs/agent/knowledge-graph.md` → `REPO-TREE.md` → `WHY-LEDGER.md`

### Git State (as of 2026-07-03)

- **HEAD:** `38e4bd4` on `feature/tier5-agent-integration`
- **Branches:** `feature/tier5-agent-integration` (active), `feature/ash-bridge-v1`, `stage3-hub-manager`, `test/broken-fact-demo`, `test/facts-ci-demo`, plus 2 A0 worktrees (`a0/exec-gptoss`, `a0/impl`)
- **Stash:** 1 entry (`perplexity-token-refresh` on `test/facts-ci-demo`)
- **221 commits ahead of origin** — massive unpushed work
- **5 modified files** (knowledge base docs) + many untracked artifacts

### Hardware Constraints

- AMD Ryzen 5600x (6-core) + RTX 3070 Ti (8GB VRAM)
- Mixed DDR4: 2×8GB 3600MHz + 2×16GB 3200MHz = 48GB RAM
- WSL2 Ubuntu 24.04 is the authoritative environment

---

## Research Questions for Perplexity

### Category 1: Fable 5 Session Architecture & Anti-Fallback Engineering

1. **What are the confirmed best practices for structuring a Claude Code Fable 5 session** to maximize the model's long-horizon reasoning capabilities while preventing accidental model fallback? Include:
   - Optimal CLAUDE.md structure and length (the current one is 313 lines / 24KB — is this too large?)
   - Whether to use `/compact` proactively or let context grow naturally
   - Whether to disable auto-model-switching and handle blocks manually
   - Session length management — when to start fresh vs. continue

2. **How does Fable 5's safety classifier interact with code that contains security-related terminology?** Our codebase has modules named `bash-parser`, `prompt-obscuration`, `boundary-guard`, `network-isolation`, `freeOnlyGuard`, and an "adversarial LLM review" system. Our CI pipeline explicitly uses the phrase "attack this code" as an adversarial review prompt. Research:
   - Documented false-positive patterns in the cybersecurity filter
   - Whether file content read by the model (not just the user prompt) triggers the classifier
   - Framing strategies that preserve the intent of security code review without triggering fallback
   - Whether `system prompt` vs `user prompt` content has different classifier sensitivity

3. **What is the optimal approach for context pre-loading in a Fable 5 Claude Code session** for a project with 221 unpushed commits, 305 `.facts` entries, and 50+ documentation files? Research:
   - Whether to use `repomix` to compress the codebase into a single context file
   - Whether pre-indexing with `code-review-graph` and providing the graph summary is more token-efficient than letting Fable explore
   - The tradeoff between "give Fable everything upfront" vs. "let it pull files on demand"
   - Maximum effective context size before Fable 5 starts degrading in accuracy

### Category 2: Task Selection & Token Efficiency

4. **What types of tasks demonstrate the largest capability gap between Fable 5 and Opus 4.8** in Claude Code? Research confirmed benchmarks and user reports for:
   - Multi-file architectural refactoring
   - Complex CI/CD pipeline construction
   - Cross-system integration (TypeScript ↔ Python ↔ YAML config)
   - TDD-driven implementation where the test spec is complex
   - Long-horizon bug diagnosis requiring reading 10+ files to form a theory

5. **What is the measured token consumption difference** between Fable 5 and Opus 4.8 for equivalent tasks in Claude Code? Include:
   - Input/output token ratios
   - Whether Fable 5's extended thinking significantly inflates token counts
   - Strategies to reduce unnecessary thinking (effort calibration)
   - Cost comparison for a "typical" 2-hour complex implementation session

6. **What tasks should explicitly NOT be given to Fable 5** because they waste its capabilities? Research:
   - Simple file scaffolding / boilerplate generation
   - Routine git operations
   - Single-file, well-defined bug fixes
   - Documentation updates without architectural reasoning
   - Test scaffolding where the implementation is trivial

### Category 3: Fable 5 Behavioral Characteristics & Prompting Patterns

7. **What are Fable 5's known behavioral differences from Opus 4.8** in Claude Code specifically? Research:
   - Tool-to-prose ratio (reportedly 3.91 vs 1.41 for Opus)
   - Response length distribution (tight median ~18 words vs Opus's medium-smear)
   - Opener discipline (result-first vs self-narration)
   - How these differences affect code quality and session productivity

8. **What prompt engineering patterns are most effective for Fable 5** in long agentic coding sessions? Research:
   - The `opus-to-fable-behavioral-governor` concept (we already have one — see project context)
   - Whether Fable 5 responds better to outcome-based goals vs. step-by-step instructions
   - The impact of re-injecting system prompt every N turns to prevent salience decay
   - Whether `effort` parameter tuning (xhigh/high/medium) affects Fable 5's code quality
   - Anti-patterns that cause Fable 5 to loop, over-engineer, or abandon its plan

9. **How does Fable 5 handle TDD (Test-Driven Development) workflows** compared to Opus? Research:
   - Red-green-refactor discipline adherence
   - Tendency to write passing tests (not red-first) — is this better or worse than Opus?
   - Interaction with `.facts` ledger-based validation systems
   - Whether the model's extended thinking helps or hurts TDD velocity

### Category 4: Orchestration Integration (SP3 Specific)

10. **What are the best practices for using Fable 5 as the PAID ORCHESTRATOR** in a system where it dispatches bounded tasks to FREE implementer models? Research:
    - How to structure the orchestrator prompt so Fable 5 writes good bounded task specs
    - Whether Fable 5 can effectively evaluate code produced by weaker models (Groq, Cerebras, free OpenRouter)
    - Token-efficient patterns for the "review loop" where Fable checks free model output
    - Whether Fable 5 should write the failing tests AND the implementation, or write tests and hand off implementation to free models
    - Real-world examples of paid/free model orchestration patterns

11. **How should the LiteLLM rotation gateway be configured** for a Fable 5 orchestration workflow? Research:
    - Whether Fable 5 can directly interact with LiteLLM's `/model/info` and `/key/health` endpoints
    - Optimal cooldown/retry strategies for 25+ free-tier keys across OpenRouter, Groq, Cerebras, SambaNova
    - Whether to use LiteLLM's native Router or a custom KAME-style state machine
    - How to prevent accidental routing of Fable 5 requests through the free proxy

### Category 5: Risk Mitigation & Session Guardrails

12. **What guardrails should be established** to prevent Fable 5 from:
    - Making destructive changes to the `.facts` ledger (protected by hooks, but Fable could find workarounds)
    - Pushing unpushed commits without authorization (221 commits ahead — catastrophic if pushed incorrectly)
    - Over-engineering solutions when simpler approaches exist (known Fable 5 tendency)
    - Entering infinite retry loops on failing tests
    - Hallucinating function signatures or module paths (the exact problem the fact sheet solves)

13. **What is the recommended approach for git history comprehension** by Fable 5? Research:
    - Whether to provide `git log --oneline` output or a curated summary
    - How to surface important architectural decisions embedded in commit messages
    - Whether branch strategy documentation is sufficient or if Fable needs raw branch listings
    - How to handle the 221-commit divergence from origin

---

## Research Output Requirements

The research output must be structured as follows:

### Structure Requirements

1. **Executive Summary** (500 words) — The 5 most critical findings for CanonClaw's Fable 5 strategy
2. **Anti-Fallback Engineering** (2000+ words) — Complete guide with CanonClaw-specific mitigations
3. **Task Selection Matrix** (1500+ words) — What goes to Fable 5 vs. Opus vs. free models, with decision tree
4. **Session Architecture Blueprint** (2000+ words) — How to structure the Fable 5 session including context loading, CLAUDE.md optimization, and session lifecycle
5. **Prompting Patterns** (1500+ words) — Effective vs. anti-pattern prompts with CanonClaw examples
6. **Orchestration Design** (1500+ words) — How Fable 5 drives the paid/free model loop for SP3
7. **Guardrails & Safety Net** (1000+ words) — Preventing destructive actions and token waste
8. **Appendix: Fable 5 Quick Reference Card** — One-page cheat sheet for session start

### Quality Requirements

- Every claim must cite a source (official Anthropic docs, benchmark papers, community reports, or user testimonials)
- Include specific, copy-pasteable prompt templates where applicable
- Include anti-patterns with "DON'T DO THIS" examples
- Address the CanonClaw-specific negative knowledge list (rejected designs) and ensure research doesn't re-propose them
- The document must be usable as a standalone Fable 5 session primer — someone reading only this document should be able to effectively run a Fable 5 session on CanonClaw

### What NOT to Research

- Biology, chemistry, or life sciences (irrelevant and could pollute the research context)
- Fable 5 API pricing details beyond what's needed for token budgeting
- Comparison with non-Anthropic models (GPT, Gemini, etc.)
- CanonClaw features that are complete and working (SP1 layers A–D)
- SP4 (Go/Bubbletea TUI) — future scope, not relevant now

---

## Fable 5 Access Timeline

I have Claude Pro subscription access to Fable 5 until approximately **July 7, 2026** (4 days from research date of July 3, 2026). The research must be optimized for **maximum impact within this narrow window** — identify the single highest-ROI session structure that accomplishes the most critical work in the least time.

---

## Output Framing

Frame the final research document as if it will be directly consumed by an expert developer who will use it to prompt Claude Fable 5 in Claude Code. Do not write it as a general "tips and tricks" guide — write it as a **battle plan** for a specific 4-day campaign on a specific codebase with specific technical debt, specific architectural decisions, and specific remaining work items.
