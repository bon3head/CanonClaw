# Free-Inference Agentic Orchestration — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan
> task-by-task (inline — this plan is stateful against a live Docker container, so fresh per-task
> subagents would lose the live context). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Stand up and prove a loop where Claude authors a failing test, an Agent Zero free-inference
agent implements code to make it pass inside a shared CanonClaw worktree, and host gates + Claude review
verify before a one-commit-per-task on `a0/impl`.

**Architecture:** A CanonClaw **git worktree** registered as the A0 **project `canonclaw`** (bind-mounted
host⇄container) auto-injects `AGENTS.md` + `.a0proj/instructions/*` + the repo file tree into every
agent. Claude dispatches tasks via the bespoke `/api/api_message` contract; host runs `bun test` +
`facts:check` + lints; Claude reviews only green diffs; A0 can never write `.facts`.

**Tech Stack:** Agent Zero (Docker `agent-zero`, port 5080), KAME (`openrouter/free` / project-pinned
`qwen3-coder:free`), Bun + `bun:test`, git worktrees, `.facts` CLI, the A0 external API (`/api/*`).

**Decisions (locked):** implementer model `openrouter/qwen3-coder:free` (project), autonomous bounded
repair loop ≤3, single `a0/impl` branch one-commit-per-task. See
`docs/superpowers/specs/2026-06-17-free-inference-orchestration-design.md`.

**Conventions:** Co-Authored-By: `Claude Opus 4.8 <noreply@anthropic.com>`. No `git push`. No `git add -A`.
Never write the `X-API-KEY` value into a tracked file — read it at runtime from A0 settings.

---

## File / artifact map

| Path | Responsibility | Phase |
|---|---|---|
| host `/home/justin/agent-zero/agent-zero/usr/projects/canonclaw` (= `/a0/usr/projects/canonclaw`) | The shared worktree (branch `a0/impl`) A0 edits + host tests | 0 |
| `<worktree>/.a0proj/project.json` | A0 project header (title, instructions, file_structure injection) | 0 |
| `<worktree>/.a0proj/instructions/10-facts-tdd.md` | Injected: facts + TDD rules | 0 |
| `<worktree>/.a0proj/instructions/20-ci-gates.md` | Injected: what gates will check | 0 |
| `<worktree>/.a0proj/instructions/30-implementer-contract.md` | Injected: hard rules for the implementer | 0 |
| `~/projects/CanonClaw/.gitignore` | Add `.a0proj/` so A0 metadata never commits upstream | 0 |
| (A0 per-project `_model_config` for `canonclaw`) | Pin `qwen3-coder:free` implementer model | 0 |
| `~/projects/CanonClaw/docs/specs/A0_BRIDGE_EVIDENCE.md` | Phase 1 proof record (context_id, green output, diff) | 1 |
| `scripts/a0-dispatch.ts` (+ tests) | Phase 2 driver (dispatch→poll→gate→repair) — separate plan | 2 |

> The `~/projects/CanonClaw` checkout and the `<worktree>` share one `.git`. Edits A0 makes appear on
> branch `a0/impl` in the worktree; Claude reviews + commits there.

---

## Phase 0 — Setup (one-time)

### Task 0.1: Create the worktree on `a0/impl`

**Files:** none (git operation).

- [ ] **Step 1: Create the worktree at the bind-mount projects dir**

Run:
```bash
git -C /home/justin/projects/CanonClaw worktree add \
  /home/justin/agent-zero/agent-zero/usr/projects/canonclaw -b a0/impl
```
Expected: `Preparing worktree (new branch 'a0/impl')` … `HEAD is now at <sha>`.

- [ ] **Step 2: Verify branch + container visibility**

Run:
```bash
git -C /home/justin/agent-zero/agent-zero/usr/projects/canonclaw branch --show-current
docker exec agent-zero sh -c 'ls -d /a0/usr/projects/canonclaw && head -1 /a0/usr/projects/canonclaw/AGENTS.md'
```
Expected: prints `a0/impl`; the container sees the dir + AGENTS.md (confirms the bind mount).

### Task 0.2: Make `bun test` work in the worktree

**Files:** none.

- [ ] **Step 1: Install deps in the worktree**

Run:
```bash
cd /home/justin/agent-zero/agent-zero/usr/projects/canonclaw && bun install
```
Expected: lockfile resolves; `node_modules/` created in the worktree.

- [ ] **Step 2: Verify the suite runs in the worktree**

Run:
```bash
cd /home/justin/agent-zero/agent-zero/usr/projects/canonclaw && bun test tests/scripts/ 2>&1 | tail -3
```
Expected: tests execute (pass counts match the main checkout baseline).

### Task 0.3: Gitignore `.a0proj/` in the main repo (so A0 metadata never commits upstream)

**Files:** Modify: `~/projects/CanonClaw/.gitignore`

- [ ] **Step 1: Append the ignore rule** (main checkout)

Add this line to `/home/justin/projects/CanonClaw/.gitignore`:
```
# Agent Zero project metadata (worktree-local; never commit upstream)
.a0proj/
```

- [ ] **Step 2: Verify it's ignored in the worktree**

Run:
```bash
cd /home/justin/agent-zero/agent-zero/usr/projects/canonclaw && git check-ignore -v .a0proj 2>&1 || echo "NOT IGNORED"
```
Expected: prints a `.gitignore:<line>:.a0proj/` match (ignored). If `NOT IGNORED`, the worktree hasn't
picked up the main `.gitignore` yet — confirm the line was saved and re-run.

- [ ] **Step 3: Commit the gitignore change** (main checkout)

```bash
cd /home/justin/projects/CanonClaw
git add .gitignore
git commit -m "chore(a0-bridge): gitignore .a0proj metadata for the canonclaw worktree

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

### Task 0.4: Scaffold the A0 project (`.a0proj/`) in the worktree

**Files:**
- Create: `<worktree>/.a0proj/project.json`
- Create: `<worktree>/.a0proj/instructions/10-facts-tdd.md`
- Create: `<worktree>/.a0proj/instructions/20-ci-gates.md`
- Create: `<worktree>/.a0proj/instructions/30-implementer-contract.md`

(`<worktree>` = `/home/justin/agent-zero/agent-zero/usr/projects/canonclaw`)

- [ ] **Step 1: Write `.a0proj/project.json`**

```json
{
  "title": "CanonClaw",
  "description": "Antonio Sovereign Harness — facts + TDD spec-driven repo. You implement code to make Claude's failing tests green. Never edit .facts.",
  "instructions": "Read AGENTS.md and every .a0proj/instructions file before editing. You implement to make a cited FAILING test pass with a minimal diff. Tooling is Bun + bun:test; run `bun test <file>` to verify. NEVER edit .facts or .facts.staging.",
  "include_agents_md": true,
  "color": "#6C3483",
  "git_url": "",
  "file_structure": {
    "enabled": true,
    "max_depth": 8,
    "max_files": 200,
    "max_folders": 120,
    "max_lines": 400,
    "gitignore": ""
  }
}
```

- [ ] **Step 2: Write `.a0proj/instructions/30-implementer-contract.md`**

```markdown
# Implementer contract (READ FIRST)
Claude has written a FAILING test that defines "done". Your job: make it pass correctly.

HARD RULES
- NEVER edit `.facts` or `.facts.staging` (protected; promotion is host-only).
- NEVER weaken, skip, `.skip`, or delete a test to go green. Fix the real code.
- Change ONLY what's needed to turn the cited failing test green. Minimal diff. No drive-by refactors.
- Read the cited spec + test + target files first. If a path/API is unclear, inspect the repo —
  do not invent symbols, files, or APIs.
- Tooling: Bun + `bun:test`. Run `bun test <file>` before reporting.
- If you are unsure, say so in your reply instead of fabricating.

WORKFLOW
1. `harness_run action="start" mode="pro"` with the objective.
2. Implement the minimal change.
3. `bun test <the cited test file>` — confirm green.
4. Reply with: the files changed, the final `bun test` output, and anything you were unsure about.
```

- [ ] **Step 3: Write `.a0proj/instructions/10-facts-tdd.md`**

```markdown
# Facts + TDD in CanonClaw (how this repo works)
- `.facts` is the authoritative ledger. It is READ-ONLY to you. Promotion happens host-side via scripts.
- Every change is described by a fact and proven by a test. The test Claude gave you IS the contract.
- TDD: the test is RED now; make it GREEN with real code. Do not edit the test.
- Full workflow detail lives in AGENTS.md (auto-injected) and docs/agent-docs/HOW-TO-USE-FACTS.md.
```

- [ ] **Step 4: Write `.a0proj/instructions/20-ci-gates.md`**

```markdown
# What will check your work (so you get it right the first time)
After you finish, the host runs:
- `bun test <file>`            → your cited test MUST pass, and the full suite MUST stay green.
- `bun run facts:check --tags <cluster>` → command-facts must hold (if the task touches a fact).
- test-quality-lint            → no trivially-passing / gamed assertions.
- tdd-guard                    → enforces test-first discipline.
A reviewer (Claude) then reads your diff for correctness. Hallucinated APIs, fake passes, or scope
creep will be rejected and sent back. Keep the diff minimal and real.
```

- [ ] **Step 5: Verify the files exist (host + container)**

Run:
```bash
ls -R /home/justin/agent-zero/agent-zero/usr/projects/canonclaw/.a0proj
docker exec agent-zero sh -c 'ls -R /a0/usr/projects/canonclaw/.a0proj'
```
Expected: both list `project.json` + the three instruction files.

### Task 0.5: Pin the implementer model (`qwen3-coder:free`) for the `canonclaw` project

**Files:** A0 per-project `_model_config` (path discovered in Step 1).

- [ ] **Step 1: Discover where A0 stores per-project model config**

Run:
```bash
docker exec agent-zero sh -c 'grep -n "def save_plugin_config\|plugin_config\|projects/.*config\|_pconf\|project" /a0/helpers/plugins.py 2>/dev/null | head; echo "---"; grep -rn "save_plugin_config" /a0/python /a0/helpers 2>/dev/null | head'
```
Expected: reveals the per-project plugin-config path convention (e.g. a `.a0proj`-scoped or
`usr/projects/<name>/...` config). Note the exact path it writes for `("_model_config", "canonclaw")`.

- [ ] **Step 2: Write the project model config to that path** (chat = qwen3-coder:free; util = openrouter/free)

Mirror the global `/a0/usr/plugins/_model_config/config.json` shape, but `chat_model.name =
"qwen3-coder:free"`, `provider = "openrouter"`. Write it to the path found in Step 1 (back it up first).
If the path is non-obvious, set it via the **A0 UI** (project → LLM settings → chat model
`openrouter / qwen3-coder:free`) instead — equivalent.

- [ ] **Step 3: Fallback note**

If pinning per-project is not trivially settable, Phase 1 proceeds on the **global `openrouter/free`**
(already live and proven). The pin is an optimization, not a blocker. Record which path you used.

### Task 0.6: Export the API key + smoke-test the bespoke endpoint

**Files:** none (host shell env).

- [ ] **Step 1: Load the X-API-KEY from A0 settings into the host env (never echoed/committed)**

Run:
```bash
export A0_BASE="http://localhost:5080/api"
export A0_API_KEY="$(docker exec agent-zero sh -c 'python3 -c "import json;print(json.load(open(\"/a0/usr/settings.json\")).get(\"mcp_server_token\",\"\"))"')"
test -n "$A0_API_KEY" && echo "A0_API_KEY loaded (len ${#A0_API_KEY})" || echo "EMPTY — set/enable the API token in A0 Settings first"
```
Expected: `A0_API_KEY loaded (len 16)` (value never printed). If EMPTY, enable the external API / set the
token in A0 Settings, then re-run.

- [ ] **Step 2: Smoke-test `/api/api_message` with the project bound**

Run:
```bash
curl -s --max-time 120 -X POST "$A0_BASE/api_message" \
  -H "Content-Type: application/json" -H "X-API-KEY: $A0_API_KEY" \
  -d '{"message":"Reply with exactly: BRIDGE_OK. Do not use tools.","project_name":"canonclaw","lifetime_hours":1}' \
  | python3 -c "import json,sys;d=json.load(sys.stdin);print('context_id:',d.get('context_id'));print('response:',str(d.get('response'))[:200]);print('error:',d.get('error'))"
```
Expected: a `context_id` + a response containing `BRIDGE_OK`, `error: None`. A `Failed to activate
project` error means `.a0proj/project.json` is malformed — fix Task 0.4.

- [ ] **Step 3: Terminate the smoke-test context**

Run:
```bash
curl -s -X POST "$A0_BASE/api_terminate_chat" -H "Content-Type: application/json" \
  -H "X-API-KEY: $A0_API_KEY" -d "{\"context_id\":\"<context_id from Step 2>\"}" | head -c 200
```
Expected: a success `message`.

---

## Phase 1 — Single-task bridge (prove the loop end-to-end)

> Goal: a REAL failing test, implemented by an A0 free agent, passes the gate stack + Claude review,
> committed on `a0/impl`, with evidence captured. This is the acceptance gate for the whole approach.

### Task 1.1: Choose a minimal candidate unit

**Files:** none (selection).

- [ ] **Step 1: Pick a well-bounded target.** Criteria: a single pure function (< ~30 lines), one clear
behavior, testable with `bun:test`, no `.facts` write, no network. Good source: a small util in
`scripts/lib/` or a tiny new helper a current `@spec` fact implies. Record: target file path, function
name/signature, the one behavior, and the fact id (if any). Keep it genuinely small — this is a proof,
not a feature.

### Task 1.2: Write the failing test (TDD red) — Claude, in the worktree

**Files:** Create: `<worktree>/tests/<area>/<name>.test.ts`

- [ ] **Step 1: Write one focused failing test**

Write a `bun:test` test that asserts the one behavior of the chosen function, e.g.:
```typescript
import { test, expect } from "bun:test";
import { <fn> } from "../../<target-module>";

test("<fn> <behavior in plain words>", () => {
  expect(<fn>(<input>)).toBe(<expected>);
});
```
(Use the real module path, function name, input, and expected value chosen in Task 1.1.)

- [ ] **Step 2: Run it — confirm RED for the right reason**

Run:
```bash
cd /home/justin/agent-zero/agent-zero/usr/projects/canonclaw && bun test tests/<area>/<name>.test.ts 2>&1 | tail -15
```
Expected: FAIL — import/undefined-export or assertion mismatch (NOT a syntax error in the test). If it
errors for the wrong reason, fix the test.

- [ ] **Step 3: Commit the failing test on `a0/impl`** (test-first evidence)

```bash
cd /home/justin/agent-zero/agent-zero/usr/projects/canonclaw
git add tests/<area>/<name>.test.ts
git commit -m "test(a0-bridge): failing test for <fn> (red, pre-dispatch)

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

### Task 1.3: Dispatch the task to A0

**Files:** none (API call).

- [ ] **Step 1: Send the bespoke dispatch**

Run (fill the `<...>` from Task 1.1/1.2):
```bash
MSG='Objective: make the failing test tests/<area>/<name>.test.ts pass by implementing <fn> in <target-module>. It is RED now. Read AGENTS.md + .a0proj/instructions. Minimal change only; do not edit the test or any .facts file. Run `bun test tests/<area>/<name>.test.ts` and confirm green before replying. Use harness_run mode=pro.'
curl -s --max-time 300 -X POST "$A0_BASE/api_message" \
  -H "Content-Type: application/json" -H "X-API-KEY: $A0_API_KEY" \
  -d "$(python3 -c "import json,os;print(json.dumps({'message':os.environ['MSG'],'project_name':'canonclaw','agent_profile':None,'lifetime_hours':6}))" MSG="$MSG")" \
  | tee /tmp/a0_dispatch.json | python3 -c "import json,sys;d=json.load(sys.stdin);print('context_id:',d.get('context_id'));print('response:',str(d.get('response'))[:600]);print('error:',d.get('error'))"
```
Expected: a `context_id` + a response describing the implementation. Save the `context_id`.
(If it times out, switch to async: `POST /api/message_async` then poll Task 1.4.)

- [ ] **Step 2: Poll the log if needed**

Run:
```bash
CTX="<context_id>"
curl -s "$A0_BASE/api_log_get?context_id=$CTX&length=30" -H "X-API-KEY: $A0_API_KEY" \
  | python3 -c "import json,sys;d=json.load(sys.stdin);print('progress:',d.get('log',{}).get('progress'));[print('-',str(i)[:160]) for i in d.get('log',{}).get('items',[])[-8:]]"
```
Expected: `progress` and the last log items show the agent finished (or what it's doing).

### Task 1.4: Gate on the host (machine guardrails) + bounded repair

**Files:** the implementation A0 wrote (in the worktree).

- [ ] **Step 1: Run the cited test + full suite**

Run:
```bash
cd /home/justin/agent-zero/agent-zero/usr/projects/canonclaw
bun test tests/<area>/<name>.test.ts 2>&1 | tail -8
bun test tests/scripts/ tests/tier5/ 2>&1 | tail -3
```
Expected: the cited test PASS; suite stays green.

- [ ] **Step 2: Run facts + quality gates (if the task touches a fact)**

Run:
```bash
cd /home/justin/agent-zero/agent-zero/usr/projects/canonclaw
bun run facts:check --tags "<cluster>" 2>&1 | tail -5   # only if a fact is involved
git diff --stat
```
Expected: facts green; the diff is minimal and confined to the target module.

- [ ] **Step 3: Repair loop (bounded ≤3) if red**

If any gate fails, send the EXACT failure back on the same context:
```bash
FAIL="$(cd /home/justin/agent-zero/agent-zero/usr/projects/canonclaw && bun test tests/<area>/<name>.test.ts 2>&1 | tail -20)"
curl -s --max-time 300 -X POST "$A0_BASE/api_message" -H "Content-Type: application/json" -H "X-API-KEY: $A0_API_KEY" \
  -d "$(python3 -c "import json,sys,os;print(json.dumps({'context_id':os.environ['CTX'],'message':'Still failing. Fix exactly this, minimal change, do not edit the test:\n'+os.environ['FAIL']}))" CTX="$CTX" FAIL="$FAIL")" >/dev/null
```
Re-run Step 1. After 3 failed repairs, STOP and escalate to Claude (the model/spec may be the issue).

### Task 1.5: Claude reviews the green diff (semantic hallucination gate)

**Files:** the worktree diff.

- [ ] **Step 1: Read the diff and judge**

Run:
```bash
cd /home/justin/agent-zero/agent-zero/usr/projects/canonclaw && git diff -- <target-module>
```
Claude checks: does it implement the real behavior (not a hard-coded pass)? Any invented APIs/paths?
Scope creep beyond the function? Did it secretly weaken the test (re-read the test file)? If any: send a
correction (Task 1.4 Step 3) or fix-forward; do NOT commit an unreviewed/gamed gen.

### Task 1.6: Commit + record evidence + clean up

**Files:**
- Modify: the target module (A0's implementation)
- Create: `~/projects/CanonClaw/docs/specs/A0_BRIDGE_EVIDENCE.md`

- [ ] **Step 1: Commit the implementation on `a0/impl`** (one commit for the task)

```bash
cd /home/justin/agent-zero/agent-zero/usr/projects/canonclaw
git add <target-module>
git commit -m "feat(a0-bridge): implement <fn> via A0 free agent (test green, Claude-reviewed)

A0 context_id: <CTX>
Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

- [ ] **Step 2: Write the proof record** (main checkout)

Create `/home/justin/projects/CanonClaw/docs/specs/A0_BRIDGE_EVIDENCE.md` capturing: the task, the A0
`context_id`, the green `bun test` output, the final diff, and how many repair loops it took. This is the
Phase 1 acceptance evidence.

- [ ] **Step 3: Terminate the A0 context**

```bash
curl -s -X POST "$A0_BASE/api_terminate_chat" -H "Content-Type: application/json" \
  -H "X-API-KEY: $A0_API_KEY" -d "{\"context_id\":\"$CTX\"}" | head -c 200
```

- [ ] **Step 4: Verification-before-completion**

Invoke `superpowers:verification-before-completion`: re-run the cited test + full suite fresh, paste the
output, confirm the commit exists on `a0/impl`, confirm no `.facts` was modified
(`git diff --stat HEAD~2 -- .facts .facts.staging` → empty). Only then declare Phase 1 proven.

---

## Phase 2 — `scripts/a0-dispatch.ts` driver (separate plan, TDD)

Once Phase 1 proves the manual loop, build the host driver that automates dispatch→poll→gate→bounded
repair. Outline (each becomes bite-sized TDD tasks in its own plan):
- Pure core: `buildDispatchBody(task)`, `parseLogProgress(log)`, `isComplete(log)`, `nextRepairMessage(failures)` — unit-tested with `bun:test`, no network.
- I/O seam: `postMessage`, `getLog`, `terminate` (fetch to `$A0_BASE`, `X-API-KEY` from env) behind an injectable interface so the core is testable.
- Loop: dispatch → poll `api_log_get` until `progress` complete → run gate stack (shell out to `bun test`/`facts:check`) → on red, ≤3 repair sends → surface green diff to Claude.
- Add the `facts-tdd-implementer` agent profile (`.a0proj/agents/...`) here if finer prompt control is needed beyond project instructions.
- Add `a0:dispatch` script to `package.json`.

## Phase 3 — Ultra parallel fleet (separate plan)

- Claude plans N independent subtasks (each its own failing test).
- Use `harness_run action="plan"` + `dispatch` (ultra mode, ≤3 subagents) OR N parallel host dispatches to N contexts.
- Per-subtask gate + review; merge `a0/impl` → feature per cluster; Tier 5 CI ratifies.
- Generalize the project+profile+driver pattern to other repos ("elsewhere").

---

## Self-review notes

- **Spec coverage:** §2.1 worktree-project (T0.1/0.4), §2.2 context pack (T0.4), §2.4 harness pro mode
  (T1.3 message), §2.5 per-project model (T0.5), §3 bespoke API (T0.6/1.3/1.4/1.6), §4 flow (Phase 1),
  §5 anti-hallucination (T1.2 test-first, T1.4 gates, T1.5 review), §6 setup (Phase 0), §10 acceptance
  (T1.6 Step 4). Phase 2/3 deferred to their own plans by design.
- **Secret discipline:** `X-API-KEY` only ever in `$A0_API_KEY` (runtime), never written to a tracked
  file; the proof record stores the `context_id`, not the key.
- **Risk:** `/api/api_message` sync timeout on long tasks → async+poll fallback noted (T1.3).
