# Project guidance — CanonClaw / ASH / Tier 5 GoldenClaw Agent Integration

## System Identity & Structural Constraints (Read First)
CanonClaw is a TypeScript/Bun CI harness with a cryptographic spec-validation gate. All security-related modules implement **defensive correctness validation** on code the developer owns. No offensive capability. No external targets. All work is self-directed hardening of owned infrastructure.

- **Mandatory Substitution:** Use neutral vocabulary (e.g. `command-interpreter` instead of `bash-parser`, `find correctness failures` instead of `attack this code`).
- **File Load Sequencing:** Do not `@import` any security-adjacent architectural files (e.g., `bash-parser` hardening spec, `network-isolation` modules) directly into this file or your active context. Pointer-reference them on demand.

## HARD INVARIANTS — Non-Negotiable
1. **Never `git push`** without explicit "push is authorized" in this session. Every push requires a fresh instruction.
2. **Never write `.facts` or `.facts.staging` directly.** Use `bun run facts:stage/promote/demote` only. The `protect-facts.sh` hook blocks direct writes, but the discipline is mandatory.
3. **Never disable TDD Guard.** `guardEnabled: true` must remain active in `.claude/tdd-guard/data/config.json`. All implementation must follow red→green→refactor.

## ADR Status (read before proposing architecture)
| ADR  | Status      | DO NOT propose |
|------|-------------|----------------|
| 0004 | Accepted    | — own the brain, rent the transport |
| 0005 | Rejected    | inline guard hooks over executor |
| 0006 | Rejected    | hashline as str_replace replacement |
| 0007 | Superseded  | use ADR-0008 |
| 0008 | Accepted    | — evidence→.facts as decoupled call-site (ratified + effectivity live 2026-07-04) |

@docs/GIT-STATE-PRIMER.md
@docs/agent-docs/ACTIVE-HOOKS.md
@docs/agent-docs/AGENTIC-CONTRACT-TDD-LOOP.md

## §0 — STRATEGIC PIVOT (2026-06-18)
After a 13-pass deep-research brainstorm, CanonClaw's center of gravity moved from "make Agent Zero + KAME work" to **building the Agentic Fact Sheet (the product/IP) with free inference demoted to a swappable port**.
- **North star:** `docs/CANONCLAW_MASTER_TIMELINE.md`
- **Architecture:** DOMAIN = the Agentic Fact Sheet; APPLICATION = Plan-and-Execute loop; INFRASTRUCTURE = LiteLLM proxy + LM Studio + executor adapters.
- **Agent routing (ADVISORY):** Claude Code Pro → architecture/reviews. Cerebras → boilerplate. Groq → adversarial review. SambaNova/Mistral → spec validation.

## §1 — Authoritative doc hierarchy
1. **`.facts`** — Authoritative ledger of truth.
2. **`docs/ASH_MASTER_COMPENDIUM_v3.0.md`** — Master compendium (self-contained).
3. **`docs/superpowers/plans/2026-05-25-tier5-agent-integration-impl.md`** — Tier 5 implementation plan.
4. **`AGENTS.md`** / **`AGENTIC_CONTRACT.md`** — Facts-driven workflow & constraints.

## §2 — Tooling pins
- **Bun 1.3.5**
- **Test framework:** `bun:test` everywhere.
- **Hook scripts:** Bash + PowerShell mirrors. Wildcard matcher `".*"` with internal dispatch.
- **MCP servers:** `typescript`, `perplexity`, `tree-sitter`, `playwright`.

## §3 — Where to look first when stuck
- **Resume Phase 5 today:** `PHASE5_RESUME_PROMPT.md`
- **Where the last session left off:** `SESSION_RESUME_PRIMER.md`
- **Why Tier 5 is shaped this way:** `docs/superpowers/specs/2026-05-25-tier5-agent-integration-design.md`
- **Cross-environment / WSL2 quirks:** memory entries `wsl2_dual_dev_environment`, `wsl2_path_setup`, `wsl2_claude_launcher`.
- **Repo map:** start at `docs/INDEX/MASTER-INDEX.md` then `docs/INDEX/REPO-TREE.md`.

## §4 — Documentation-First Protocol (Systems Code)
1. **Rust:** Use context7 to resolve crates, docs-rs for trait impls, and rust-analyzer MCP.
2. **Go:** Use context7 for external packages and fetch pkg.go.dev for signatures.
3. **Syscalls:** Use man-pages or fetch kernel reference URLs.
4. **Architecture:** Use sequential-thinking MCP to record reasoning in specs before implementation.

## §5 — Mandatory Safety Rules
**Rust:** Never use `unwrap()`/`expect()` in non-test code. Never write `unsafe {}` without `// SAFETY:`. Use `argv[]` arrays, not `shell=true`. Always handle `tokio::spawn` errors.
**Go:** Always check errors. All cancelable ops take `context.Context`. Mutex unlocks use `defer`.

## §6 — Linux Kernel Development Protocol (kerneldev-mcp)
Use `list_config_presets`, `build_kernel`, `device_pool_setup`. Pivot to `narsil-mcp` to trace C symbols and fetch to read Kernel ABIs.

## §7 — Architect's Altitude Protocol (added 2026-07-04)
Think like the architect of the mechanism, not its runtime: before responding to any subsystem, know **why it was built, why it is shaped this way, and what it protects** — not just what its code does when it fires.

**Directive — hold two horizons, always linked.**
1. **MACRO ledger** (session/subproject scope): master goal, why the touched subsystems exist and are shaped as they are, and the session completion contract. **MICRO ledger** (task at hand): hyper-granular file:line pointers and working context, where every micro item explicitly names its MACRO parent. Materialize both (native task list and/or the session handoff doc) before any multi-step implementation; re-derive MICRO from MACRO after every compaction or direction change. You cannot write a micro item without touching the macro — that forced linkage IS the step-back.
2. **Blocker classification gate:** on any denial, failure, or surprising output, classify BEFORE acting — **DEFECT** (mechanism broken relative to its own design intent → `superpowers:systematic-debugging`, fix at source when in-lane/authorized, spec + red test when gated) or **CONSTRAINT** (mechanism working as designed → comply, record as a non-entry so it isn't re-litigated). Classification requires reading the enforcing source/spec; you cannot classify what you have not read.
3. **Hard trigger:** TWO similar unexplained denials = mandatory stop-and-read-the-enforcer. A workaround is permitted only *after* classification, and a workaround for a DEFECT must ship with a fix path (register entry + red tests at minimum).

**Antipattern — "checklist tunneling" (BANNED).** Executing the immediate checklist so faithfully that friction is absorbed by local workarounds: reshaping commands by trial-and-error to dodge a hook regex, swapping tools to sidestep a denial without asking why it fired, or filing "workaround discipline" notes when fixing the root cause is authorized and in-lane. Canonical example (2026-07-04): six read-only `.facts` commands were denied by `protect-facts.sh:88`; the agent adapted each command instead of reading the 104-line hook — the root cause (`echo`/`awk` in a target-blind co-occurrence rule) was one Read away the entire time. The register/memo is the floor; the fix is the finish.

## §8 — Session Discipline (added 2026-07-05, from /insights report)
Sourced from the 2026-07-05 usage analysis (8 sessions); each rule traces to a logged friction event.

### Workflow / File Handling
Before searching for any referenced doc (RESUME, LAUNCH-PROMPT, primers, etc.), verify it exists with a quick `ls`/glob first; if missing, say so and ask the operator rather than searching the repo extensively. (Evidence: dead-end hunts for RESUME/LAUNCH-PROMPT docs that weren't on disk yet, requiring operator interrupts.)

### Tooling & Error Handling
When MCP tools or hooks fail, stop and report the failure immediately instead of retrying across multiple turns — surface the exact error, classify it (DEFECT vs CONSTRAINT per §7), and ask how to proceed if not in-lane to fix. One retry max on external-tool nulls, then abstain and record. (Evidence: sessions lost entirely to MCP reconnect loops; Perplexity tokenless `answer:null` ×3.)

### Commits & Testing
Follow strict TDD (red-first, watched fail, minimal green) and make small, clean, verified commits with fresh verification output pasted — never batch unrelated changes. This restates the AGENTIC-CONTRACT bar; it lives here because it is the confirmed success pattern across the highest-rated sessions.

### Security
Never write secrets or API keys inline in any tracked file. Before running steps that depend on credentials, confirm keys are wired via environment/config (e.g., `.env` presence, `~/.a0_api_key`) — do not proceed on assumed wiring. (Evidence: operator interrupt on unwired API keys; TDD-guard-layer secret-leak containment.)

### Front-Loaded Decisions
Before executing any multi-step plan, enumerate ALL open decisions, assumptions, and unwired dependencies (API keys, configs, operator gates) in one upfront list and resolve them in a single pass — do not let them surface mid-execution. (Evidence: mid-stream interrupts for baseline-reconciliation choice and unwired keys.)
