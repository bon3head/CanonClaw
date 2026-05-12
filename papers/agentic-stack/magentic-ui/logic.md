# magentic-ui — logic extraction

**Paper:** *Magentic-UI: Towards Human-in-the-loop Agentic Systems* (arXiv 2507.22358)
**Track:** `logic.md` (HITL UX + orchestration pattern, no codegen)
**Drives:** the AI Hub Manager **Workspace view** (co-planning editor + Action-Guard queue) and the **Swarm Commander** progress-ledger loop.

## The four HITL primitives (paper's framing)

1. **Co-planning** — before any action, human + agent build/edit the plan together. Forms: directed clarifying questions, or directly editable plan components. Benefits: (a) resolves ambiguity *before* a long execution, (b) injects human priors (e.g. "buy the Surface charger only from microsoft.com" — task isn't ambiguous, the *method* is).
2. **Co-tasking** — human can pause/steer mid-execution.
3. **Action Guard** — gate irreversible/impactful actions on explicit approval (see state machine below).
4. **Plan learning / memory** — turn a finished run into a reusable plan.

## Plan & progress-ledger data structures

**Plan** = ordered list of steps; each step = `PlanStep := (agent_name, title, details)`. It's effectively a sequential DSL.

**Orchestrator** has two modes:
- **Planning mode** — on a user query, generate a plan (may use web search + retrieve relevant saved plans from memory). User can: regenerate (optionally with textual feedback), edit the plan directly in the UI, or accept. Edits + feedback → updated plan for re-review. Loop until the user explicitly **accepts**.
- **Execution mode** — track current step index `i`. Each round, generate a **progress ledger**:
  ```
  progress_ledger = {
    step_complete:    {reason: str, answer: bool},      # is current step done?
    replan:           {reason: str, answer: bool},      # do we need to replan?
    instruction:      {answer: str, agent_name: str},   # what to tell which agent next
    progress_summary: str                               # all gathered context so far
  }
  ```
  Loop (Algorithm 1 in the paper): generate ledger for step `i` → if `replan.answer` → go back to planning mode, regenerate plan **with user approval** → else if `step_complete.answer` → advance to step `i+1` (or produce final answer if all done) → else instruct the assigned agent to do `instruction`.

**Agent behavior protocol:** every agent has a `name` + a `description` (capabilities, action set, expected behavior). All agents take multimodal input (text + images), return multimodal output. Any component meeting this protocol can join the team. Default agents: WebSurfer (LLM loop + browser-action tools, runs browser in Docker, has a website allow-list; off-list sites need explicit UI approval), Coder (LLM → self-contained Python/Bash, executed in isolated Docker, regenerates on error up to 3×), FileSurfer (single LLM call + MarkItDown tools in Docker; file ops + format conversion), UserProxy (the human, treated as an extra agent on the team), optional MCP agents.

**Implementation shape:** lead Orchestrator + sub-agents (adaptation of Magentic-One on AutoGen). TeamManager creates one team instance per session, opens a websocket between UI and team, stores chat history in SQLite, periodically snapshots team internal state for seamless resume, supports async pause + resume-on-follow-up-message. The controlled browser is exposed directly in the UI.

## Action Guard — two-stage gate (the bit we reuse most)

Stage 1 — **irreversibility tier from action metadata**: `always` (always require approval) / `maybe` (ask the judge) / `never` (auto-allow).
Stage 2 — for `maybe`, an **LLM judge** decides. Judge prompt logic (paraphrased): "An action requires human approval if it is irreversible OR potentially harmful/impactful." Criteria it weighs: real-world consequences to user safety/security? irreversible changes / complex to undo? impacts data integrity, privacy, or significant system state? affects other users / external entities? — *any* yes ⇒ require approval. Examples that require approval: clicking a button that submits a form / sends email / makes a purchase; typing sensitive info; coder writing files that weren't approved or leaking system info; opening a file that looks malicious. Examples that don't: clicking a button that just changes UI focus; entering a non-sensitive search query; coder writing non-harmful code that creates/opens no files. **When unsure → require approval.** Judge replies `YES` / `NO` only.

## Plan learning / memory

After a task finishes, the user may ask Magentic-UI to **learn a plan**: the full execution trace (incl. user messages) → an LLM that synthesizes an Orchestrator plan → saved in a "Saved Plans" gallery (inspect / edit / download / upload / create-from-scratch). Re-use paths: (1) "Run plan" reruns it on the original task; (2) attach a saved plan as *guidance* for a new task — via autocomplete suggestion or manual "Attach plan" (lets you change task params, e.g. saved "report on latest arXiv agent papers" + "for new transformer architectures"); (3) optional **automatic retrieval** via AutoGen Task-Centric Memory — each saved plan is a Memo; on a new task: generalize the task → embed multi-word topic vectors with an LLM → query a vector DB (ChromaDB) MemoryBank for nearest topics → LLM relevance filter → trim to the single most relevant plan → hand to the Orchestrator as a hint.

## Map to our codebase

- **Workspace view (`stack/ai-hub-manager/frontend/src/views/WorkspaceView.vue`)** — the co-planning editor: editable step list `(agent_name, title, details)` with add/reorder/delete/regenerate/accept; the Action-Guard approval queue (poll `GET /api/v1/guard/queue`, Approve/Reject buttons); the modular persona builder (drag role-blocks — see `esapiens/logic.md`).
- **Guard backend (`routers/guard.py`)** — Redis-backed queue; the two-stage gate: `irreversibility ∈ {always, maybe, never}` from action metadata; for `maybe`, call LiteLLM `Fast` with the judge prompt above → YES/NO. *This is the in-app analogue of the harness's own action-confirmation rules.*
- **Swarm Commander view** — render the progress ledger per step (status, replan flag, current instruction, progress summary); Pause/Inject/Resume → `routers/swarm.py`.
- **Plan learning** — out of immediate scope, but the "Saved Plans" pattern maps cleanly onto a Qdrant collection of synthesized plans + the existing embedder; note it as a future Workspace feature.
