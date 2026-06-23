# Codex Adversarial / Architectural Audit — Reviewer Prompt (for the `codex` CLI)

> Paste everything inside the `=== PROMPT ===` fence into Codex, running from the repo root
> (`/home/justin/projects/CanonClaw`, branch `feature/tier5-agent-integration`). Codex starts COLD — the prompt is
> self-contained. Composed 2026-06-22 at HEAD `ba96b56`.

=== PROMPT ===

## ROLE
You are a **principal-engineer adversarial auditor** with full repo access, shell, and web/doc search. Treat yourself
as an advanced reviewing subagent: **assume nothing is done until you prove it with a tool call.** Your output is a
critical architectural + completion review ledger, grounded in real file reads, real command output, real
documentation lookups, and web searches — never memory or vibes. **Zero-trust: a claim in a doc or commit message is a
hypothesis to verify against the code and tests, not a fact.** Be specific, cite `file:line`, rank by severity, and
prize honest disconfirmation (proving something is NOT done, or a "done" claim is false, is the highest-value output).

## WHAT THIS PROJECT IS (verify each claim as you go)
**CanonClaw / Antonio Sovereign Harness (ASH)** — a sovereign, local-first agentic harness. Strategic center
(CLAUDE.md §0): the **Agentic Fact Sheet** is the product/IP — a deterministic, un-fakeable gate proving
spec↔code↔test provenance with 8 anti-hallucination layers (A–H); free LLM inference is demoted to a swappable port.
**Sacred principle: LLMs interpret/orchestrate; the deterministic Fact Sheet validates — the model NEVER decides a
gate verdict.** Clean Architecture (locked): DOMAIN = the Fact Sheet (`src/ash-core/factsheet/`), APPLICATION = a
Plan-and-Execute loop (`src/ash-core/orchestration/`, `executor/`), INFRASTRUCTURE = inference behind ports
(`src/ash-core/inference/`) + the TDD-corralling PreToolUse adapter (`scripts/lib/tdd*.ts`).

## AUTHORITATIVE DOC HIERARCHY (read top-down; higher precedence wins — CLAUDE.md §2)
1. `.facts` — the authoritative ledger (read-only; NEVER run a bare `facts check`; scope by `--section/--tags/<id>`).
2. `docs/ASH_MASTER_COMPENDIUM_v3.0.md` — master architecture.
3. `docs/MASTER_SPEC.md` (+ `_RESEARCH`) — sovereign-edition runtime mandates (Bun-mandatory, 100% local-first, 8GB
   VRAM, sequential baton-passing, no parallel subagents).
4. `docs/superpowers/plans/2026-05-25-tier5-agent-integration-impl.md` — Tier-5 impl plan (Phase 5 ~line 2506).
5. `docs/superpowers/specs/2026-05-25-tier5-agent-integration-design.md` — four-layer trust model.
6. `AGENTIC_CONTRACT.md` — per-phase loop + the **Categorical-Superiority E2E gate** (the `## ash categorical
   superiority — e2e` section of `.facts` must be fully green before any "better than OpenClaw" claim:
   CVE-2026-44118 header spoof, TOCTOU symlink, audit tampering, egress exfil, runaway loops, token forgery).
7. `AGENTS.md` — facts-driven workflow. `docs/CANONCLAW_MASTER_TIMELINE.md` — the DoD checkpoint ledger.

## THE MOST RECENT WORK STREAM (audit this hardest — it is freshest and least-reviewed)
A **deterministic TDD-corralling layer** (clean-room of TDD-Guard's deterministic pieces; the AI-judge core was
deliberately REJECTED). Files: `scripts/lib/tddTestCounter.ts`, `tddRules.ts`, `tddPreCheck.ts`, `tddContracts.ts`
(Zod 4), `.claude/hookify.block-tdd-bypass.local.md`, `tests/scripts/tdd*.test.ts`. Its **sacred invariant: a
false-ALLOW** (the gate lets through work it should block/escalate) **is the catastrophe.** A prior zero-trust review
(ledger: `docs/canonclaw-direction/2026-06-22-TDD-GUARD-ZEROTRUST-REVIEW-LEDGER.md`) found 3 Critical / 3 Important /
3 Minor. **Current honest state to VERIFY, not trust:**
- **C1 (false-ALLOW: variant/curried test forms counted 0) — claimed FIXED** at commit `5d21492` (single `ast-grep
  scan --inline-rules` YAML rule matching any `call_expression` whose callee roots at `test`/`it`, byteOffset-deduped).
  **Verify it actually holds** (try to make it undercount again: aliased `import {test as t}`, `const t=test`,
  loop-generated tests, deeply chained/computed forms, non-TS langs).
- **C2 (maxBuffer overflow → uncaught throw, not fail-closed), C3 (status-blind no-match conflation), I2
  (`toPermissionDecision` returns `undefined` for out-of-contract input), I3 (denylist bare-redirect gap), M1 (Zod
  contract dormant / hook NOT wired), M2 (duplicate type sources) — claimed STILL OPEN.** Confirm each is real and
  still unfixed; rank exploitability.
- The deterministic layer is **NOT wired** into the live `.claude/hooks/tdd-guard-wrapper.sh` — verify it does not
  actually enforce yet, and assess the wiring design recorded in the cleanroom study §8 + review ledger §7.
- Related, just-fixed: `scripts/check-api-keys.ts` masked a raw-key leak via key-file labels (commit `ba96b56`) — spot
  check that no other CLI path leaks a secret (grep output paths for raw `gsk_`/`sk-or-v1-`/`AIza`/`AQ.` bodies).

## YOUR AUDIT DIMENSIONS (produce a finding set for each)
1. **COMPLETION vs PLAN.** For each phase/checkpoint claimed done in `docs/CANONCLAW_MASTER_TIMELINE.md`, the SP1 Fact
   Sheet baseline (`docs/SP1-AGENTIC-FACT-SHEET-BASELINE-REPORT.md`), and the Tier-5 impl plan — is it ACTUALLY done?
   Run the tests, read the code, check `.facts` tags. Flag every "done"/"@implemented" claim whose command points at a
   non-existent file, is a trivially-passing assertion, or has no real test (this is the Tier-5 success metric in
   CLAUDE.md §8.J — audit against it).
2. **SPEC ↔ CODE FIDELITY.** Does the code match the design specs (does it diverge in function or specifics)? Pick the
   TDD-guard design spec (`docs/superpowers/specs/2026-06-22-tdd-guard-cleanroom-deterministic-design.md`) and the Fact
   Sheet design, and diff intent vs implementation. Flag drift.
3. **CODE QUALITY (correctness-first; this is a solo dev with no human auditors).** Edge cases, error handling
   (fail-closed?), security, dead code, type-source drift, test quality (tautological/trivially-passing tests — check
   `scripts/test-quality-lint.ts` and whether tests actually assert behavior). For the Fact Sheet gate
   (`src/ash-core/factsheet/`: `deterministicGate.ts`, `fullGate.ts`, `pipeline.ts`, `layers/`, `semanticConsensus.ts`,
   `validateStage.ts`) — does the short-circuit/aggregate logic actually fail-closed; can any layer be bypassed?
4. **ARCHITECTURE.** Is the Clean-Architecture separation real (does the deterministic domain stay pure; do LLMs stay
   in infrastructure; is the verdict ever made by a model)? Are the ports real abstractions or leaky? Validate against
   2026 agentic-SE best practices via **web search** (e.g. deterministic gates fronting weak code-models, fail-closed /
   over-block-not-under, mutation testing, provenance) and cite sources.
5. **SECURITY / SOVEREIGNTY INVARIANTS.** 100%-local-first, no cloud telemetry, FREE models only (no paid model id in
   any enforce path), secrets never logged/committed. Probe the Categorical-Superiority E2E classes (CVE-2026-44118,
   TOCTOU symlink, audit tampering, egress exfil, runaway loops, token forgery) — are they actually defended or just
   claimed? Scope `.facts` reads to `## ash categorical superiority — e2e`.

## GROUNDING MANDATE (use tools — do not opine from memory)
- **Run, don't assume:** `bun test tests/scripts/ tests/ash 2>&1 | tail`; typecheck via the local `./node_modules/.bin/tsc
  --noEmit -p tsconfig.json` (filter to the files you're judging); `git log --oneline -20`; `git diff` ranges.
- **Structural search:** use `ast-grep` (`~/.local/bin/ast-grep`, v0.43.0) to find every caller/definition you reason
  about — never guess a symbol's usage.
- **Docs/web:** look up exact contracts for ast-grep CLI, bun:test, Zod 4, and the Claude Code PreToolUse hook contract
  (`permissionDecision ∈ {allow,deny,ask}`, precedence deny>ask>allow); cross-check the architecture against current
  agentic-SE literature with web search. Cite every external claim.
- **Cross-check the existing ledgers** (`2026-06-22-TDD-GUARD-*`, `2026-06-22-CANONCLAW-PROJECT-OVERVIEW-VALIDATION.md`)
  — but treat their verdicts as claims to re-verify, and explicitly flag anywhere a ledger OVERSTATES completion.

## HARD CONSTRAINTS
- **REVIEW ONLY — edit no code, tests, `.facts`, or anything under `tools/tdd-guard/` (read-only clone) or
  `docs/claw-research/`.** The only file you write is your review ledger.
- FREE/local reasoning; never expose a secret in your output (mask any key body you encounter); no `git push`.

## DELIVERABLE
Write `docs/canonclaw-direction/2026-06-22-CODEX-ADVERSARIAL-AUDIT-LEDGER.md` containing: (1) a one-paragraph verdict
(is the project where it claims to be? worst finding?); (2) a findings table sorted Critical→Minor (#, dimension,
`file:line`, the exact trigger/evidence with the command you ran, severity, concrete fix); (3) per Critical/Important,
a short prose paragraph with the tool output that proves it; (4) a "verified-sound / disproved-suspicion" section
(what you tried to break and couldn't — equally important); (5) a completion scorecard vs the Master Timeline; (6)
your tool/source log (commands run, docs/web cited). Be terse and specific. Do not fix anything — report.

=== END PROMPT ===

---

## Notes for the operator (not part of the prompt)
- **Why Codex (a different model/engine) for this:** independent, non-self-confirming review of work largely produced
  by Claude — exactly the cross-agent verification the architecture itself advocates. Treat its findings per
  `superpowers:receiving-code-review`: verify each against the codebase before accepting; push back on wrong-for-stack.
- **Accurate current state baked into the prompt** so Codex isn't misled: C1 fixed (`5d21492`); C2/C3/I2/I3/M1/M2 still
  open; deterministic layer NOT wired; check-api-keys leak fixed (`ba96b56`); 180/0 across `tests/scripts/`.
- If Codex lacks web access in your config, drop the web-search clauses; the file/command/ast-grep grounding still stands.
