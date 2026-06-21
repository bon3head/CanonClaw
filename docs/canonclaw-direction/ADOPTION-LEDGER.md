# CanonClaw — OSS Adoption Ledger (LIVING DOC)

> **What this is:** the running record of *exactly* what CanonClaw adopts, ports, or references from each
> pulled OSS repo — kept current as integration proceeds. Pull audit (URLs/SHAs/licenses):
> [`../claw-research/oss-harness/MANIFEST.md`](../claw-research/oss-harness/MANIFEST.md). Decision evidence:
> [`FINDINGS-LOG.md`](FINDINGS-LOG.md) Entries I/J/K. Updated 2026-06-20 after first-pass code ingestion.
>
> **Three verbs:** **ADOPT** = run their binary/package as a tool (no fork). **PORT** = reimplement their
> *idea* in our own TS/Go (attribute in `NOTICES.md` if code is copied). **REFERENCE** = study only.

---

## opencode (sst) — MIT — **ADOPT (primary executor)** + **REFERENCE (Layer D)**
- **Entry (headless):** `opencode run --dir <projectDir> --model <provider>/<model> --format json "<prompt>"`
  (also stdin). Source: `packages/opencode/src/cli/cmd/run.ts`. Exit code 0/≠0 = success/fail.
- **Custom proxy:** `opencode.jsonc` (`./.opencode/` or `~/.config/opencode/`) →
  `provider.<name>.npm="@ai-sdk/openai-compatible"`, `options.baseURL`, `options.apiKey`, `models{}`,
  top-level `model`. Source: `packages/core/src/v1/config/provider.ts`, `provider/provider.ts`.
- **Diff recovery (DIY — the one gap):** CLI does NOT emit a diff. Adapter must `git rev-parse HEAD`
  before, run, then `git diff <before>` in `projectDir`. (`Git.patchAll` exists internally but isn't a flag.)
- **PORT target (Layer D):** the LSP-client management pattern — `packages/opencode/src/lsp/{lsp,client,
  server,diagnostic,language}.ts` (per-language spawn over stdio JSON-RPC, push+pull diagnostics →
  `<diagnostics>` XML). Reimplement the persistent-client idea in our `lspSymbolVerify.ts`.
- **Risk:** `--format json` event schema is internal (pin SHA `95237a9…`; smoke-test the event types we depend on).
- **Status:** ✅ **ADOPTED + e2e LIVE-PROVEN 2026-06-21.** OpenCode **1.17.9** installed in WSL
  (`~/.opencode/bin/opencode`; the earlier "broken binary" was a *Windows* npm shim, never a Linux install).
  Full chain proven: `opencode run --dir <wt> --model ccproxy/free-coder --format json
  --dangerously-skip-permissions` implemented `add.ts` on a FREE model via the proxy (**cost 0**) → gate GREEN
  → mutation(a+b→a-b)→RED→restore→GREEN. Unit adapter `openCodeAdapter.ts` (commit `4504931`).
- **v2 (OPTIMAL driving — Task 2.6 enhancement):** instead of cold-booting `opencode run` per task, run
  **`opencode serve`** (headless HTTP :4096, OpenAPI) once + drive via **`@opencode-ai/sdk`**:
  `client.session.prompt({path:{id}, body:{parts, model, format:{type:"json_schema",schema}}})` and recover the
  diff cleanly via **`GET /session/:id/diff` (FileDiff[])** — *this replaces the git-snapshot diff-recovery hack*.
  Structured-output (`format:json_schema`) forces deterministic edits. `opencode run --attach <url>` also avoids
  per-call cold boot. Ref: PROVIDER-MODELS-REFERENCE.md §F.

## mini-swe-agent (SWE-agent) — MIT — **PORT (SP3 loop template)**
- **Blueprint:** `src/minisweagent/agents/default.py` (188 lines): `run → step → query → execute_actions`.
- **Patterns to PORT into our TS `planExecuteLoop.ts`:**
  1. **Done-signal = stdout sentinel checked by the ENVIRONMENT, not the LLM** (`echo COMPLETE…`,
     `environments/local.py::_check_finished`). → our equivalent: the **Fact-Sheet gate exit 0**, not LLM text.
  2. **Single/▢ ≤2-tool forcing** (only `bash(command)`); trivial action parsing
     (`models/utils/actions_toolcall.py`); `FormatError → corrective bounded retry (N=3)`.
  3. **Duck-typed `Model`/`Environment`/`Agent` Protocols** (`__init__.py`) → our `IModel`/`IEnvironment`/
     `IExecutor` TS interfaces (fakes inject in tests).
  4. **Trajectory serialized every step** (`save()` in `finally`) → our `.trajectory.jsonl` append-log.
- **CHANGES we add:** (a) failing-test-first BEFORE the loop; (b) third terminal state **Abstain/Park**
  (mini-swe only has LimitsExceeded/FormatError) → push to needs-human-review queue (DOD-2).
- **Model call:** uses `litellm.completion(model=…)` — confirms our LiteLLM-proxy executor wiring is idiomatic.
- **Status:** ✅ **PORTED** (loop core) — `src/ash-core/orchestration/planExecuteLoop.ts` (commit `5574183`):
  gate-decided done-signal + bounded repair + abstain/park. Remaining: failing-test-first + real SP1-gate wiring (Task 3.2).

## Agentless (OpenAutoCoder) — MIT — **PORT (gate hardening: `validateStage`)**
- **Pipeline (`agentless/test/*` + `repair/rerank.py`):** reproduction-test gen → regression-test selection
  (run baseline → LLM-prune the tests that *shouldn't* gate → invert to trusted set) → per-patch validation
  (count regression failures + reproduction bool) → **majority vote** (filter to min-regression ∧
  reproduction-passed, vote by AST-normalized patch).
- **PORT target:** a TS `validateStage(candidatePatches, repoDir, issueText, passingTests, llm)` that inserts
  AFTER patch-gen and BEFORE `facts:promote`; advances only if `eligibleCount≥1 ∧ winner.regressionFailures==0`.
  Composes with existing execution-grounding (single-test → trusted-set generalization) and feeds the
  ensemble-confidence layer (`voteBreakdown` as a confidence dimension; pairs with ADR-3's N samples).
- **Files to mirror:** `generate_reproduction_tests.py`, `select_regression_tests.py`,
  `run_regression_tests.py`, `run_reproduction_tests.py`, `repair/rerank.py::majority_voting`.
- **Status:** ✅ **PORTED** — `src/ash-core/factsheet/validateStage.ts` (commit `cf6d732`, 4/4, 107/107
  factsheet). The majority-vote decision core (min-regression ∧ reproduction-passed → vote) with injected
  `runRegression`/`runReproduction` (pure/deterministic). Wiring into the gate before `facts:promote` deferred.

## OpenHands (All-Hands-AI) — MIT — **REFERENCE only** (was "secondary executor" — DEMOTED)
- **Correction:** the cloned repo is the **Canvas app-server** (FastAPI), NOT the embeddable SDK. The real
  CodeAct loop + `openhands-sdk`/`openhands-agent-server` live in `OpenHands/software-agent-sdk` (not cloned).
- **If ever promoted:** `pip install openhands-agent-server`, drive its REST (`POST /app-conversations`,
  `…/git/diff`) with `LLM_BASE_URL`→our proxy. Heavy (80+ deps, Docker-per-conversation).
- **Why demoted:** Docker-per-conversation conflicts with the 8GB/no-parallel mandate; split-repo SDK can't
  be audited from this clone; OpenCode covers the primary role natively in TS.
- **REFERENCE value:** the CodeAct "code-as-action" + event-stream + Docker-sandbox-per-task architecture.
- **Status:** reference; revisit only if a sandboxed Python executor is genuinely needed.

## plandex (plandex-ai) — MIT — **REFERENCE (SP4 primary)**
- **Go + Bubbletea v1.3.0.** Cumulative-diff staging: `PlanFileResult`/`Replacement` pending model
  (`app/shared/plan_result.go`), per-plan bare git repo (`app/server/db/git.go`), Bubbletea TUI
  (`app/cli/stream_tui/{model,view}.go`), LiteLLM sidecar routing.
- **SP4 verdict:** **greenfield Go referencing Plandex** beats "skin a TS agent" — it's already Go+Bubbletea
  (Justin's language) and its pending-result/git-backed plan state maps directly to fact-sheet provenance.
- **Status:** SP4 long game (de-prioritized); reference locked.

## goose (block) — Apache-2.0 — **REFERENCE (SP4 security)**
- **Rust** (not Go). Security-inspector chain (`Egress/Adversary/Repetition`), `ToolConfirmationRouter` +
  permission gate before any tool, Docker-container sandbox (`crates/goose/src/agents/{agent,container,
  tool_confirmation_router}.rs`).
- **SP4 value:** the *permission/security-inspector chain* pattern for the harness gate layer. Rust → FFI
  cost if mixed with a Go harness; reference the design, not the code.
- **SP3 finding (2026-06-20):** goose's `ProviderRegistry` (`HashMap<String, ProviderEntry>` +
  `register<F>(preferred)` + `ProviderConstructor` closures, `crates/goose/src/providers/provider_registry.rs`)
  is the reference pattern for a future **`executorRegistry.ts`** — maps adapter name → constructor with a
  `preferred` flag, so `planExecuteLoop` picks OpenCode (preferred) vs A0 (legacy) by policy. Deferred enhancement.
- **Status:** SP4 reference (security-layer ideas) + SP3 executor-registry pattern (deferred enhancement).

---

## @openrouter/agent (OpenRouter Agent SDK) — npm — **CANDIDATE EXECUTOR ADAPTER (TS-native)**
- **What:** higher-level agent primitives — `callModel({model, messages, tools})` runs the multi-turn loop
  (sends prompt → model emits tool call → SDK executes the `tool({name, inputSchema(zod), execute})` →
  feeds result back → returns final), plus stop-conditions/streaming/dynamic params. `npm install @openrouter/agent`.
- **Why it matters HERE (the pivot):** it is **pure TS/Bun, no platform binary** → it **sidesteps the
  OpenCode Linux-binary blocker** (Entry M) that stalls the live executor smoke. Point its `baseURL` at our
  LiteLLM proxy (or OpenRouter directly) on FREE models, give it `read_file`/`write_file`/`run_tests`/`bash`
  tools in an isolated worktree, and it becomes a **second `ExecutorAdapter`** (`OpenRouterAgentAdapter`)
  behind the same port — possibly the *primary* on WSL since OpenCode's binary doesn't run here.
- **Decision:** RECORD as the recommended unblock for the live executor smoke (criterion 2). Build behind the
  existing `ExecutorAdapter` port (same `run(task, proxyBaseUrl)` contract); TDD with an injected `callModel`.
  **Fetch full Agent SDK docs (stop conditions, streaming, tool-loop limits) before implementing.**
- **Status:** ⏸️ **DEFERRED** (operator 2026-06-21 — verify the base architecture functions first). **When
  built, the FIRST step is a documentation-fetch from the site:** `https://openrouter.ai/docs/agent-sdk/overview`
  (stop conditions, streaming, dynamic params, tool-loop limits) + the skill
  `github.com/OpenRouterTeam/skills/tree/main/skills/create-agent-tui`. THEN TDD `OpenRouterAgentAdapter` behind
  the existing `ExecutorAdapter` port with an injected `callModel` (free-only still gated by `freeOnlyGuard` +
  proxy; use strict `json_schema` tool/output to make edits parse deterministically). Ref: PROVIDER-MODELS-REFERENCE.md §B/§E.

## Adoption summary (what actually enters CanonClaw)
- **ADOPT (run as tool):** OpenCode (primary free executor, via `OpenCodeAdapter`).
- **PORT (reimplement idea, TS):** mini-swe-agent loop → `planExecuteLoop.ts`; Agentless validate →
  `validateStage.ts`; OpenCode LSP pattern → `lspSymbolVerify.ts`.
- **REFERENCE (study only):** OpenHands (CodeAct/sandbox), Plandex (SP4 Go/Bubbletea), Goose (SP4 security).
- **NOTICES.md** required if any literal code is copied (none yet — all PORTs are clean-room reimplementations).
