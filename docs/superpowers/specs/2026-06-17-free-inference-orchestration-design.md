# Design — Free/Low-Cost Agentic Orchestration (Claude plans, Agent Zero implements)

> Status: DRAFT for review. Date: 2026-06-17. Topic: spec+fact-driven dev where **Claude authors
> granular `.facts`-backed specs + failing tests, and free-inference Agent Zero (A0) agents implement
> the code**, with every gen gated by TDD + `.facts` + Claude review before it lands.
> Grounded in the live A0 container `agent-zero` and real source (`api_message.py`, `api.py`,
> `projects.py`, `subagents.py`, `git.py`, `agent_harness/*`) — not assumptions.

## 1. Goal & division of labor

| Actor | Role | Cost |
|---|---|---|
| **Claude (host)** | Author granular fact-backed specs, write the **failing test first** (TDD red), review diffs for hallucination, gate commits, drive orchestration. | Expensive — used only for planning + review. |
| **A0 free agents** (KAME-rotated `openrouter/free`) | Implement code to make the failing test green, inside a shared worktree, with full repo context. | Free. |
| **Objective gates (host)** | `bun test` + `facts:check` + test-quality-lint + tdd-guard — auto-catch most hallucination. | Free, deterministic. |

**Optimal state:** Claude + Justin make detailed `.facts`-aware specs → A0 agents implement → gates +
Claude review verify → green commit. Free models do the volume; Claude tokens are spent only on plans
and on reviewing *green* diffs.

## 2. Architecture (code-grounded)

The substrate already exists in A0; we assemble it. Host↔container share a filesystem via a verified
bind mount: host `/home/justin/agent-zero/agent-zero/usr` ⇄ container `/a0/usr`.

### 2.1 Shared workspace = a CanonClaw **git worktree** registered as an A0 "project"
- Worktree at host `/home/justin/agent-zero/agent-zero/usr/projects/canonclaw` (= container
  `/a0/usr/projects/canonclaw`), on branch `a0/impl`, sharing history with `~/projects/CanonClaw`.
- A0 projects live under `usr/projects/<name>` (`projects.py:706` `PROJECTS_PARENT_DIR`). Registering
  the worktree as project **`canonclaw`** makes A0 auto-inject, into every agent's system prompt
  (`projects.py:1126` `build_system_prompt_vars`): `project_name/description/instructions`, the repo
  **file tree** (`file_structure`: defaults depth 5 / 20 files / 20 folders / 250 lines — **raise these**
  for a real repo), `project_path`, and **`AGENTS.md`** (root, 102 lines — the facts workflow) plus
  every `.a0proj/instructions/*.md`.
- `.a0proj/` metadata is **git-dirty-filtered by A0** (`git.py:651` `A0_IGNORE_PATTERNS`,
  `is_a0_file`). For the HOST git we also add `.a0proj/` to CanonClaw `.gitignore` so it's never
  committed upstream.
- Host runs the toolchain directly on the same files → zero patch serialization. A0 writes only in the
  worktree; `~/projects/CanonClaw` stays pristine; Claude reviews the worktree diff and commits on
  `a0/impl`.
- Caveat: a worktree has no `node_modules` → run `bun install` once inside it.

### 2.2 Context pack = `AGENTS.md` + `.a0proj/instructions/*`
Auto-injected (§2.1). Ship the must-reads as instruction files:
- `AGENTS.md` (repo root) — the facts-driven workflow.
- `.a0proj/instructions/10-facts-tdd.md` — condensed `HOW-TO-USE-FACTS` + TDD red→green rules.
- `.a0proj/instructions/20-ci-gates.md` — the Tier 5 gate list (what *will* be checked).
- `.a0proj/instructions/30-implementer-contract.md` — hard rules (never touch `.facts*`; never
  weaken/delete a test; make the failing test green minimally; cite fact IDs; surface uncertainty
  instead of fabricating).

### 2.3 Implementer agent profile = `.a0proj/agents/facts-tdd-implementer/`
- Project-scoped profiles override all others (`subagents.py:82`, `get_paths` priority:
  project → user → plugin → default). Files: `agent.yaml` (name/title/description) + `prompts/*.md`.
- Prompt encodes: begin with `harness_run action="start" mode="pro"`; read the cited spec + failing
  test + target files; implement minimally to green; run `bun test <file>` before reporting; **never**
  edit `.facts`/`.facts.staging`; report the diff + test result.
- Selected per dispatch via `/api/api_message` field **`agent_profile: "facts-tdd-implementer"`**
  (`api_message.py:1364`, settable on first message only).

### 2.4 agent_harness run modes (real: `models.py`, `settings.py`, `harness_run.py`)
- `pro` (default `default_deep_mode`) — deep single agent; use for one focused task.
- `ultra` — plan + **up to 3 parallel subagents** + repair loop (`subagent_limit:3, repair_limit:3`);
  use when Claude's spec has independent subtasks.
- Driven by the `harness_run` tool actions: `start(mode)`, `plan(sub_tasks)`, `dispatch`, `collect`,
  `phase`, `status`; risky actions pause at `harness_checkpoint` (approval gate).

### 2.5 Per-project model config (stronger free coder, no global change)
- A0 supports **per-project LLM settings** (`projects.py:984` `load_project_llm_data` /
  `save_project_llm_settings` → `plugins.save_plugin_config("_model_config", <project>, …)`).
- So the `canonclaw` project can pin a stronger free coder (e.g. `openrouter / qwen3-coder:free` or
  `openai/gpt-oss-120b:free`) for the implementer while the global stays on `openrouter/free`. KAME
  rotates the 6 OpenRouter keys underneath.

### 2.6 Orchestrator/verifier = host (Claude now; `scripts/a0-dispatch.ts` later)
- Interactive (now): Claude drives the bespoke API calls (§4) from this session, runs gates, reviews.
- Scaled (Phase 2): `scripts/a0-dispatch.ts` runs the dispatch→poll→gate→repair loop and surfaces only
  green diffs to Claude. Reads `$A0_API_KEY` from env / A0 settings — **never hardcoded**.

## 3. Bespoke API contract (every call we make — exact)

Base (host orchestrator): **`http://localhost:5080/api/`**. Remote agents use the Tailscale funnel
**`https://ccb0e06028b3.tail76011c.ts.net/api/`**. Auth header on every call:
**`X-API-KEY: $A0_API_KEY`** (= `settings.mcp_server_token`; held by operator, read at runtime, kept
out of git). `Content-Type: application/json`.

> Note the path is `/api/api_message` (double `api`), confirmed from the live examples.

### 3.1 Dispatch a task (first message) — `POST /api/api_message`
```jsonc
// body
{
  "message": "<objective + fact id + spec path + failing-test path + target files + constraints>",
  "project_name": "canonclaw",            // FIRST message only; binds the worktree project
  "agent_profile": "facts-tdd-implementer", // FIRST message only
  "lifetime_hours": 24
}
// 200 -> { "context_id": "<id>", "response": "<final agent turn text>" }
```
`/api/api_message` is **synchronous** (`api_message.py:1483` `await task.result()`). Use a long client
timeout for single `pro` tasks, OR dispatch-then-poll (§3.3) for long/parallel runs.

### 3.2 Continue / send repair feedback — `POST /api/api_message`
```jsonc
{ "context_id": "<id>", "message": "<exact failing-test output + facts:check failures to fix>" }
// Do NOT resend project_name/agent_profile on continuation (api_message.py:1420-1427 rejects changes).
```

### 3.3 Poll progress / detect completion — `GET /api/api_log_get?context_id=<id>&length=<n>`
(or `POST /api/api_log_get {context_id,length}`)
```jsonc
// 200 -> { "context_id","log": { "guid","total_items","returned_items",
//                                "start_position","progress","items":[...] } }
```
Use `log.progress` + the tail `items` to know when the agent turn finished (for the async pattern:
fire a non-blocking dispatch, then poll this until done).

### 3.4 Retrieve files A0 produced/changed (optional) — `POST /api/api_files_get`
```jsonc
{ "paths": ["/a0/usr/projects/canonclaw/<file>"] }   // 200 -> { "<name>": "<base64>", ... }
```
Mostly unnecessary — the worktree is on the host bind mount, so Claude reads/diffs files directly. Used
only for artifacts outside the worktree.

### 3.5 Reset context (keep id, clear history) — `POST /api/api_reset_chat`
```jsonc
{ "context_id": "<id>" }   // 200 -> { "message","context_id" }
```

### 3.6 Terminate context (free resources) — `POST /api/api_terminate_chat`
```jsonc
{ "context_id": "<id>" }   // 200 -> { "message" }
```
Call after a task's commit to release the chat.

### 3.7 Attachments (when a task needs a payload) — within `/api/api_message`
```jsonc
{ "message":"...", "attachments":[{"filename":"x.txt","base64":"<b64>"}] }
// saved to /a0/usr/uploads/<filename>; retrievable via /api/api_files_get.
```

## 4. End-to-end task flow (hyper-granular)

1. **Spec (Claude):** author the granular fact-backed spec; `bun run facts:stage … --spec <path>` →
   `.facts.staging` (tag `spec`). Never hand-edit the ledger.
2. **Red (Claude):** write the failing test into the worktree; run `bun test <file>` and confirm it
   fails for the *right* reason (TDD red).
3. **Dispatch (host→A0):** §3.1 with `project_name:canonclaw`, `agent_profile:facts-tdd-implementer`,
   message = objective + fact id + spec path + test path + target files + constraints.
4. **Implement (A0):** `harness_run start mode=pro` → reads injected `AGENTS.md` + instructions + file
   tree + cited files → edits the worktree → runs `bun test <file>` → returns `{context_id,response}`.
5. **Gate (host):** `bun test <scoped>` + `bun run facts:check --tags <cluster>` + test-quality-lint +
   tdd-guard. **Red → §3.2 repair** (resend exact failures, same `context_id`), bounded to ≤3 loops →
   else escalate to Claude.
6. **Review (Claude):** on green, review the worktree diff for semantic hallucination / spec drift /
   test-gaming. On approval: `bun run facts:promote <id>` + commit on `a0/impl`. `/api/api_terminate_chat`.
7. **Ratify:** merge `a0/impl` → feature branch per cluster; Tier 5 CI (`promote-facts.yml` bot) ratifies.

## 5. Anti-hallucination defense (layered, cheap → expensive)

1. **Spec-as-contract:** the failing test (Claude-written) *defines* correct — strongest lever.
2. **Native context flood:** `AGENTS.md` + `.a0proj/instructions/*` + file tree auto-injected (§2.1).
3. **Machine gates:** `bun test` + `facts:check` + test-quality-lint + tdd-guard (host, free, deterministic).
4. **Harness guardrails:** `tool_execute_before` guardrails + `harness_checkpoint` approval gates.
5. **Claude semantic review** — only on *green* diffs (conserves tokens).
6. **Bounded repair loop** (≤3) then human/Claude escalation.
- **Invariant:** A0 can never write `.facts`/`.facts.staging` — the `protect-facts` keel hook denies it,
  the profile forbids it, and promotion is host/script-only. Nothing reaches a commit without green
  gates **and** Claude review.

## 6. Setup prerequisites (one-time)

1. **API token:** enable A0 external API; `X-API-KEY = settings.mcp_server_token` (now set). Export as
   `$A0_API_KEY` on the host for the driver; keep out of git.
2. **Worktree:** `git -C ~/projects/CanonClaw worktree add /home/justin/agent-zero/agent-zero/usr/projects/canonclaw -b a0/impl`; then `bun install` inside it.
3. **Gitignore:** add `.a0proj/` to CanonClaw `.gitignore`.
4. **Scaffold:** `.a0proj/project.json` (raise file_structure limits), `.a0proj/instructions/{10,20,30}-*.md`,
   `.a0proj/agents/facts-tdd-implementer/{agent.yaml,prompts/*.md}`.
5. **Register project + per-project model:** create project `canonclaw`; pin implementer model (e.g.
   `openrouter/qwen3-coder:free`) via per-project `_model_config`.
6. **Smoke test:** one `/api/api_message` round-trip returns `{context_id,response}`.

## 7. Phased rollout (decomposed)

- **Phase 0 — setup:** §6; smoke-test the bespoke API.
- **Phase 1 — single-task bridge:** one real fact → red test → dispatch (`pro`) → gate loop → Claude
  review → green commit. **Prove it end-to-end** (acceptance below).
- **Phase 2 — driver:** `scripts/a0-dispatch.ts` (dispatch→poll `api_log_get`→gate→bounded repair),
  TDD-built in CanonClaw.
- **Phase 3 — parallel fleet:** `ultra` mode; Claude plans N independent subtasks; `harness_run
  plan/dispatch/collect`; per-subtask gates.
- **Phase 4 — "elsewhere":** generalize the project+profile+driver pattern to other repos.

## 8. Risks & mitigations

| Risk | Mitigation |
|---|---|
| Sync `/api/api_message` blocks on long tasks | dispatch + poll `/api/api_log_get` (`log.progress`) |
| Free model weak tool-calling/coding | `pro` mode + tight failing-test spec + repair loop; pin stronger free coder per-project |
| A0 writes outside the worktree | profile constraint + `project_path` scoping + harness guardrails/checkpoints |
| `.facts` tampering | `protect-facts` keel hook + profile rule + scripts-only promotion |
| Worktree `node_modules` drift | `bun install` in worktree; refresh on lockfile change |
| Secret leak (`X-API-KEY`) | runtime-only from settings/env; never in committed files |

## 9. Decisions (locked — solo-dev velocity)

(a) **Implementer model:** pin `openrouter/qwen3-coder:free` for the `canonclaw` project (per-project
    `_model_config`); fallback `openai/gpt-oss-120b:free`; global stays `openrouter/free`. Predictable
    strong agentic coding beats meta-router roulette; KAME + the bounded repair loop absorb transient
    failures.
(b) **Autonomy:** autonomous **bounded repair loop (≤3)**; `harness_checkpoint` only for
    risky/irreversible actions; Claude's review of every *green* diff is the human-equivalent gate.
(c) **Branching:** single long-lived **`a0/impl`** off the feature branch, **one commit per task**;
    merge `a0/impl` → feature per cluster; Tier 5 CI ratifies.

## 10. Verification (acceptance for Phase 1)

A real staged fact's **failing** test, implemented by an A0 free agent via `/api/api_message`, passes
`bun test` + scoped `facts:check` + test-quality-lint, survives Claude's diff review, and is committed
on `a0/impl` — with the A0 `context_id`, the green test output, and the diff captured as evidence.
