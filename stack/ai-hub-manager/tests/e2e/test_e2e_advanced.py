"""Advanced e2e stability tests — simulating real-world developer edge cases
such as sequence failures, log overflows, and late-joining WS clients.
"""
import asyncio
import json
import time
import uuid

import pytest
import redis.asyncio as redis_asyncio
import websockets

WS_BASE = "ws://127.0.0.1:8081"
REDIS_URL = "redis://localhost:6379"


async def _poll(client, rid, *targets, timeout=12.0):
    """Poll GET /runs/{rid} until status is one of targets (background-driven)."""
    deadline = time.monotonic() + timeout
    last = None
    while time.monotonic() < deadline:
        last = (await client.get(f"/api/v1/runs/{rid}")).json()
        if last["status"] in targets:
            return last
        await asyncio.sleep(0.15)
    raise AssertionError(
        f"run {rid}: wanted {targets}, last status {last and last['status']}"
    )


async def _new_run(client, model_tag="qwen2.5-coder:7b", prompt="scan target host"):
    r = await client.post(
        "/api/v1/runs", json={"model_tag": model_tag, "prompt": prompt}
    )
    assert r.status_code == 201, r.text
    return r.json()


@pytest.mark.asyncio
async def test_debug_connectivity():
    import httpx
    async with httpx.AsyncClient(base_url="http://127.0.0.1:8081") as c:
        r = await c.get("/api/v1/health/snapshot")
        assert r.status_code == 200

@pytest.mark.asyncio
async def test_sequence_halt_on_constituent_failure(client):
    """GATE: e2e: A sequence of runs must halt and record a sequence-level error
    if any constituent run fails."""
    # r1 is valid (small model), r2 is oversized (vram_exceeded)
    r1_id = (await _new_run(client, prompt="valid run alpha"))["id"]
    r2_id = (await _new_run(client, model_tag="llama3:70b", prompt="oversized"))["id"]

    seq_r = await client.post("/api/v1/sequences", json={"run_ids": [r1_id, r2_id]})
    assert seq_r.status_code == 201
    sid = seq_r.json()["id"]

    # approve r1 -> it should finish normally
    await _poll(client, r1_id, "pending_approval")
    await client.post(f"/api/v1/runs/{r1_id}/approve", json={"approve": True})
    await _poll(client, r1_id, "done")

    # approve r2 -> it should fail with vram_exceeded
    await _poll(client, r2_id, "pending_approval")
    await client.post(f"/api/v1/runs/{r2_id}/approve", json={"approve": True})
    await _poll(client, r2_id, "failed")

    # verify the sequence reflects the failure and 'halted' semantics
    s = (await client.get(f"/api/v1/sequences/{sid}")).json()
    assert s["status"] == "failed", "Sequence should be failed if a run failed"


@pytest.mark.asyncio
async def test_log_overflow_stability(client):
    """GATE: e2e: The log ring buffer must accurately drop prefix data when a 
    run exceeds 50MB, maintaining a consistent head pointer."""
    rid = (await _new_run(client, prompt="log fuzzer"))["id"]
    
    # simulate heavy logging directly via Redis service to hit the 50MB cap
    from backend.services.log_buffer import append_log
    r = redis_asyncio.from_url(REDIS_URL, decode_responses=True)
    try:
        # 1000 lines of 60KB each = ~60MB total (> 50MB cap)
        line = "x" * 60000
        for i in range(1000):
            await append_log(r, rid, f"L{i}: {line}")
        
        # verify size in redis is within the 50MB limit (+ leeway for keys)
        size_bytes = await r.get(f"run:{rid}:logs:bytes")
        assert int(size_bytes) <= 50 * 1024 * 1024
        
        # verify we can still pull the tail
        async with websockets.connect(f"{WS_BASE}/api/v1/runs/{rid}/logs") as ws:
            # first msg should be a log from the tail, since head was pruned
            msg = json.loads(await asyncio.wait_for(ws.recv(), timeout=5.0))
            assert msg["type"] == "log"
            # L0 should have been pruned
            assert not msg["line"].startswith("L0:")
    finally:
        await r.delete(f"run:{rid}:logs", f"run:{rid}:logs:bytes")
        await r.aclose()


@pytest.mark.asyncio
async def test_ghost_replay_for_late_joining_client(client):
    """GATE: e2e: WebSocket log subscribers must receive the full historical 
    replay even if the run completed before they connected."""
    rid = (await _new_run(client, prompt="historical replay test"))["id"]
    
    from backend.services.log_buffer import append_log
    r = redis_asyncio.from_url(REDIS_URL, decode_responses=True)
    try:
        await append_log(r, rid, "event alpha")
        await append_log(r, rid, "event beta")
        
        # drive run to completion via approval
        await _poll(client, rid, "pending_approval")
        await client.post(f"/api/v1/runs/{rid}/approve", json={"approve": True})
        await _poll(client, rid, "done")
        
        # now connect WS as a 'late joiner'
        lines = []
        async with websockets.connect(f"{WS_BASE}/api/v1/runs/{rid}/logs") as ws:
            while True:
                msg = json.loads(await asyncio.wait_for(ws.recv(), timeout=5.0))
                if msg["type"] == "replay_complete":
                    break
                if msg["type"] == "log":
                    lines.append(msg["line"])
        
        assert "event alpha" in lines
        assert "event beta" in lines
    finally:
        await r.delete(f"run:{rid}:logs", f"run:{rid}:logs:bytes")
        await r.aclose()
