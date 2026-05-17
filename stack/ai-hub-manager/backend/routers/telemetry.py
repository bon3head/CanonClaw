"""Phase 8.2 — WebSocket telemetry stream.

Pushes a TelemetryFrame (health + metrics + LiteLLM spend) every 2 seconds. The
first frame is sent immediately on connect so consumers render without delay.
"""
import asyncio
import time

from fastapi import APIRouter, Depends, WebSocket, WebSocketDisconnect

from backend.deps import get_redis, get_settings
from backend.schemas.telemetry import TelemetryFrame
from backend.services.health import collect_snapshot
from backend.services.metrics_reader import read_metrics
from backend.services.spend_reader import read_spend

router = APIRouter(prefix="/api/v1/telemetry", tags=["telemetry"])

PUSH_INTERVAL_SECONDS = 2


@router.websocket("/stream")
async def telemetry_stream(websocket: WebSocket, redis=Depends(get_redis)) -> None:
    """Stream telemetry frames every 2s until the client disconnects."""
    await websocket.accept()
    settings = get_settings()
    try:
        while True:
            loop = asyncio.get_running_loop()
            frame = TelemetryFrame(
                ts=time.time(),
                # collect_snapshot blocks (psutil + docker subprocess); offload
                # it so the 2s push loop never stalls the event loop.
                health=await loop.run_in_executor(None, collect_snapshot),
                metrics=await read_metrics(redis),
                spend=await read_spend(settings),
            )
            await websocket.send_json(frame.model_dump())
            await asyncio.sleep(PUSH_INTERVAL_SECONDS)
    except WebSocketDisconnect:
        return
