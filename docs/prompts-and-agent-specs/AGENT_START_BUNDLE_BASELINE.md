# TITLE AGENT START BUNDLE BASELINE ASH / CanonClaw

## TLDR current state

CanonClaw is a hybrid two-runtime project: a Bun/TypeScript core under `src/ash-core/` (the "Antonio Sovereign Harness", ASH) and a Python FastAPI + Vue 3 Hub Manager under `stack/ai-hub-manager/`. Roughly **240 claims** live in `.facts`: ~138 `@implemented` (≈58%), ~135 `@spec` (≈40%), and 7 untagged adversarial-audit `[gate, …]` findings (≈3%) plus 12 explicitly deferred `[deferred, v2]` entries.

The most mature areas are the **bash parser pipeline** (parse → extract → checkSemantics, fully Phase 2/3 implemented), the **TS↔Python bridge** (Phase 4 sidecar + AshBridgeClient + FastAPI ash router + Playwright golden path), the **Hub Manager backend phases 8.1–11** (health, telemetry, memory gateway, routing, guard/HITL, sequence/engine, payload + log ring buffer + error contract), and the **identity layer** (Ed25519 JWS + JWE A256GCM nested tokens with categorical CVE-2026-44118 mitigation).

The most speculative areas are the **deep ASH architecture stages 2.10–9** (DWM semantic hashing, soft-landing state machine, repo obscuration, isolation protocols, privacy vaults, audit & state replay, swarm architecture, brutalist UI, modular decomposition — ~44 `@spec` facts that all reference tests that do not yet exist) and the **categorical-superiority e2e gate** (only 1/22 of the 8 spec gates + 12 deferred v2 + 1 bridge-orchestrator wiring is currently green).

Critical gates currently in place: the bash gate behind the `ASH_BASH_GATE` flag (fires at both `approve()` and `dispatch()` for defense-in-depth), the BoundaryGuard with atomic mount-namespace TOCTOU defense, the HMAC-SHA256 domain-separated payload binding, the Merkle hash-chain Phase 6 audit primitive, and the Bun sidecar + FastAPI proxy with fail-closed AshBridgeError → HTTP 502 on any sidecar failure.

## Invariants and constraints

The following invariants are non-negotiable. They are derived from `.facts`, `ASH_MASTER_COMPENDIUM_v3.0.md`, and `AGENTIC_CONTRACT.md`.

### Hardware envelope (hard ceiling)

- GPU: NVIDIA RTX 3070 Ti, **8GB VRAM** (GDDR6X). Models load strictly sequentially; one must unload before the next loads.
- RAM hub: 512MB dedicated orchestrator RAM.
- Host: WSL2 / Windows 11. CPU available for POPCOUNT / bitwise DWM operations.
- Network: isolated (`network: "none"` via bwrap/bubblewrap on the Linux deployment target).

### Cryptographic & identity invariants

- Every SUBAGENT_TOKEN is a nested **signed-then-encrypted** token: Ed25519 (EdDSA) JWS inner layer + JWE A256GCM outer wrap.
- IdentityAnchor derives authority **solely** from the verified Ed25519 signature. Any caller-supplied is-owner header is ignored (this is the categorical CVE-2026-44118 mitigation).
- Capability tokens are one-time use. Post-issuance claim mutation fails verification.
- Capability sets are cryptographically derived from the token signature, replacing boolean isOwner flags.

### Memory & flywheel invariants

- The 9-stage flywheel runs in this exact order: cluster, canonicalize, strengthen, decay, prune, promote, refine, id-gaps, recompute-salience.
- Lesson retrieval is capped at `TOP_K_LIMIT = 4` to prevent noise-swarm contamination.
- Only evidence-verified facts are promoted into the sovereign semantic graph.
- Worker traces never enter sovereign semantic memory (hierarchical memory isolation, <0.78% ASR target).
- KO Compiler enforces **snake_case** normalization for all predicates so `likes_python` and `prefers_python` never both exist for one relation.
- Hash-based retrieval accuracy stays at 100% beyond 10,000 extractions.

### Execution & security boundaries

- **argv-only** dispatch. `shell: true` is architecturally rejected, not configurable. Shell metacharacters (`$(...)`, heredoc, `&&`) are literal strings when passed as argv entries.
- Bash payloads pass through `parseShellCommand → extractSimpleCommands → checkSemantics` when `ASH_BASH_GATE=on`. Fail-closed on parse failure, too-complex, parse-unavailable, or semantic rejection. Surfaced via `SafetyError`.
- HITL payload-binding digest is **HMAC-SHA256** over a length-prefixed canonically-ordered encoding of (action_class, target, payload). Plain SHA256 concatenation is rejected.
- Heredoc expansion (`<<-EOF`) is rejected before execution.
- **Sandbox subagents** launch with `--unshare-net` + `LANDLOCK_SCOPE_ABSTRACT_UNIX_SOCKET=false`. No outbound routes; only loopback to the ASH control plane. Outbound connection attempts trigger immediate sandbox kill with audit record.
- **No new check-semantics rules in v1.** Phase 5 locked the SCOPE-not-EXTEND decision: the 12 deferred v2 attack classes (egress, audit-log, header, /proc/self/mem, zsh setopt, infinite loop) stay deferred. Do not extend the gate without explicit human authorization.

### CPQ (Code-Provenance Quotient)

- `CPQ = |lines with verified provenance receipt| / |total specification lines| ≥ 0.95` before any module is promoted to DEFINITIVE status. Below 0.95 a module remains SPECULATIVE and cannot authorize tool execution.

### Module-boundary invariants

- No module under `src/ash-core/` exceeds **1500 lines** (modular decomposition spec).
- Agent recursion depth is capped at **2 levels** to bound VRAM growth from nested subagents.
- Every skill artifact passes SHA-256 checksum verification against the Agent Bill of Materials (ABOM) before initialization.

### Operational invariants

- **Never push without explicit human instruction.** `git commit` is allowed; `git push` requires explicit confirmation.
- **Never skip hooks** (`--no-verify`).
- **Never run a blanket `facts check`** — always scope by `--tags`, `--section`, or `<id>`.
- **Never silently mutate `.facts`** to make a failing command pass. Fix the underlying code, or open a refinement loop with a human.

## Facts + TDD overview

| Subsystem | Lifecycle mix | Test backing | Priority signal |
|---|---|---|---|
| ASH bash parser + check-semantics + ApprovalGate bash gate | ~12 implemented | Full `bun test tests/ash/safety/bash-parser/*` + `bash_gate.test.ts` + `check-semantics.test.ts` + `stress-pathological.test.ts` + mirror SHA256 enforcement | **MAINTAIN** — categorical strength of the project |
| Hub Manager backend phases 8.1–11 (health, telemetry, memory, routing, guard/HITL, sequence/engine, payload + log ring + error contract) | ~22 implemented | Per-router `pytest tests/backend/test_*.py` + e2e `pytest tests/e2e/*` | **MAINTAIN** — production-grade |
| Hub Manager Vue frontend phases 9 + 11 | ~13 implemented | `vitest run tests/*` (44 / 0) + 1 Playwright golden path | **MAINTAIN** |
| Phase 4 TS↔Python bridge (sidecar + AshBridgeClient + ash router + integration) | 4 implemented + 1 spec deferred (orchestrator wiring) | `bun test tests/ash/bridge/sidecar.test.ts`, `pytest tests/backend/test_ash_bridge.py`, `pytest tests/integration`, `pytest tests/backend/test_ash_router.py`, `npx playwright test` | **PROMOTE** — wire AshBridgeClient.approve into run_state.execute_run (Phase 5b deferred) |
| Identity & auth (Ed25519 JWS + JWE, CVE-44118 mitigation, capability bitmask, role isolation) | 6 implemented + 2 amendments implemented | `tests/ash/auth/*.test.ts` (each fact has its own test file) | **MAINTAIN** |
| 9-stage memory flywheel | 6 implemented | `tests/ash/memory/*.test.ts` | **MAINTAIN**, but flywheel e2e (line 759) is still `@spec, e2e, gate` |
| Categorical-superiority e2e gate | 1 implemented + 8 spec gate + 12 deferred v2 | Only the bridge's ash router proxies to a real check; the 8 spec-gate test files at `tests/ash/e2e/*.test.ts` do not exist | **HIGHEST PRIORITY for final mandate** — promotion of these 8 + selection of which deferred-v2 classes to bring into v1 is the next strategic frontier |
| ASH Stages 2.10, 2.11, 2.12, 3, 4, 5, 6, 7, 8, 9 (deep architecture) | ~44 spec | Test files do not exist | **PRIORITIZE** by AGENTIC_CONTRACT major-phase order; mostly v2 work |
| Adversarial audit `[gate, …]` findings (7 entries) | 0 lifecycle, all open | Test files do not exist | **TRIAGE** — promote to `[spec, gate, …]` and slot into a phase |
| `## ash stage 2.4` quote validators (line 451) | implemented (promoted 2026-05-24) | `tests/ash/safety/quote_validators.test.ts` — 11/11 pass, verified during the workflow demo run | **DONE** — see `DEMO_FACT_WORKFLOW_RUN.md` |

**Prioritization rule of thumb (per AGENTIC_CONTRACT.md):**
1. Categorical-superiority e2e gate facts come first. ASH cannot be declared "the best architecture" until that section is fully green.
2. Bridge orchestrator wiring (line 866) is next — it gates the gate from being callable in the run flow.
3. Adversarial audit `[gate, …]` findings should be triaged into named phases.
4. Deep-architecture ASH Stages 2.10–9 are the long-tail v2 roadmap.

## Current session context

### Branch and phase

- **De-facto trunk:** `stage3-hub-manager`. The repo has no `main` branch — verify before any PR base selection.
- **Current working branch (2026-05-25):** `test/facts-ci-demo`. Holds the Facts-Driven CI Epic (Phase 1 + Phase 2 + the 2026-05-25 ci.yml restructure). Pushed to origin; awaiting human authorization for a PR into `stage3-hub-manager`.
- Other recent branches: `feature/ash-bridge-v1` (Phase 4 bridge work per `AGENTIC_LOOP_5-23.md`), `stage3-hub-manager` (Phase 3 close-out per the prior primer).
- Per project rule (`ash_push_policy`), `git push` requires explicit human instruction every time, even after a previous push was authorized.

### Phase status

- **Phase 2 (Bash AST Parser)** — CLOSED. 7 implemented facts (lines 812–832), `bun test tests/ash/safety/bash-parser/` green.
- **Phase 3 (AST Lab Ingestion + Mirror Enforcement)** — CLOSED. 5 implemented facts (lines 834–849): mirror SHA256, checkSemantics port, bash gate wire-up, stress-pathological, zeroizing GC flake fix.
- **Phase 4 (TS↔Python Integration Bridge v1)** — CLOSED. 4 implemented (sidecar, AshBridgeClient, integration, ash router) + 1 spec deferred (orchestrator wiring, line 866).
- **Phase 5 SUB-E + SUB-F (Categorical-superiority gate setup)** — CLOSED per `AGENTIC_LOOP_5-23.md` GATE 0/1/2/3 all `[x]`. Commits: `f9f7474` (SUB-E ash router + Playwright golden path), `4f59bca` (Perplexity port→url flake fix), `6da9da9` (code-quality review fixes), `56146d9` (SUB-F 12 deferred-v2 entries + line-825 split + final work-status).
- **Phase 5b (planned but not started)** — Wire AshBridgeClient.approve into `backend/services/run_state.execute_run` so the run flow actually invokes the Bun gate before sandbox dispatch.

### Major commits worth knowing (chronological tail)

- `34955ac` feat(ash-lab): mirror enforcement + deterministic optimization toolkit (Phase 3 Steps 1 + 1.5 + 1.6)
- `bf17db1` feat(bash-parser): port checkSemantics post-argv safety layer (Phase 3 Step 2)
- `89f401b` feat(approval-gate): wire bash-parser pipeline behind ASH_BASH_GATE flag (Phase 3 Step 3)
- `4e32505` test(bash-parser): pathological-input stress-test for the full pipeline (Phase 3 Step 4)
- `ebd5c1a` fix(vault): de-flake FinalizationRegistry memory-zeroization test (Phase 3 Step 5)
- `f9f7474` feat(phase5): SUB-E API golden-path — FastAPI ash router + Playwright HTTP test
- `4f59bca` fix(phase5): Playwright port→url flake (HTTP-readiness vs TCP-bind race)
- `6da9da9` refactor(phase5): SUB-E code-quality review fixes
- `56146d9` docs(phase5): SUB-F — .facts deferred entries (12) + line-825 split + final work-status
- `6a0d808` docs(phase5): close out AGENTIC_LOOP — GATE 2 and GATE 3 evidence
- `6c3a7b9` docs: add session resume primer for design phase
- `40dcfab` docs(specs): add E2E UI testing and secure test-auth policy

### Known deferred or next-decision items

- **Push / PR / merge decision** for `stage3-hub-manager` and `feature/ash-bridge-v1` — both branches are local-only. Human must decide.
- **Visual lab sanity-check at `/lab` route** — Phase 3 hotfix `751f54e` was based on a screenshot; Claude could not verify visually. Open `cd stack/ai-hub-manager/frontend && npx vite dev` and inspect.
- **Phase 5b orchestrator wiring** — wire `AshBridgeClient.approve` into `backend/services/run_state.execute_run` before sandbox dispatch.
- **Phase 5 Section C Playwright (deferred)** — the 12 deferred-v2 stubs ARE NOT executable in CI. The pytest matrix marks them `@pytest.mark.skip` + `@pytest.mark.deferred` with empty pass bodies (locked decision; do not change to `xfail`).
- **Adversarial audit findings triage** — the 7 `[gate, …]` untagged entries need to be promoted to `[spec, gate, …]` and assigned to a phase.

### Claims that may be stale

- **CLAIMED** backend tests at 392/0 (Phase 3 close-out) and 67/0 (Phase 5 SUB-E close-out). Re-verify with `bun test tests/ash tests/ui` and `cd stack/ai-hub-manager && uv run pytest tests/backend -q` before acting.
- **CLAIMED** frontend vitest at 44/0. Re-verify with `cd stack/ai-hub-manager/frontend && npx vitest run` before acting.
- **CLAIMED** Playwright at 1/0 (single api-golden-path). Re-verify with `cd stack/ai-hub-manager/frontend && npx playwright test`.
- **CLAIMED** `outputs/project-state-inventory.md` numbers (90 implemented / 82 spec / 7 gate from 2026-05-21) are now stale; trust the current `.facts` count (~138 / ~135 / 7).

## Operational rules for agents

1. **Read this bundle and `docs/agent-docs/HOW-TO-USE-FACTS.md` before implementing anything.** No exceptions.
2. **`.facts` is authoritative.** When code, compendium, inventory, primer, or any other doc disagrees with `.facts`, treat `.facts` as the truth and update the other doc.
3. **Operate in `.facts` read-only mode by default.** Do not run `facts add` / `edit` / `remove` / `at` / `rt`. Propose `.facts` changes as prose in your response and let a human or a designated maintenance session apply them.
4. **Always scope `facts check`** by `--tags`, `--section`, or `<id>`. Never run the blanket form.
5. **Use the `tools/facts-env.bat` wrapper** so the CLI runs from the project root with the correct PATH. Do not invoke `facts.exe` directly from arbitrary cwds.
6. **Read `docs/prompts-and-agent-specs/FACT_AUTHORING_GUIDE.md`** before adding or editing any entries in `.facts`. This ensures correct shape selection, tag taxonomy, and section placement.
7. **Cross-reference fact IDs in commit messages and `.facts` updates.** Commit messages should end with `(Resolves Fact ID: <id>)` where applicable. This creates the bidirectional cryptographic link between code and ledger.
8. **Use MCP grounding for big decisions.** TypeScript MCP and tree-sitter MCP for code-shape questions; Perplexity MCP for novel toolchain decisions, recent CVE landscapes, library best practices, and any choice with safety/security consequences (per `CLAUDE.md` and `docs/agent-docs/HOW_TO_USE_PERPLEXITY.md`).
9. **Never push branches without explicit human instruction.** Never skip pre-commit hooks (`--no-verify`). Never force-push to main/master.
10. **Verification before completion.** Before claiming any work is done, run the relevant scoped tests, capture the output, and cite specific evidence. Per `superpowers:verification-before-completion`: evidence before assertions, always.
11. **Categorical-superiority is the final bar.** ASH may be declared "the best architecture" / better than OpenClaw **only** when `## ash categorical superiority — e2e` is fully green per `AGENT_CONTRACT.md` final mandate. Until then, no completion claim is valid.

## **CI & Automation Behavior**

The repo runs three coherent CI workflows. All target `stage3-hub-manager` (de-facto trunk) and `main` (does not exist yet but listed for forward-compat).

| Workflow | Purpose | When it fires |
|---|---|---|
| `ci.yml` (3 jobs: `ash-core`, `hub-manager backend`, `bridge integration`) | Code-level subsystem tests | PR + push to trunk, per-job `paths:` filter |
| `facts-consistency.yml` (`Facts Consistency Check`) | Baseline docs ↔ `.facts` drift gate | PR + push to trunk, scoped paths |
| `facts-driven-tests.yml` (`facts-driven-tests`) | Per-fact gate: every in-scope `@implemented` Shape A fact must point at a test file that exits 0 | PR to trunk, scoped paths |

### **How to behave when `.facts` changes:**
1. **Sync Baselines:** Run `bun run facts:sync` (alias for `bun run scripts/recompute_facts_baselines.ts`) to update counts and tables in baseline docs.
2. **Verify per-fact gate:** Run `bun run facts:tests` locally to confirm every in-scope `@implemented` Shape A fact still resolves.
3. **Review Diffs:** Verify that numerical changes in Markdown files match your intent.
4. **Commit Together:** Always commit updated baseline docs in the same commit as your `.facts` changes.

### **What to do if `facts-consistency` fails in CI:**
1. **Pull Latest:** Ensure your local branch is up to date.
2. **Run Sync:** Execute `bun run facts:sync`.
3. **Push Fix:** Commit updated baselines and push.

### **What to do if `facts-driven-tests` fails in CI:**
1. **Read the inline annotation** on the relevant `.facts` line in the PR's "Files changed" tab. `::error::` means blocking; `::notice::` is informational.
2. **Fix the code or test** so the fact's command exits 0, OR **demote the fact** back to `@spec` per `FACT_WORKFLOW_PATTERN.md`.
3. **Re-run `bun run facts:tests` locally** before re-pushing.

**Installation:** Run `bun run scripts/install_hooks.ts` once per clone to enable pre-commit warnings.

For the full operational guide (including the §8 CI Architecture Overview), see: `docs/agent-docs/FACTS_CI_WORKFLOW_GUIDE.md`
