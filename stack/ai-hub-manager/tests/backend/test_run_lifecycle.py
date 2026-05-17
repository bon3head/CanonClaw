"""Phase 8.5 — run lifecycle integration: state machine + sandbox lock."""
import asyncio

import fakeredis.aioredis
import pytest

from backend.services.run_state import (
    IllegalTransition,
    create_run,
    execute_run,
    get_run,
    transition,
)


@pytest.fixture
def redis():
    return fakeredis.aioredis.FakeRedis(decode_responses=True)


async def _pending_run(redis) -> str:
    """Create a run and walk it to the HITL gate."""
    run = await create_run(redis, model_tag="m", prompt="p")
    await transition(redis, run["id"], "generating_payload")
    await transition(redis, run["id"], "pending_approval")
    return run["id"]


async def test_illegal_transition_raises(redis):
    run = await create_run(redis, model_tag="m", prompt="p")
    with pytest.raises(IllegalTransition):
        await transition(redis, run["id"], "done")  # queued -> done is illegal


async def test_linear_transition_sequence(redis):
    rid = await _pending_run(redis)
    assert (await get_run(redis, rid))["status"] == "pending_approval"
    # pending_approval -> done skips executing_sandbox — illegal
    with pytest.raises(IllegalTransition):
        await transition(redis, rid, "done")


async def test_run_stays_pending_without_approval(redis):
    """HITL gate — a run never auto-advances past pending_approval."""
    rid = await _pending_run(redis)
    assert (await get_run(redis, rid))["status"] == "pending_approval"


async def test_sandbox_lock_serializes_execution(redis):
    """8GB VRAM ceiling — only one run may be in executing_sandbox at a time."""
    r1 = await _pending_run(redis)
    r2 = await _pending_run(redis)

    r1_inside = asyncio.Event()
    release_r1 = asyncio.Event()

    async def work1():
        r1_inside.set()
        await release_r1.wait()

    t1 = asyncio.create_task(execute_run(redis, r1, work=work1))
    await r1_inside.wait()                       # r1 now holds the lock
    t2 = asyncio.create_task(execute_run(redis, r2))
    await asyncio.sleep(0)                       # give t2 a chance to run

    # r1 is executing; r2 must still be blocked at the lock (pending_approval)
    assert (await get_run(redis, r1))["status"] == "executing_sandbox"
    assert (await get_run(redis, r2))["status"] == "pending_approval"

    release_r1.set()
    await asyncio.gather(t1, t2)
    assert (await get_run(redis, r1))["status"] == "done"
    assert (await get_run(redis, r2))["status"] == "done"
