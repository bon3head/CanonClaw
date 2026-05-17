# RESUME PRIMER — AI Hub Manager, Phase 11 In Progress

**Read this first to resume seamlessly.** Branch `stage3-hub-manager`.
Working dir: `/var/home/justin/PROJECTS/Misc/LinkedInAntonio`.
Hub Manager root: `stack/ai-hub-manager/`.

## Where we are

Phases **8.1–8.6, 9, 10 are COMPLETE, reviewed, and verified** (see
`CURRENT_WORK_STATUS.md`). Phase 11 (the user-authorized "extend") is **in
progress**:

- **Phase 11 BACKEND — DONE & GREEN.** Backend suite: **52/52** passing
  (`cd stack/ai-hub-manager && .venv/bin/python -m pytest tests/ -q`).
- **Phase 11 FRONTEND — NOT STARTED.**
- **e2e functionality testing — NOT STARTED** (user's explicit next request).

## What Phase 11 delivers (the 9 implementable residual `@spec` facts)

`run:{rid}:payload` (66) · byte-accurate 50MB log cap (83,84) · structured
error taxonomy `inference_timeout`/`vram_exceeded`/`sandbox_failure` (89,90) ·
crash dump exit_code+stderr (85) · frontend log replay (81,82) · SystemHealth
real-time/latency/Ollama status (101).

### Phase 11 backend changes already made (all GREEN, tests in `tests/backend/test_phase11.py`)
- `backend/schemas/guard.py` — added `ErrorType` enum (3 canonical values),
  `stderr` field on `SandboxRun`, `RunPayload` model.
- `backend/services/run_state.py` — `set_payload`/`get_payload`/`_default_payload`
  (`PAYLOAD_BYTE_CAP` 10MB); `advance_run(redis, rid, generate=None)` now
  generates+stores a payload, times out → `inference_timeout`; `execute_run`
  does a VRAM-ceiling check (oversized model → `vram_exceeded`) and wraps
  `work` (crash → `sandbox_failure` + stderr); `set_error` takes a `stderr` arg;
  `stderr` added to `_NULLABLE` + `create_run`.
- `backend/services/log_buffer.py` — `LOG_BYTE_CAP` 50MB; `append_log` keeps a
  `run:{rid}:logs:bytes` counter and LPOPs oldest until under budget.
- `backend/routers/guard.py` — `GET /api/v1/runs/{rid}/payload`; reject path now
  passes `error_type=""` (a rejection is a human decision, not an error type).
- `model_inventory.yaml` — added `llama3:70b` @ 40GB (drives the vram_exceeded path).

## Phase 11 REMAINING WORK (do in this order)

### 1. Frontend (TDD: write RED specs first in `frontend/tests/`, then GREEN)
- **`src/components/RunLogConsole.vue`** (facts 81/82) — connects
  `api.runLogSocket(runId)`, collects `{type:"log"}` lines until
  `{type:"replay_complete"}`, then tails; reconnects on socket close (replay
  re-fires because the backend always replays the ring buffer on connect).
- **Crash dump UI** (fact 85) — `WorkspaceView.vue` run-detail panel showing
  `exit_code` + `stderr` for `done`/`failed` runs; also surface the payload
  via `GET /runs/{rid}/payload` and embed `RunLogConsole`.
- **`SystemHealthView.vue`** (fact 101) — connect the telemetry WebSocket
  (`api.telemetrySocket()`) for real-time frames; measure + show request
  latency (ms); show Ollama/inference status from the frame's container list.
  Add `telemetrySocket` to the `mockApi` in `frontend/tests/views.spec.js`.
- Re-run `npx vitest run`; then `npm run build` (refresh `frontend/dist`).

### 2. Facts promotion (`.facts`, repo root) — invoke `facts check` agentically
**ALREADY DONE**: backend facts 66/83/84/89/90 and user-confirmed environment
facts 20/21/22 are promoted to `@implemented`. `.facts` = **141 facts, 6 `@spec`
left**, `facts check` = 17 passed / 0 failed.

Still `@spec` — promote `81, 82, 85, 101` once the Phase 11 frontend lands
(they are frontend-dependent). Remaining after that:
- **48** — "memory-stack carries torch ~1GB" — a rationale fact about an
  external lib; verify against `memory-stack/pyproject.toml` and promote if true.
- **59** — approval before the Docker daemon — Docker-daemon execution is OUT
  OF SCOPE per `PRIMER.md`; stays `@spec` by design.
Never remove a fact. Verify `grep -cE '^- ' .facts` stays ≥140.

### 3. e2e functionality testing (user's explicit request)
"Simulate an environment and focus on e2e actual functionality testing."
Plan: spin up **real** infra (not mocks) and exercise real flows:
- `docker run` a real Redis (`:6379`) and real Qdrant (`:6333`).
- Run the hub backend: `cd stack/ai-hub-manager && REDIS_URL=... QDRANT_URL=...
  .venv/bin/uvicorn backend.main:app --port 8081`.
- Write e2e tests (real `httpx` + real WebSocket against `localhost:8081`):
  full run lifecycle (create→advance→pending→approve→execute→done), HITL
  reject, log-WS replay, sequence creation + unknown-run 404, engine hotswap +
  `vram_exceeded` on `llama3:70b`, memory node list/patch against real Qdrant,
  413 oversized body, 409 illegal transition, payload retrieval.
- Optionally run the whole thing via `cd stack && docker compose up -d hub-manager`.

## Hard rules / contract (NON-NEGOTIABLE — see `AGENTIC_CONTRACT.md`, `PRIMER.md`)
- **TDD**: every change RED-first (watch it fail) → minimal GREEN. Config files
  (Dockerfile/compose) are the TDD exception — verify by building.
- **`facts check`** is the reality oracle — run it at every phase gate; promote
  facts only with empirical evidence; never remove a fact.
- **No torch**: backend never imports/installs torch/transformers; 512MB cap.
- **The user commits in batches** — stage files, NEVER run `git commit`.
- After a phase: output `Continue Work: PASS - <phase> complete.`
- 3 final non-negotiables: verification-before-completion pass, full suite
  GREEN, all in-scope facts `@implemented`.

## Verification commands
```bash
cd /var/home/justin/PROJECTS/Misc/LinkedInAntonio
# backend suite
(cd stack/ai-hub-manager && .venv/bin/python -m pytest tests/ -q)
# frontend suite + build
(cd stack/ai-hub-manager/frontend && npx vitest run && npm run build)
# facts oracle
facts check && grep -cE '^- ' .facts
# torch guard
(cd stack/ai-hub-manager && ! .venv/bin/python -c "import torch" 2>/dev/null && echo OK)
```

## Key context pointers
- `PRIMER.md` — deep architecture + "Out of Scope" boundary.
- `CURRENT_WORK_STATUS.md` — Phase 8–10 completion record.
- `AGENTIC_CONTRACT.md` — the per-phase TDD+facts loop.
- `.facts` — 141-fact verification ledger (reality oracle).
- Memory: `~/.claude/projects/.../memory/` — `project_hub_manager.md`,
  `feedback_agentic_contract.md`, `reference_nlm.md` (emergency NLM debug
  resource — cookies are sensitive, clear after use).
- Independent subagent reviews were run after Phases 8/9/10; an e2e pass (per
  the user) substitutes for a Phase 11 review.

## Current uncommitted state
All Phase 8–11-backend work is **staged but not committed** (per the
batch-commit rule). A leftover Docker image `ai-hub-manager:phase10` exists
locally from Phase 10 verification.
