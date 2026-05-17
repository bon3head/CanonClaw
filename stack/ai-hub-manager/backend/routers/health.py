"""Health check endpoint — system metrics and container status.

The collection logic lives in ``backend.services.health`` so the REST endpoint
and the WebSocket telemetry stream report identical metrics.
"""
import asyncio

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from backend.services.health import collect_snapshot

router = APIRouter(prefix="/api/v1/health", tags=["health"])


class ContainerStatus(BaseModel):
    """Container info from docker ps."""

    name: str
    status: str
    mem_mb: float | None = None


class HealthSnapshot(BaseModel):
    """System health snapshot."""

    cpu_pct: float
    ram_used_mb: float
    ram_total_mb: float
    load1: float
    threads: int
    containers: list[ContainerStatus]


@router.get("/snapshot", response_model=HealthSnapshot)
async def health_snapshot() -> HealthSnapshot:
    """Return system health metrics and container status."""
    try:
        # collect_snapshot blocks (psutil + docker subprocess) — offload it.
        loop = asyncio.get_running_loop()
        snapshot = await loop.run_in_executor(None, collect_snapshot)
        return HealthSnapshot(**snapshot)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Health check failed: {e}")
