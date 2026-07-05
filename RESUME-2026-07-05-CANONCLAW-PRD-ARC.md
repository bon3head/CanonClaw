# RESUME PRIMER — CanonClaw Whole-System PRD Arc (2026-07-05, session e743417e)

> **Read order on resume:** this file → `WORK_STATUS.md` (raw ledger, ALL findings/verdicts/arbiter
> synthesis) → `docs/agent-docs/2026-07-05-ORCHESTRATION-STACK-RECONCILIATION.md`. Supersedes nothing
> else; SESSION_RESUME_PRIMER.md still covers the Tier-5/Phase-7 arc (which is DONE).

## Exact resume point
Grounded-architecture-validation loop for the whole-system PRD is **complete through arbiter synthesis**
(recorded in WORK_STATUS.md §ARBITER SYNTHESIS). **Next single action: write the hardened PRD** at
`docs/superpowers/specs/2026-07-05-canonclaw-freeapi-harness-prd.md` directly from the ledger —
all atoms validated, no further recon needed. Then per-wave `/opsx:propose` changes (openspec/ exists:
changes/, specs/, config.yaml). Build steps remain operator-gated; W1 S0 smoke is first authorized build.

## Session successes (all verified with fresh output)
1. **Phase-7 D6 COMPLETE + committed `40395f2`** — facts-promote.ts writers→sidecar; gates 3/3, 239/239,
   555/555. Phase-7 D1–D6 all done. Task #9 completed.
2. **Orchestration reconciliation committed `e62f94e`** (docs/agent-docs/2026-07-05-ORCHESTRATION-STACK-
   RECONCILIATION.md) — New-API-as-primary rejected; LiteLLM stays per ADR-0004; ai-hub-manager occupies
   All-API-Hub role; headless = claudeCodeAdapter behind executorPort.
3. **PRD validation clusters ALL validated** (WORK_STATUS.md): little-coder abatement DNA (Apache-2.0),
   Agent_Zero FastA2A seam (fasta2a==0.5.0), New-API checkout real at C:\_DEVELOPMENT\new-api,
   fingerprinting prior art (LLMmap/llm-verify/GateScope; limits documented), OpenRouter free-tier
   reality (20rpm; 50/day or 1000/day after one-time $10; **extra accounts/keys do NOT raise limits**).
4. **Operator corrections logged** (WORK_STATUS.md §ALIGNMENT LEDGER): OpenRouter "agents w/ abatement
   baked in" refuted→reframed; multi-account capacity refuted (provider-DIVERSITY is the multiplier);
   "port all HD code now" sequenced into spec-gated waves W0–W6.
5. **Context-clogging hook removed**: UserPromptSubmit governor wiring deleted from
   .claude/settings.local.json (script kept for Opus sessions). SessionStart banner kept.
6. Memory updated: inference_rotation_not_wired (litellm IS installed in .venv).

## Open issues (carry forward)
- **Perplexity MCP tokenless = DEAD** (answer:null on all queries incl. trivial; 3 probes, fresh
  backend_uuid each). Session swap will NOT fix. Durable fix: PERPLEXITY_SESSION_TOKEN + CSRF token per
  docs/agent-docs/PERPLEXITY_MCP_SETUP.md. Workaround in use: built-in WebSearch (worked perfectly).
- **Bare `facts` on PATH broken** (Windows npm shim via WSL PATH append). Use `./node_modules/.bin/facts`
  or `bun run facts:*`. Consider a zsh alias or PATH ordering fix.
- **/btw content never persisted** anywhere (checked WSL slugs + Windows UNC slug
  `--wsl-localhost-Ubuntu-24-04-home-justin-projects-CanonClaw`); only empty-args invocation exists.
  Operator delivered payload manually (report + 2 prompts) — folded into WORK_STATUS.md §Inputs.
- **/insights skill does not exist** in this harness — alignment ledger + arbiter synthesis serve the role.
- Uncommitted from earlier windows (NOT this arc's): SESSION_RESUME_PRIMER.md, FABLE-SESSION-HANDOFF.md,
  OPENCODE-INTEGRATION-REFERENCE.md, claw-research KB files, .code-review-graphignore — left for the
  Tier-5 close-out pass; do not blind-commit.
- Carried operator gates: GitHub App provisioning (human), Windows parity port of hook fixes, Perplexity
  dispatch file unrun, **no push ever without fresh authorization** (~225+ unpushed commits).

## Next-session checklist (in order)
1. Write the PRD from WORK_STATUS.md §ARBITER SYNTHESIS (deliverables 1–6 structure from the operator's
   `<prompt>`: current-state audit ✔ done in ledger; architecture proposal; reuse map w/ licenses;
   redundancy verdicts; implementation plan W0–W6 w/ facts tags + red-first tests; verification appendix).
2. `/opsx:propose` the W0 change (PRD acceptance atoms → facts:stage).
3. Ratify empty facts clusters: stage `executor`/`inference`/`abatement` tags for existing+new seams.
4. On operator "build": W1 S0 smoke (.env + simple-shuffle + boot .venv/bin/litellm + one free-coder call).
5. Optionally fix Perplexity tokens; keep WebSearch as fallback.

## Key file map for this arc
- `WORK_STATUS.md` — THE raw ledger (atoms, clusters, alignment ledger, arbiter synthesis).
- `docs/agent-docs/2026-07-05-ORCHESTRATION-STACK-RECONCILIATION.md` — component verdicts (committed).
- `docs/claw-research/{little-coder,free-llm-gateway,oss-harness,master_harness_dna,kame-api-engine,crush}` —
  pattern libraries (licenses in ledger). `~/projects/Agent_Zero/agent-zero/helpers/fasta2a_*.py` — A2A seam.
- `docs/canonclaw-direction/2026-06-27-CLEANROOM-EXTRACTION.md` — free-llm-gateway+KAME extraction (done).
- ADR-0004 (gateway), ADR-0008 (evidence call-site), 2026-07-04 phase7 spec — the ratified substrate.
