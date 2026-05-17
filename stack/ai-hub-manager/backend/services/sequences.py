"""Sequence persistence — a strictly ordered chain of run IDs in Redis.

A sequence is stored as a hash ``sequence:{sid}`` with the ordered run IDs
serialized as JSON, preserving insertion order exactly.
"""
import json
import uuid


async def create_sequence(redis, run_ids: list[str]) -> dict:
    """Persist a new sequence in the ``ready`` state and return it."""
    sid = str(uuid.uuid4())
    record = {"id": sid, "run_ids": json.dumps(run_ids), "status": "ready"}
    await redis.hset(f"sequence:{sid}", mapping=record)
    await redis.sadd("sequences:index", sid)
    return {"id": sid, "run_ids": run_ids, "status": "ready"}


async def get_sequence(redis, sid: str) -> dict | None:
    """Return the sequence record, or ``None`` if no such sequence exists."""
    data = await redis.hgetall(f"sequence:{sid}")
    if not data:
        return None

    run_ids = json.loads(data["run_ids"])
    status = data["status"]

    # If the sequence is ostensibly ready, check if any constituent run failed
    if status == "ready":
        for rid in run_ids:
            r_status = await redis.hget(f"run:{rid}", "status")
            if r_status == "failed":
                status = "failed"
                await redis.hset(f"sequence:{sid}", "status", "failed")
                break

    return {
        "id": data["id"],
        "run_ids": run_ids,
        "status": status,
    }
