# RESUME PRIMER — AI Hub Manager, e2e phase in progress

**Read this first to resume.** Branch `stage3-hub-manager`.
Working dir: `/var/home/justin/PROJECTS/Misc/LinkedInAntonio`.
Hub Manager root: `stack/ai-hub-manager/`.

## Where we are (2026-05-16)

- **Phases 8.1–10: COMPLETE & verified.** Backend FastAPI + Vue 3 + Docker.
- **Phase 11 backend: COMPLETE.** Payload key, 50MB log cap, error taxonomy.
- **Phase 11 frontend: COMPLETE this session.** `RunLogConsole.vue` (WS log
  replay), crash-dump run-detail panel in `WorkspaceView.vue`, `SystemHealthView`
  telemetry/latency/Ollama. Frontend suite **28/28**, `npm run build` green.
- **e2e functionality testing: IN PROGRESS** — current phase.

## Verified baseline (re-run to confirm)
```bash
cd stack/ai-hub-manager && .venv/bin/python -m pytest tests/ -q          # 52/52
cd stack/ai-hub-manager/frontend && npx vitest run                       # 28/28
facts check   # 22 pass / 87 fail (ASH @spec red TDD tests — by design) / 97 manual
```
torch absent from backend venv. `.facts` = **206 facts**.

## The `.facts` ledger — IMPORTANT history
`.facts` was previously CLOBBERED (53→16→14). It was restored from commit
`47393ba` (the 53-fact "Antonio Stack — AI Hub Manager" ledger) and then
expanded by an independent agent to **206 facts**:
- Baseline tier (Phases 8–11): `@implemented` (command-backed) / Phase 11
  frontend now `@implemented` (7 facts: xtf, 5u8, wbp, ijm, sxx, 7bc, was).
- ASH tier (39 stage sections, MASTER_SPEC primitives): `@spec` — each is a
  **failing TDD test** (`bun test tests/ash/...`), red until built, then promote.
- The old 14 ASH "GATE" facts are preserved at `docs/ash.facts` (gitignored)
  + git history `b1a11f0`. **Never remove a fact. Verify count ≥ 206.**

## e2e phase — plan & state
Real infra is **already running** (no container setup needed):
`memory-redis` (valkey, :6379) and `memory-qdrant` (:6333). Backend defaults
(`redis://localhost:6379`, `http://localhost:6333`) point straight at them.

The hub backend runs on **127.0.0.1:8081** (background uvicorn; restart with
`cd stack/ai-hub-manager && .venv/bin/uvicorn backend.main:app --host 127.0.0.1 --port 8081`).
e2e deps in venv: httpx 0.28.1, websockets 16.0, pytest_asyncio (`asyncio_mode=auto`).

e2e tests live in `stack/ai-hub-manager/tests/e2e/` (NEW). Run with
`.venv/bin/python -m pytest tests/e2e/ -q` while the server is up.

### Endpoint contracts (learned from routers)
- `POST /api/v1/runs` `{model_tag,prompt}` → 201 `SandboxRun` (status `queued`);
  a background `advance_run` task then drives it to `pending_approval` with a
  generated payload. Poll `GET /api/v1/runs/{rid}` until `pending_approval`.
- `POST /api/v1/runs/{rid}/approve` `{approve,operator_id?,reason?}` →
  404 unknown / 409 if not `pending_approval`; approve→background `execute_run`
  →`done` (exit_code 0); reject→`failed` (error_type "", error_detail=reason).
- `GET /api/v1/runs` · `/runs/pending` · `/runs/{rid}` · `/runs/{rid}/payload`
  (404 if no payload yet).
- `vram_exceeded`: a run on model `llama3:70b` (catalogued 40GB > 8GB ceiling)
  fails with `error_type=vram_exceeded` on execute.
- `POST /api/v1/sequences` `{run_ids}` → 201 (404 if any run_id unknown);
  `GET /api/v1/sequences/{sid}`.
- `GET /api/v1/engine/models` · `/engine/state` · `POST /engine/hotswap` `{model_tag}`.
- `GET /api/v1/memory/nodes?collection=nexus` · `PATCH /memory/nodes/{id}?collection=`
  — against the real Qdrant `nexus` collection (404 unknown collection/node).
- 413: middleware rejects `Content-Length` > 10MB.
- ws `/api/v1/runs/{rid}/logs`: replays `{type:"log"}` lines, `{type:"replay_complete"}`,
  then tails. ws `/api/v1/telemetry/stream`: a `TelemetryFrame` every 2s.

### e2e tasks (TaskList #9–#13)
9 ✅ stand up server · 10 write e2e REST tests · 11 write e2e WS tests ·
12 run + triage · 13 e2e facts + verification gate. Any e2e failure is a real
integration bug (real valkey/qdrant vs fakeredis/in-memory unit mocks).

## Hard rules / contract
- **TDD**: RED-first, watch fail, minimal GREEN. (e2e tests verify an already-built
  system — a failure is a genuine integration finding, not a RED-first cycle.)
- **`facts check`** is the oracle; promote `@spec`→`@implemented` only with
  evidence; trace the fact LABEL to code, not just a passing command. Never
  remove a fact.
- **No torch** in the backend; 512MB cap.
- **User commits in batches** — stage files, NEVER run `git commit`.
- After a phase: `Continue Work: PASS - <phase> complete.`

## NotebookLM
Use `cross_notebook_query` across project notebooks (per user instruction).
Notebook Alpha `2b85de97-...` (architecture/specs), Notebook Beta
`e0ff9194-...`. Auth via `nlm login --manual --file docs/AGENTcookiesFILE.txt`
then `refresh_auth`.

## Key pointers
- `PRIMER.md` — deep architecture authority. `MASTER_SPEC.md` — ASH blueprint.
- `AGENTIC_CONTRACT.md` — per-phase TDD+facts loop.
- `CURRENT_WORK_STATUS.md` — Phase 8–10 record (pre-Phase-11; slightly stale).
- Memory `project_hub_manager.md` is STALE (says 141 facts / Phases 8–10) —
  update it: Phase 11 done, 206-fact ledger.
