"""e2e WebSocket functionality tests — real WebSocket clients against the live
hub backend on :8081.
"""
import asyncio
import json
import uuid

import redis.asyncio as redis_asyncio
import websockets

from backend.services.log_buffer import append_log

WS_BASE = "ws://127.0.0.1:8081"


async def test_telemetry_stream_pushes_health_frames():
    """The telemetry socket streams a TelemetryFrame with live host health."""
    async with websockets.connect(f"{WS_BASE}/api/v1/telemetry/stream") as ws:
        frame = json.loads(await asyncio.wait_for(ws.recv(), timeout=10))
    assert "ts" in frame
    assert "health" in frame and "containers" in frame["health"]
    assert "metrics" in frame


async def test_run_log_ws_replays_the_ring_buffer():
    """A run's log socket replays every buffered line, then a replay_complete
    marker — verified against real memory-redis."""
    rid = str(uuid.uuid4())
    r = redis_asyncio.from_url("redis://localhost:6379", decode_responses=True)
    try:
        await append_log(r, rid, "fuzzer started")
        await append_log(r, rid, "iteration 1 — heap probe")

        lines = []
        async with websockets.connect(
            f"{WS_BASE}/api/v1/runs/{rid}/logs"
        ) as ws:
            while True:
                msg = json.loads(await asyncio.wait_for(ws.recv(), timeout=10))
                if msg["type"] == "replay_complete":
                    break
                if msg["type"] == "log":
                    lines.append(msg["line"])

        assert "fuzzer started" in lines
        assert "iteration 1 — heap probe" in lines
    finally:
        await r.delete(f"run:{rid}:logs", f"run:{rid}:logs:bytes")
        await r.aclose()
