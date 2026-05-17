"""Phase 8.5 — guard router: run creation, HITL approval, live log stream.

This is the Action Guard. No payload reaches the sandbox without an operator's
explicit approval, and the log WebSocket replays the ring buffer on connect so
a late-joining operator never misses earlier output.
"""
import asyncio

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, WebSocket
from fastapi import WebSocketDisconnect

from backend.deps import get_redis
from backend.schemas.guard import (
    ApprovalDecision,
    RunList,
    RunPayload,
    SandboxRun,
    SandboxRunCreate,
)
from backend.services.log_buffer import read_logs
from backend.services.run_state import (
    advance_run,
    create_run,
    execute_run,
    get_payload,
    get_run,
    list_pending,
    list_runs,
    set_error,
)

router = APIRouter(prefix="/api/v1/runs", tags=["guard"])

LOG_TAIL_INTERVAL_SECONDS = 1


@router.post("", status_code=201, response_model=SandboxRun)
async def create_sandbox_run(
    body: SandboxRunCreate,
    background: BackgroundTasks,
    redis=Depends(get_redis),
) -> SandboxRun:
    """Enqueue a run and schedule it to walk to the HITL approval gate."""
    run = await create_run(redis, model_tag=body.model_tag, prompt=body.prompt)
    background.add_task(advance_run, redis, run["id"])
    return SandboxRun(**run)


@router.get("", response_model=RunList)
async def list_all_runs(redis=Depends(get_redis)) -> RunList:
    """List every known run."""
    return RunList(runs=[SandboxRun(**r) for r in await list_runs(redis)])


@router.get("/pending", response_model=RunList)
async def list_pending_runs(redis=Depends(get_redis)) -> RunList:
    """List runs awaiting operator approval."""
    return RunList(runs=[SandboxRun(**r) for r in await list_pending(redis)])


@router.get("/{rid}", response_model=SandboxRun)
async def get_sandbox_run(rid: str, redis=Depends(get_redis)) -> SandboxRun:
    """Fetch a single run by id."""
    run = await get_run(redis, rid)
    if run is None:
        raise HTTPException(status_code=404, detail=f"Unknown run: {rid}")
    return SandboxRun(**run)


@router.get("/{rid}/payload", response_model=RunPayload)
async def get_sandbox_run_payload(rid: str, redis=Depends(get_redis)) -> RunPayload:
    """Fetch the generated payload artifact for a run."""
    if await get_run(redis, rid) is None:
        raise HTTPException(status_code=404, detail=f"Unknown run: {rid}")
    payload = await get_payload(redis, rid)
    if payload is None:
        raise HTTPException(status_code=404, detail=f"Run {rid} has no payload yet")
    return RunPayload(payload=payload)


@router.post("/{rid}/approve", response_model=SandboxRun)
async def approve_run(
    rid: str,
    decision: ApprovalDecision,
    background: BackgroundTasks,
    redis=Depends(get_redis),
) -> SandboxRun:
    """The two-stage Action Guard.

    Stage 1 validates the run is actually awaiting approval (else 409).
    Stage 2 applies the verdict: approve schedules sandbox execution under the
    VRAM lock; reject moves the run to ``failed`` with the operator's reason.
    """
    run = await get_run(redis, rid)
    if run is None:
        raise HTTPException(status_code=404, detail=f"Unknown run: {rid}")
    if run["status"] != "pending_approval":
        raise HTTPException(
            status_code=409,
            detail=f"Run {rid} is {run['status']}, not pending_approval",
        )
    if decision.operator_id:
        await redis.hset(f"run:{rid}", mapping={"operator_id": decision.operator_id})
    if decision.approve:
        background.add_task(execute_run, redis, rid)
    else:
        # a rejection is a human decision — it carries a reason, not an error_type
        await set_error(redis, rid, "", decision.reason or "rejected by operator")
    return SandboxRun(**(await get_run(redis, rid)))


@router.websocket("/{rid}/logs")
async def stream_run_logs(websocket: WebSocket, rid: str, redis=Depends(get_redis)) -> None:
    """Replay the run's log ring buffer, then tail new lines live."""
    await websocket.accept()
    try:
        replayed = await read_logs(redis, rid)
        for line in replayed:
            await websocket.send_json({"type": "log", "line": line})
        await websocket.send_json({"type": "replay_complete"})
        seen = len(replayed)
        while True:
            await asyncio.sleep(LOG_TAIL_INTERVAL_SECONDS)
            current = await read_logs(redis, rid)
            for line in current[seen:]:
                await websocket.send_json({"type": "log", "line": line})
            seen = len(current)
    except WebSocketDisconnect:
        return
