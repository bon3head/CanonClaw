"""Advanced integration tests — hitting real local infrastructure (Redis) to 
verify the business logic of sequences and log buffers.
"""
import json
import uuid
import pytest
import redis.asyncio as redis_asyncio

from backend.services.sequences import create_sequence, get_sequence
from backend.services.run_state import create_run, set_error
from backend.services.log_buffer import append_log, read_logs

REDIS_URL = "redis://localhost:6379"


@pytest.fixture
async def real_redis():
    r = redis_asyncio.from_url(REDIS_URL, decode_responses=True)
    yield r
    await r.aclose()


@pytest.mark.asyncio
async def test_sequence_failure_integration(real_redis):
    """Verify that get_sequence correctly bubbles up failure from runs."""
    r1 = await create_run(real_redis, model_tag="m", prompt="p1")
    r2 = await create_run(real_redis, model_tag="m", prompt="p2")
    
    seq = await create_sequence(real_redis, [r1["id"], r2["id"]])
    sid = seq["id"]
    
    # initially ready
    s = await get_sequence(real_redis, sid)
    assert s["status"] == "ready"
    
    # fail r2
    await set_error(real_redis, r2["id"], "vram_exceeded", "oom")
    
    # now sequence should be failed
    s = await get_sequence(real_redis, sid)
    assert s["status"] == "failed"
    
    # cleanup
    await real_redis.delete(f"sequence:{sid}", f"run:{r1['id']}", f"run:{r2['id']}")


@pytest.mark.asyncio
async def test_log_buffer_integration(real_redis):
    """Verify byte-accurate LTRIM in the log buffer."""
    rid = str(uuid.uuid4())
    try:
        # 10 lines of 1MB each
        for i in range(10):
            await append_log(real_redis, rid, "x" * (1024 * 1024))
            
        # check size
        size = await real_redis.get(f"run:{rid}:logs:bytes")
        assert int(size) == 10 * 1024 * 1024
        
        # now fill past 50MB (using a smaller cap for faster test if possible? 
        # No, service uses 50MB constant. I'll just use 55 lines)
        for i in range(50):
            await append_log(real_redis, rid, "y" * (1024 * 1024))
            
        size = await real_redis.get(f"run:{rid}:logs:bytes")
        assert int(size) <= 50 * 1024 * 1024
        
        # verify the tail is 'y'
        logs = await read_logs(real_redis, rid)
        assert logs[-1].startswith("y")
        # the 'x' should be gone
        assert not any(l.startswith("x") for l in logs)
        
    finally:
        await real_redis.delete(f"run:{rid}:logs", f"run:{rid}:logs:bytes")
