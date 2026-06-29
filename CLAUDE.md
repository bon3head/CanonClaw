# Project guidance — CanonClaw / ASH / Tier 5 GoldenClaw Agent Integration

This file is Claude Code's project-level guidance for the **Antonio Sovereign Harness (ASH)** repo. It layers on top of the user-level `~/.claude/CLAUDE.md` (operator profile, communication style, dual-environment setup, launchers) — do not duplicate that here. Per-task scope and resume state live in `SESSION_RESUME_PRIMER.md` and `PHASE5_RESUME_PROMPT.md`.

---

## §0 — STRATEGIC PIVOT (2026-06-18) — read this first

After a 13-pass deep-research brainstorm, CanonClaw's center of gravity moved from "make
Agent Zero + KAME work" to **building the Agentic Fact Sheet (the product/IP) with free
inference demoted to a swappable port**. The four prior research/Tier-5 docs remain valid as
the *gate substrate*; the new direction reframes what we're building on top of it.

- **North star + the full hyper-granular Definition-of-Done checklist:** [`docs/CANONCLAW_MASTER_TIMELINE.md`](docs/CANONCLAW_MASTER_TIMELINE.md) — the authoritative checkpoint ledger.
- **✅ SP1 Phase 1 COMPLETE (2026-06-18) — resume here:** [`docs/SP1-AGENTIC-FACT-SHEET-BASELINE-REPORT.md`](docs/SP1-AGENTIC-FACT-SHEET-BASELINE-REPORT.md) — the deterministic gate (layers A–D) is built, opus-reviewed APPROVE, mutation-verified. README + resume point + the WHY behind every decision. **Next: Phase 2 (layers E–H) — write its plan, then continue subagent-driven.**
- **All research findings (cited):** [`docs/claw-research/2026-06-18-AGENTIC-HARNESS-RESEARCH-DOSSIER.md`](docs/claw-research/2026-06-18-AGENTIC-HARNESS-RESEARCH-DOSSIER.md).
- **Architecture (Clean Architecture, locked):** DOMAIN = the Agentic Fact Sheet (spec→code→test
  provenance + un-fakeable gate + 8 anti-hallucination layers A–H); APPLICATION = Plan-and-Execute
  loop (paid Claude orchestrates, free executors implement bounded TDD tasks); INFRASTRUCTURE =
  LiteLLM proxy (all 20+ keys, native rotate/cooldown/fallback) + LM Studio + executor adapters,
  all behind ports. *Sacred Principle: LLMs interpret and orchestrate; the Fact Sheet validates.*
- **Build order:** SP1 Agentic Fact Sheet (FIRST) → SP2 Inference Gateway → SP3 Free-Offload
  Orchestration → SP4 custom Go/Bubbletea TUI harness. Each is its own spec→plan→TDD cycle.
- **Key facts settled:** KAME ≡ a subset of LiteLLM's native Router (commodity, reference-only,
  no edits); free coding models work only inside a tight ~32k-context planner/executor box; the
  cryptographically-linked fact sheet has no off-the-shelf equivalent (that's the IP).
- **Tier 5 (`.facts` procedural enforcement) is now the *substrate* for SP1's tamper-evidence
  layer (H)** — not a competing epic. Finish/keep its gate; SP1 adds layers D/E/F/G on top.

§1–§14 below remain the operational law (facts discipline, hooks, hard invariants). When the
pivot and the old text conflict on *what to build next*, §0 + the Master Timeline win; when they
conflict on *how to work safely* (facts/hooks/push/keys), §1–§14 win.

---

## §0.5 — Solo Dev OS workflow layer (2026-06-25)

Day-to-day workflow (Sprint Atoms, hard-gate/soft-steer split, ADHD rhythm, Blocked Atom
Protocol) lives in **`docs/SOLO-DEV-OS.md`**; live project state in **`docs/CONTEXT.md`**;
invariants map in **`docs/ARCHITECTURE.md`**; decisions in **`docs/decisions/`**. Adopted via
`ADR-0001` (CanonClaw pilot). These are workflow guidance — §1–§14 remain the operational law.

**Agent routing (ADVISORY — a steer, not a hard gate; nothing mechanically enforces it):**
- **Claude Code Pro** → architecture / multi-file sweeps / risky refactors / HITL review ONLY.
- **Cerebras (free)** → single-file boilerplate + scaffold (bounded context).
- **Groq (free)** → adversarial review + fast iteration.
- **SambaNova / Mistral (free)** → spec validation + logic audit *(not yet wired to the proxy)*.

Free inference is the LiteLLM proxy — call its group aliases (`free-coder|free-chat|free-util|
free-any`), never a hardcoded model id. Full tree + tier→group mapping: `docs/KAME-ROUTING.md`.

---

## §1 — Identity & active epic

- **Project:** Antonio Sovereign Harness (ASH) — sovereign local-first agentic harness. Mandate: 100% local-first, no cloud telemetry, 8GB VRAM grounded, sequential baton-passing, no parallel subagent execution (per `docs/MASTER_SPEC.md` §1).
- **Repo identity:** `antonio-sovereign-harness@0.1.0-ALPHA`, type=module, primary entry `src/ash-core/index.ts`.
- **Current epic:** **Tier 5 GoldenClaw Agent Integration Framework.** Branch `feature/tier5-agent-integration`. Goal: convert `.facts` from informational ledger into procedurally-enforced ledger; make it impossible at the merge-gate boundary for an `@implemented` fact to be a lying claim.
- **Resume state:** Phase 5 paused mid-stream. The unblocking action is the bun:test → tdd-guard reporter shim. Full state: `PHASE5_RESUME_PROMPT.md` (root) + `SESSION_RESUME_PRIMER.md` (root).

---

## §2 — Authoritative doc hierarchy (read top-down for any decision)

When two docs conflict, the higher-precedence one wins. Update lower-precedence docs to match.

| Precedence | Source | Scope |
|---|---|---|
| 1 | **`.facts`** | Authoritative ledger of truth. 305 facts (141 @implemented / 130 @spec / 34 untagged). Per [[ash_baseline_docs]] memory: read-only by default, never blanket `facts check`, scope by tags/section/id. |
| 2 | **`docs/ASH_MASTER_COMPENDIUM_v3.0.md`** | Master architectural compendium (1701 lines, 28+ modules, all merged versions). Identity (JWE dual-token), KO Compiler, DWM POPCOUNT memory, OS isolation, zero-residue security, CRDT coordination, TAOR loop, governance, KO Compiler engineering spec, ASH-vs-OpenClaw diff. Self-contained: an implementer agent needs no other context. |
| 3 | **`docs/MASTER_SPEC.md`** + `docs/MASTER_SPEC_RESEARCH.md` | Sovereign-edition spec — runtime mandates (Bun-mandatory, 100% local-first, 8GB VRAM, sequential baton-passing, Hub Manager capped at 512MB RAM, no parallel subagents), Dynamic Hardware Elasticity (Unified Semantic Routing, Flex-MoE budget-aware pruning, ≤7.5GB VRAM during expert reasoning), JWE Cryptographic Identity Anchor. |
| 4 | **`docs/superpowers/plans/2026-05-25-tier5-agent-integration-impl.md`** (4617 lines) | Granular Tier 5 implementation plan. Phase 5 starts ~line 2506. **Source of truth for Phase 5 contents.** Re-read the plan before any phase-step; do not paraphrase from primers alone. |
| 5 | **`docs/superpowers/specs/2026-05-25-tier5-agent-integration-design.md`** (1137 lines) | Tier 5 design spec — four-layer trust model. |
| 6 | **`docs/prompts-and-agent-specs/SPEC-GoldenClaw Agent Integration Framework  Facts-Enforced, TDD-Aligned Pipeline Design.md`** | Canonical PRD (originally untracked; committed in `f4f1af7`). The design spec (#5) conforms to this PRD. |
| 7 | **`AGENTS.md`** | Facts-driven workflow: list → add → implement → check → tag @implemented. Manual facts must be verified line-by-line. Domain section first. Skills: `facts-refine`, `facts-discover`, `facts-implement` (invoke via `facts skills show <name>`). |
| 8 | **`AGENTIC_CONTRACT.md`** | Per-phase loop: TDD GREEN + `.facts` alignment. Major-phase gate: independent subagent review. Three non-negotiables to declare SUCCESS (in order): `superpowers:verification-before-completion` → full test suite GREEN → all facts accomplished (no fact ever removed). **Final mandate:** Categorical-Superiority E2E gate against OpenClaw (CVE-2026-44118, TOCTOU symlink, audit tampering, egress exfil, runaway loops, token forgery) must pass before "complete" or "better than OpenClaw" claims. |
| 9 | `AGENTS_TOOLS_GUIDE.md` | Specialized tools (Open Design, Paper2Code — these live on the Bluefin laptop at `/var/home/justin/PROJECTS/_TOOLS/`; not on WSL/Windows by default). |
| 10 | `docs/prompts-and-agent-specs/PLAN--GoldenClaw-Tier5-Linear-Integration-Plan.md` | **Superseded** by the impl plan (#4). Historical reference only — do NOT execute. |

---

## §3 — Tier 5 four-layer architecture (locked decisions)

From the design spec §3. Soft for velocity, hard for integrity.

```
┌──────────────────────────────────────────────────────────────────┐
│ LAYER 4 — CI INTEGRITY (hard trust boundary; bot identity only) │
│   spec-staging-lint, facts-consistency, facts-driven-tests,      │
│   test-quality-lint, contextlint, ci.yml + promote-facts.yml     │
│   (GitHub App; only writer of canonical .facts on protected)     │
├──────────────────────────────────────────────────────────────────┤
│ LAYER 3 — LOCAL ENFORCEMENT (soft; bypassable; for velocity)    │
│   .claude/hooks/* — protect-facts, tdd-guard-wrapper, post-tool, │
│   stop-throttled, commit-msg-hotfix-audit                        │
├──────────────────────────────────────────────────────────────────┤
│ LAYER 2 — LEDGER PIPELINE (scripted; staging → promotion)       │
│   .facts.staging (YAML), .facts, HOTFIX_LOG.md, scripts/lib/*,   │
│   facts:stage/promote/demote, facts:check/tests/sync             │
├──────────────────────────────────────────────────────────────────┤
│ LAYER 1 — AUTHORING SURFACE (human + agent input)               │
│   SPEC templates (Gate/Feature/Integration), skill files,        │
│   pull_request_template.md                                       │
└──────────────────────────────────────────────────────────────────┘
```

**Layers 1–3 are soft/bypassable. Layer 4 is the hard trust boundary.** Bot identity in Layer 4 is the only thing that can mutate canonical `.facts` on the protected branch. Nothing below it is trusted by the merge gate.

---

## §4 — Facts-driven workflow (from AGENTS.md)

**Every change starts with a fact.** Code that isn't described by a fact is unverifiable and will be treated as incorrect.

1. `facts list` — read the current spec to orient. Always filter: `--section "..."`, `--tags "..."`, `--file ...`, `--manual`. Never read the whole sheet.
2. `facts add` — write facts describing what should be true when done. Each fact is a testable claim. You are not ready to write code until this step is complete.
3. Implement the code to make those facts true.
4. `facts check --tags "<tag>"` or `facts get <id>` — verify. **Never run bare `facts check`** unless explicitly asked. (See [[facts_ledger_workflow]] memory entry.)
5. `facts edit <id> --add-tag implemented` — mark verified facts done. **No fact is ever removed.**

**Lifecycle:** `@draft` → `@spec` → `@implemented`.

**Manual facts (`?` in check output):** read the code, report PASS or FAIL with a one-line reason per fact. "N manual" without per-fact verdict is unacceptable.

**Domain:** read `## domain` in `.facts` first to learn the vocabulary.

**Tier 5 adds:** `.facts.staging` (Layer 2). Spec authors `facts:stage` into staging; implementers `facts:promote` after their tests pass; bot ratifies post-merge. See §5.

---

## §5 — Agentic contract (from AGENTIC_CONTRACT.md)

### Per-phase loop (both must hold)

1. **TDD GREEN PASS** — tests written red-first (watched fail for the right reason), then minimal implementation to green. Full suite still green; output pristine.
2. **.FACTS ALIGNMENT** — `facts check` run (scoped); phase's command-facts pass; manual facts verified; phase facts promoted `@spec` → `@implemented`. After both: update `.facts` to reflect true state.

### Major-phase gate

After each major phase (Phase 8 backend, Phase 9 frontend, Phase 10 docker for the Hub Manager epic; phase boundaries differ for Tier 5 per `docs/superpowers/plans/...impl.md` Phase 0-9): **dispatch an independent subagent review** before continuing.

### Three non-negotiables for declaring SUCCESS (in this order)

1. `superpowers:verification-before-completion` — final evidence pass.
2. Full test suite GREEN — end-to-end AND unit.
3. All facts accomplished — every fact `@implemented` / verified, **no fact removed**.

### Final mandate — Categorical-Superiority E2E Gate

Categorical superiority over OpenClaw is not proven by unit facts alone. ASH may be declared "the best architecture" / better than OpenClaw **only** when the `## ash categorical superiority — e2e` section of `.facts` is fully green — every E2E fact `@implemented` and passing against the assembled harness. Real OpenClaw failure classes that must be categorically defeated: CVE-2026-44118 header spoofing, TOCTOU symlink swap, audit tampering, egress exfiltration, runaway loops, token forgery.

---

## §6 — Active hooks in this project (`.claude/settings.json`)

These fire on tool calls in your session. Blocked actions almost always come from these.

| Event | Matcher | Hook | What it does |
|---|---|---|---|
| PreToolUse | `.*` | `bash .claude/hooks/protect-facts.sh` | Blocks ANY Write/Edit/MultiEdit/NotebookEdit to `.facts` / `.facts.staging`; blocks Bash `>>`, `tee`, `sed -i`, `awk`, `cp`, `mv`, `dd`, `git mv/checkout/restore/switch` against them; blocks `git --no-verify`. |
| PreToolUse | `Write\|Edit\|MultiEdit` | `bash .claude/hooks/tdd-guard-wrapper.sh` | Strict TDD Guard. Currently has no test-state signal because `.claude/tdd-guard/data/config.json = {"guardEnabled":false}` during the bun:test reporter shim build. After shim ships, re-enable. |
| PostToolUse | `Write\|Edit\|MultiEdit\|NotebookEdit` | `post-tool-facts-check.sh`, `post-tool-test-quality.sh` | Re-runs `facts:check` if `.facts*` touched; runs `test-quality-lint` if a `tests/**/*.test.ts` touched. |
| Stop | (any) | `stop-throttled-check.sh` | Throttled `facts:check + facts:tests` at session end. `SKIP_STOP_HOOK=1` bypass for autonomous loops. |
| git commit-msg | (git) | `.git/hooks/commit-msg` → `commit-msg-hotfix-audit.sh` | Detects `[skip-tdd]` first line, appends to `HOTFIX_LOG.md` with author + files + Rationale. Auto-stages the log so the audit entry lands in the same commit. |

---

## §7 — Tooling pins (project-specific; user CLAUDE.md covers shell/PATH)

- **Bun 1.3.5** (plan-pinned per impl plan execution rule 4). WSL has 1.3.14 installed; drift is benign for Tier 5 work — re-pin if a regression appears: `curl -fsSL https://bun.sh/install | bash -s "bun-v1.3.5"`.
- **Test framework: `bun:test`** everywhere. NOT Jest. NOT Vitest globals. ESLint custom rules + test-quality lint are scoped to `tests/**/*.test.ts` only.
- **Hook scripts** use Bash + PowerShell mirrors (Phase 1 ships both). Wildcard matcher `".*"` with internal tool-name dispatch — never inline `node -e` JSON.
- **GitHub Actions** Bun pin: `bun-version: 1.3.5` in every workflow YAML (not `latest`).
- **`@avcodes/facts@0.6.0`** as dev-dep; binary at `node_modules/@avcodes/facts/bin/facts.exe` (Windows) or system path (Linux). The repo's `facts:check` script wires to this binary. WSL postinstall is brittle — may need `npm i -g @avcodes/facts` for a usable Linux global.
- **TDD Guard** at `tdd-guard@1.6.8` — see [[tdd_guard_strict_policy]] memory entry for why the wrapper stays strict.
- **MCP servers:** `typescript` (project, points to `node_modules/.bin/typescript-mcp` on Linux), `perplexity` (user, tokenless mode), `tree-sitter` (project, Linux venv), `playwright` (project, `bunx playwright`).

---

## §8 — Hard invariants for THIS project (additive to user CLAUDE.md "what NOT to do")

A. **Never touch `.facts` or `.facts.staging` directly.** Use `bun run facts:stage/promote/demote`. The protect-facts hook will block you anyway, but the discipline matters.

B. **Never blanket `facts check`.** Always scope via `--section`, `--tags`, or `<id>`. Running bare `facts check` is wasted compute and often fails on pre-existing manual facts.

C. **Never `git push` without explicit user authorization,** per [[ash_push_policy]]. Every push requires a fresh instruction.

D. **Never `git add -A` / `git add .`.** Always stage explicit file lists per task. Cross-environment artifacts (precompact.ps1, stop.ps1, .gemini/) must not be accidentally staged.

E. **Never `--no-verify`** on commits. Hooks exist for a reason. Use `[skip-tdd]` commit-msg marker for genuine production hotfixes — it's audited to `HOTFIX_LOG.md`.

F. **Never relax TDD Guard's wrapper to advisory mode.** Audit trail: commit `98f9c1f` was reverted by `e99047e` after explicit user direction. See [[tdd_guard_strict_policy]].

G. **Never toggle `.claude/tdd-guard/data/config.json` `guardEnabled` to `false` per-task to "get work done".** That's codex's Phase 2 anti-pattern. Right answer is the bun:test reporter shim — see `PHASE5_RESUME_PROMPT.md` §3.1.

H. **One phase = one commit.** Hotfixes for completed phases commit as `fix(tier5-phase-N): ...`. Subphase work (e.g., the shim) commits as `feat(tier5-tdd-guard): ...`.

I. **Co-Authored-By line uses current session model.** This session: `Claude Opus 4.8 <noreply@anthropic.com>`. Prior session example: `Claude Sonnet 4.6 <noreply@anthropic.com>`. Check the in-session model header before committing.

J. **`@implemented` is a claim, not a wish.** Per AGENTIC_CONTRACT.md and the Tier 5 success metric: "Over 30 consecutive PRs, zero `@implemented` facts in `.facts` whose command (a) points at a non-existent file, (b) is a trivially-passing assertion detectable by our test-quality lint, or (c) was promoted by an identity other than the CI bot."

K. **Master-org docs are off-limits without a separate workflow:** if `AGENT_START_BUNDLE_BASELINE.md`, `SESSION_RESUME_PRIMER_BASELINE.md`, `PROJECT_ORGANIZATION_CHECKPOINT.md`, or `FACTS_SCHEMA_BASELINE.md` exist in repo, do not edit them outside a "master organization pass". None exist currently but the policy stands per [[ash_baseline_docs]].

---

## §9 — Where to look first when stuck

- **Resume Phase 5 today:** `PHASE5_RESUME_PROMPT.md` (root) — self-contained.
- **Where the last session left off:** `SESSION_RESUME_PRIMER.md` (root) — supersedes all prior primers; captures the verification gate, the TDD Guard decision trail, the shim plan, the Phase 5 in-flight state, the open questions.
- **What Tier 5 is supposed to do step-by-step:** the impl plan (4617 lines). Phase 5 starts ~line 2506.
- **Why Tier 5 is shaped this way:** the design spec (1137 lines).
- **Why ASH exists at all + the broader architecture:** `docs/ASH_MASTER_COMPENDIUM_v3.0.md`.
- **Cross-environment / WSL2 quirks:** [[wsl2_dual_dev_environment]], [[wsl2_path_setup]], [[wsl2_port_remedies]], [[wsl2_claude_launcher]] memory entries.
- **Justin's collaboration patterns:** [[justin_collaboration_style]] memory entry — argues to choose, demands counter-argument when wrong, verification-before-completion, cross-env parity.
- **Why TDD Guard stays strict + why the shim:** [[tdd_guard_strict_policy]] memory entry + `docs/agent-docs/Claude-AutoRetry-Implementation-Report.md` §5 (launcher fix).
- **Facts ledger discipline:** [[facts_ledger_workflow]] memory entry.
- **Repo map / where is X / what breaks if I change it / WHY does it exist:** start at `docs/INDEX/MASTER-INDEX.md` (god-nodes, flows, subprojects, governance), then `docs/INDEX/REPO-TREE.md` (annotated tree) + `docs/INDEX/WHY-LEDGER.md` (architectural provenance). **When to query which graph instead of grepping:** `docs/agent/knowledge-graph.md`.

---

## §10 — Session start checklist (first 60 seconds)

```bash
# 1. Verify CWD (should be /home/justin/projects/CanonClaw)
pwd

# 2. Verify branch + HEAD
git log --oneline -3
git status --short | head -20

# 3. Verify test baseline
bun test tests/scripts/ tests/tier5/hooks/ 2>&1 | tail -3
# Expected: 42 pass / 1 fail (intentional RED in eslint-rules)

# 4. Verify TDD Guard state
cat .claude/tdd-guard/data/config.json
# Expected during shim subphase: {"guardEnabled":false}

# 5. Pick the right entry doc
#    - Resuming Phase 5: open PHASE5_RESUME_PROMPT.md
#    - General context: open SESSION_RESUME_PRIMER.md
#    - Starting fresh on something else: re-read this CLAUDE.md
```

If `pwd` shows `/mnt/c/...`, exit and re-launch with `cgc` (PowerShell or zsh function). See [[wsl2_claude_launcher]].

---

## §11 — Documentation-First Protocol (Systems Code Intelligence)

Agents are explicitly forbidden from writing Rust/Go code or Syscall wrappers from memory. You MUST verify exact contracts first.

1. **Rust:** Use context7 to resolve crates, docs-rs for trait impls, and rust-analyzer MCP for diagnostics.
2. **Go:** Use context7 for external packages and fetch pkg.go.dev for signatures.
3. **Syscalls:** Use man-pages (if available) or fetch kernel reference URLs.
4. **Architecture:** Use sequential-thinking MCP to record reasoning in specs before implementation.

---

## §12 — Mandatory Safety Rules (Systems Quality)

### Rust Safety
- Never use unwrap() or expect() in non-test code. Use ? or explicit match.
- Never write unsafe {} without a // SAFETY: comment explaining the invariant.
- Never use std::process::Command with shell=true. Always use argv[] arrays.
- Always handle tokio::spawn errors. No fire-and-forget tasks.
- Always use atomic file writes: write to .tmp then fs::rename().

### Go Safety
- Always check errors. _ = err is forbidden.
- All cancelable operations take a context.Context as first argument.
- Mutex unlocks must use defer.
- Every goroutine must have a clear owner and a cancellation path.

---

## §13 — OpenSpec ↔ .facts Integration Protocol

OpenSpec handles the PRE-IMPLEMENTATION spec layer. `.facts` handles the POST-IMPLEMENTATION evidence
layer. The ONLY sanctioned writers are `bun run facts:stage`/`facts:promote`/`facts:demote` (never a raw
append or bespoke script). `.facts.staging`, evidence blocks, and `promoted_by` are CanonClaw's **Tier-2
layer** over the `@avcodes/facts` CLI — the CLI itself has no native staging/promotion/evidence concept
(it only has `at`/`rt` tag ops + `check`). The fact lifecycle tag transition is `@spec → @implemented`;
**`[CI-RATIFIED]` is NOT a literal tag** — it names the evidence-block state written by the Phase 7 bot.

### The Full Lifecycle
1. **Propose:** `/opsx:propose "<feature>"` → `openspec/changes/<feature>/{proposal,design,specs,tasks}.md`.
   `openspec/config.yaml` mandates a `bun run facts:stage … --spec openspec/changes/<feature>/specs/<x>.md`
   sub-task per capability.
2. **Stage:** `/opsx:apply` runs `facts:stage` → entry in `.facts.staging` (tag `spec`, with `--spec` back-ref).
3. **Implement + local-promote:** TDD-green, then `bun run facts:promote <id>` → `.facts.staging` → `.facts`
   (tag `spec`→`implemented`, evidence `promoted_by: local-promote`). Never hand-edit a tag.
4. **Verify (LOCAL gate — not ratification):** `/opsx:verify` runs `openspec validate --strict` + scoped
   `bun run facts:check --tags <cluster>` + `bun test`. Mutates nothing canonical; authorizes archival.
   It is a CanonClaw-local command (`.claude/commands/opsx/verify.md`); the OpenSpec `core` profile ships
   no `verify`.
5. **CI ratification (the trust boundary):** on merge, `.github/workflows/promote-facts.yml` runs
   `scripts/ci-promote-facts.ts` under the `facts-bot[bot]` GitHub-App identity, re-verifying every staged
   fact and rewriting it into `.facts` with an evidence block (`promoted_by: facts-bot[bot]`). This — NOT
   `/opsx:verify` — is "CI ratification".
6. **Archive:** `/opsx:archive` applies delta specs to `openspec/specs/` and moves the change to
   `openspec/changes/archive/<date>-<name>/`.

---

## §14 — Linux Kernel Development Protocol (kerneldev-mcp)

You have access to 37 tools (mcp__kerneldev__*) for kernel orchestration.
- **Config:** Use list_config_presets + get_config_template. Validate with validate_config.
- **Build:** Use build_kernel (no manual make). Prep with generate_build_config.
- **Test:** Use device_pool_setup + device_pool_snapshot before booting.
- **Cross-MCP Synergy:** Use kerneldev-mcp for orchestration, but pivot to narsil-mcp to trace C symbols and fetch to read Kernel ABIs.
