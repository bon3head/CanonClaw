"""Phase 11 — payload storage, byte-capped logs, structured errors, crash dump."""
import asyncio

import fakeredis.aioredis
import pytest
from fastapi.testclient import TestClient

from backend.deps import get_redis
from backend.main import app
from backend.schemas.guard import ErrorType
from backend.services import log_buffer
from backend.services.log_buffer import append_log, read_logs
from backend.services.run_state import (
    advance_run,
    create_run,
    execute_run,
    get_payload,
    get_run,
    set_payload,
    transition,
)


@pytest.fixture
def redis():
    return fakeredis.aioredis.FakeRedis(decode_responses=True)


async def _pending(redis, model_tag="qwen2.5-coder:7b"):
    run = await create_run(redis, model_tag=model_tag, prompt="p")
    await transition(redis, run["id"], "generating_payload")
    await transition(redis, run["id"], "pending_approval")
    return run["id"]


# --- fact 66: run payload storage ----------------------------------------
async def test_payload_round_trips_under_dedicated_key(redis):
    run = await create_run(redis, model_tag="m", prompt="p")
    await set_payload(redis, run["id"], '{"exploit":"x"}')
    assert await get_payload(redis, run["id"]) == '{"exploit":"x"}'
    assert await redis.exists(f"run:{run['id']}:payload") == 1


async def test_set_payload_rejects_over_10mb(redis):
    run = await create_run(redis, model_tag="m", prompt="p")
    with pytest.raises(ValueError):
        await set_payload(redis, run["id"], "x" * (10 * 1024 * 1024 + 1))


async def test_advance_run_generates_and_stores_a_payload(redis):
    run = await create_run(redis, model_tag="m", prompt="scan target")
    await advance_run(redis, run["id"])
    payload = await get_payload(redis, run["id"])
    assert payload is not None and "scan target" in payload


# --- facts 83/84: byte-capped log ring buffer ----------------------------
async def test_log_buffer_drops_oldest_past_byte_cap(redis, monkeypatch):
    monkeypatch.setattr(log_buffer, "LOG_BYTE_CAP", 200)
    for i in range(100):
        await append_log(redis, "r1", f"logline-{i:04d}-padding")
    logs = await read_logs(redis, "r1")
    assert sum(len(line.encode()) for line in logs) <= 200
    assert "logline-0099" in logs[-1]
    assert all("logline-0000" not in line for line in logs)


# --- facts 89/90: structured error taxonomy ------------------------------
def test_error_type_enum_uses_canonical_values():
    assert ErrorType.INFERENCE_TIMEOUT.value == "inference_timeout"
    assert ErrorType.VRAM_EXCEEDED.value == "vram_exceeded"
    assert ErrorType.SANDBOX_FAILURE.value == "sandbox_failure"


async def test_sandbox_exception_yields_sandbox_failure(redis):
    rid = await _pending(redis)

    async def boom():
        raise RuntimeError("segfault in fuzzer")

    await execute_run(redis, rid, work=boom)
    run = await get_run(redis, rid)
    assert run["status"] == "failed"
    assert run["error_type"] == "sandbox_failure"


async def test_oversized_model_yields_vram_exceeded(redis):
    rid = await _pending(redis, model_tag="llama3:70b")  # catalogued at 40GB
    await execute_run(redis, rid)
    run = await get_run(redis, rid)
    assert run["status"] == "failed"
    assert run["error_type"] == "vram_exceeded"


async def test_payload_timeout_yields_inference_timeout(redis):
    run = await create_run(redis, model_tag="m", prompt="p")

    async def slow():
        raise asyncio.TimeoutError()

    await advance_run(redis, run["id"], generate=slow)
    out = await get_run(redis, run["id"])
    assert out["status"] == "failed"
    assert out["error_type"] == "inference_timeout"


# --- fact 85: crash dump (exit code + stderr) ----------------------------
async def test_failed_run_retains_exit_code_and_stderr(redis):
    rid = await _pending(redis)

    async def boom():
        raise RuntimeError("heap corruption")

    await execute_run(redis, rid, work=boom)
    run = await get_run(redis, rid)
    assert run["exit_code"] == 1
    assert "heap corruption" in run["stderr"]


async def test_successful_run_has_zero_exit_code(redis):
    rid = await _pending(redis)
    await execute_run(redis, rid)
    assert (await get_run(redis, rid))["exit_code"] == 0


# --- HTTP: payload endpoint ----------------------------------------------
def test_get_run_payload_endpoint_returns_generated_payload():
    fake = fakeredis.aioredis.FakeRedis(decode_responses=True)
    app.dependency_overrides[get_redis] = lambda: fake
    try:
        client = TestClient(app)
        rid = client.post(
            "/api/v1/runs", json={"model_tag": "m", "prompt": "scan"}
        ).json()["id"]
        resp = client.get(f"/api/v1/runs/{rid}/payload")
        assert resp.status_code == 200
        assert resp.json()["payload"]
    finally:
        app.dependency_overrides.clear()
