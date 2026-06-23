---
created: 2026-06-20
last-updated: 2026-06-20
session-end-reason: user traveling / Claude session frozen / WSL connection freeze
updated-by: Antigravity (Gemini 3.5 Flash)
purpose: Read this FIRST on next session start. Supersedes all prior primers.
authoritative-for: SP3 Decoupled Integration — completion and live environment execution
---

# SESSION RESUME PRIMER — Decoupled Inference & Execution Integration
## Branch: `feature/tier5-agent-integration` (NOT pushed)

This is the single canonical resume doc. Read this first to align on the current state, verification gates, local environment setups, and next steps.

---

## TL;DR — Where We Are Right Now

We have successfully implemented and verified the entire **SP3 Decoupled Implementation** (Commits `787b1e0` through `9eebeaa`).
All **pure TypeScript adapters and core logic are complete** and verified by tests:
1. **Free-Only Model Guard** (`freeOnlyGuard.ts`).
2. **InferencePort + LiteLLM Adapter** (`LiteLLMAdapter.ts`).
3. **ExecutorPort + OpenCode Headless Adapter** (`OpenCodeAdapter.ts`).
4. **Plan-Execute Loop** (`planExecuteLoop.ts` + `runGatedTask.ts` enforcing failing-test-first).
5. **A0 Legacy Adapter** (`a0Adapter.ts` mapping legacy Agent Zero).
6. **validateStage Agentless Gate** (`validateStage.ts` with majority voting and regression selection).

The **local WSL2 environment is now fully configured** for the remaining live execution tasks, but **WSL is currently frozen** (connection error `Wsl/Service/0x8007274c` occurred during the last run).
- **First Recovery Step:** The operator or resuming agent must restart WSL. Run `wsl --shutdown` on the Windows host, and then launch the WSL terminal to restore command execution.

Once WSL is restored, the environment is ready:
1. **LiteLLM proxy:** Installed inside the WSL virtual environment at `/home/justin/projects/CanonClaw/.venv/bin/litellm` (version `1.89.2`) with all proxy dependencies (`websockets`, `boto3`, etc.) successfully configured.
2. **OpenCode CLI:** Cloned and compiled inside WSL. The compiled executable is at `docs/claw-research/oss-harness/opencode/packages/opencode/bin/.opencode` and runs successfully.
3. **Developer Keys:** The credentials file exists at `/mnt/c/_DEVELOPMENT/.secret/accs_n_keys_AI.txt`.

We have authored and saved specific steering and monitor prompts in:
- `docs/CANONCLAW-RESUME-PROMPT.md` (Main resume prompt).
- `docs/CANONCLAW-GOAL-LOOP-PROMPTS.md` (For `/goal` and `/loop` monitor).
- `docs/CANONCLAW-TASK-2.3-STEERING-PROMPT.md` (For `A0Adapter` verification and pulled repo references).
- `docs/CANONCLAW-EXTREME-REVIEW-PROMPT.md` (For final master verification).

---

## §1 — Verification Gate (Run First, No Exceptions)

Run these commands in WSL2 to confirm the state:

```bash
git log --oneline -5
git status --short
bun test
cat .claude/tdd-guard/data/config.json
```

**Expected Status:**
- **HEAD commit:** `9eebeaa feat(sp3-inference): LiteLLM proxy config + [ENV] runbook (free-only, env-ref keys)`
- **Working Tree:** Clean except for newly written resume/prompt files and `.gitignore`.
- **Test suite:** All SP3 and factsheet tests pass cleanly.
- **tdd-guard configuration:** `{"guardEnabled":true}` (strict TDD is enabled).

---

## §2 — Immediate Next Steps (The Resumption Action Plan)

The next Claude session must execute the following tasks in order:

### 1. Restore WSL Distro Connectivity
- Since WSL is hanging (error `0x8007274c`), run `wsl --shutdown` in Windows PowerShell, and then boot the Ubuntu-24.04 shell again.

### 2. Boot the LiteLLM Proxy [ENV]
- **Command:** `source .venv/bin/activate && litellm --config infra/litellm/litellm-config.yaml`
- **Credentials:** Point the proxy at the keys in `/mnt/c/_DEVELOPMENT/.secret/accs_n_keys_AI.txt` (only pass in-shell; do not commit keys).
- **Verification:** Run `curl http://localhost:4000/v1/models` and check the `/ui` dashboard to verify rotation and free model routing.

### 3. Run Live OpenCode Smoke [ENV]
- **Action:** Run the compiled OpenCode binary (`docs/claw-research/oss-harness/opencode/packages/opencode/bin/.opencode`) in a temp worktree against the LiteLLM proxy and verify it extracts the git diff and compiles successfully.

### 4. Execute the Extreme Review Pass
- **Action:** Feed the instructions in `docs/CANONCLAW-EXTREME-REVIEW-PROMPT.md` to Claude to validate code quality (lints, expects check), architectural strength (Gentleman's book Hexagonal checks), Perplexity validation of external schemas, UI/UX polish (terminal formatting, setup commands), and E2E robustness.

---

## §3 — Reference Documents Index

Refer to these authoritative documents for guidance:
- **Directives & Context:** [CANONCLAW-DIRECTIVES-AND-CONTEXT.md](file:///Ubuntu-24.04/home/justin/projects/CanonClaw/docs/canonclaw-direction/CANONCLAW-DIRECTIVES-AND-CONTEXT.md) (The Architectural Law).
- **Adoption Ledger:** [ADOPTION-LEDGER.md](file:///Ubuntu-24.04/home/justin/projects/CanonClaw/docs/canonclaw-direction/ADOPTION-LEDGER.md) (Port/Adopt decisions for OSS).
- **Findings Log:** [FINDINGS-LOG.md](file:///Ubuntu-24.04/home/justin/projects/CanonClaw/docs/canonclaw-direction/FINDINGS-LOG.md) (Dated research logs, check Entry L for SP3 details).
- **Master Plan:** [2026-06-20-canonclaw-direction-master-plan.md](file:///Ubuntu-24.04/home/justin/projects/CanonClaw/docs/superpowers/plans/2026-06-20-canonclaw-direction-master-plan.md).
- **Harness Manifest:** [MANIFEST.md](file:///Ubuntu-24.04/home/justin/projects/CanonClaw/docs/claw-research/oss-harness/MANIFEST.md).

---

## §4 — Key Architectural Verification Protocols (Invariants)

- **Perplexity & Context7 MCP:** Use these before configuring external schemas (LiteLLM settings, OpenCode JSON output, Agentless majority vote logic) to ensure exact correctness.
- **Gentleman-Book MCP:** Verify clean architecture rules before completing designs. Ensure the domain stays pure, adapters manage all system I/O, and the orchestration loop remains prompt-injection resistant.
- **No Credentials Committed:** Never write API keys or raw tokens into any version-controlled file.
