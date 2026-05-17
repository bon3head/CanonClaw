"""Phase 8.5 / 11 — run state machine, VRAM lock, payloads, error taxonomy.

The lifecycle is strictly linear::

    queued -> generating_payload -> pending_approval
           -> executing_sandbox -> done

``failed`` is reachable from any non-terminal state. ``transition`` is the
single chokepoint: every status change is validated against
``ALLOWED_TRANSITIONS``.

Run state is persisted in Redis (no PostgreSQL): a hash at ``run:{rid}``, a
membership set ``runs:index``, and the generated payload as a string at
``run:{rid}:payload``. Nullable fields are stored as empty strings.
"""
import asyncio
import json
import uuid
from datetime import datetime, timezone

from backend.schemas.guard import ErrorType
from backend.services.engine_state import VRAM_TOTAL_GB
from backend.services.model_inventory import find_model

# state -> the set of states it may legally move to
ALLOWED_TRANSITIONS: dict[str, set[str]] = {
    "queued": {"generating_payload", "failed"},
    "generating_payload": {"pending_approval", "failed"},
    "pending_approval": {"executing_sandbox", "failed"},
    "executing_sandbox": {"done", "failed"},
    "done": set(),
    "failed": set(),
}

# 8GB VRAM ceiling — only one run may occupy the sandbox at a time.
SANDBOX_LOCK = asyncio.Lock()

# a generated payload (AST / code artifact) is capped at 10MB
PAYLOAD_BYTE_CAP = 10 * 1024 * 1024

# fields persisted as "" when null; restored to None/int on read
_NULLABLE = ("operator_id", "error_type", "error_detail", "stderr")


class IllegalTransition(Exception):
    """Raised when a status change violates the linear lifecycle."""


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _deserialize(data: dict) -> dict:
    """Restore a Redis hash to typed Python values ("" -> None, int)."""
    run = dict(data)
    for key in _NULLABLE:
        if run.get(key, "") == "":
            run[key] = None
    run["exit_code"] = int(run["exit_code"]) if run.get("exit_code") else None
    return run


async def create_run(redis, *, model_tag: str, prompt: str) -> dict:
    """Persist a new run in the ``queued`` state and return it."""
    rid = str(uuid.uuid4())
    now = _now()
    record = {
        "id": rid,
        "status": "queued",
        "model_tag": model_tag,
        "prompt": prompt,
        "operator_id": "",
        "created_at": now,
        "updated_at": now,
        "exit_code": "",
        "error_type": "",
        "error_detail": "",
        "stderr": "",
    }
    await redis.hset(f"run:{rid}", mapping=record)
    await redis.sadd("runs:index", rid)
    return _deserialize(record)


async def get_run(redis, rid: str) -> dict | None:
    """Return the run record, or ``None`` if no such run exists."""
    data = await redis.hgetall(f"run:{rid}")
    return _deserialize(data) if data else None


async def list_runs(redis) -> list[dict]:
    """Return every known run."""
    ids = await redis.smembers("runs:index")
    runs = [await get_run(redis, rid) for rid in ids]
    return [r for r in runs if r is not None]


async def list_pending(redis) -> list[dict]:
    """Return runs waiting at the HITL approval gate."""
    return [r for r in await list_runs(redis) if r["status"] == "pending_approval"]


async def transition(redis, rid: str, to_state: str) -> None:
    """Move a run to ``to_state``, raising IllegalTransition if not allowed."""
    run = await get_run(redis, rid)
    if run is None:
        raise IllegalTransition(f"unknown run: {rid}")
    current = run["status"]
    if to_state not in ALLOWED_TRANSITIONS.get(current, set()):
        raise IllegalTransition(f"{current} -> {to_state}")
    await redis.hset(f"run:{rid}", mapping={"status": to_state, "updated_at": _now()})


async def set_error(
    redis, rid: str, error_type: str, error_detail: str, stderr: str = ""
) -> None:
    """Move a run to ``failed`` and record the crash dump — in one atomic write.

    ``error_type`` is one of the ``ErrorType`` values, or "" for an operator
    rejection (a rejection is a human decision, not a system error type).
    """
    run = await get_run(redis, rid)
    if run is None:
        raise IllegalTransition(f"unknown run: {rid}")
    if "failed" not in ALLOWED_TRANSITIONS.get(run["status"], set()):
        raise IllegalTransition(f"{run['status']} -> failed")
    await redis.hset(
        f"run:{rid}",
        mapping={
            "status": "failed",
            "updated_at": _now(),
            "error_type": error_type,
            "error_detail": error_detail,
            "stderr": stderr,
            "exit_code": "1",
        },
    )


# --- generated payload ----------------------------------------------------
async def set_payload(redis, rid: str, payload: str) -> None:
    """Store a run's generated payload at ``run:{rid}:payload`` (10MB cap)."""
    if len(payload.encode()) > PAYLOAD_BYTE_CAP:
        raise ValueError(f"payload exceeds {PAYLOAD_BYTE_CAP} bytes")
    await redis.set(f"run:{rid}:payload", payload)


async def get_payload(redis, rid: str) -> str | None:
    """Return a run's generated payload, or ``None`` if none was stored."""
    return await redis.get(f"run:{rid}:payload")


async def _default_payload(redis, rid: str) -> str:
    """Build the stub payload artifact for the generating_payload stage."""
    run = await get_run(redis, rid)
    return json.dumps(
        {
            "run_id": rid,
            "model_tag": run["model_tag"],
            "prompt": run["prompt"],
            "artifact": f"<generated payload for: {run['prompt']}>",
        }
    )


# --- lifecycle drivers ----------------------------------------------------
async def advance_run(redis, rid: str, generate=None) -> None:
    """Background task: generate the payload, then stop at the HITL gate.

    A run never auto-advances past ``pending_approval``. If payload generation
    times out the run fails fast with an ``inference_timeout`` error. ``generate``
    is a dependency-injection seam for tests.
    """
    await transition(redis, rid, "generating_payload")
    try:
        payload = await generate() if generate else await _default_payload(redis, rid)
    except (asyncio.TimeoutError, TimeoutError) as exc:
        await set_error(
            redis,
            rid,
            ErrorType.INFERENCE_TIMEOUT.value,
            "payload generation timed out",
            stderr=repr(exc),
        )
        return
    await set_payload(redis, rid, payload)
    await transition(redis, rid, "pending_approval")
    await redis.rpush("approvals:queue", rid)


async def execute_run(redis, rid: str, work=None) -> None:
    """Run the sandbox stage under the VRAM lock, then mark the run done.

    Before executing, the run's model is checked against the 8GB ceiling — an
    oversized model fails fast with ``vram_exceeded`` rather than OOM-ing the
    GPU. A crash inside ``work`` fails with ``sandbox_failure`` and a stderr
    crash dump. ``work`` is a dependency-injection seam for tests.
    """
    async with SANDBOX_LOCK:
        await transition(redis, rid, "executing_sandbox")
        run = await get_run(redis, rid)
        model = find_model(run["model_tag"])
        if model and float(model["vram_gb"]) > VRAM_TOTAL_GB:
            await set_error(
                redis,
                rid,
                ErrorType.VRAM_EXCEEDED.value,
                f"{run['model_tag']} needs {model['vram_gb']}GB, ceiling is {VRAM_TOTAL_GB}GB",
                stderr="CUDA error: out of memory",
            )
            return
        try:
            if work is not None:
                await work()
        except Exception as exc:  # noqa: BLE001 — any sandbox crash is reported
            await set_error(
                redis,
                rid,
                ErrorType.SANDBOX_FAILURE.value,
                "sandbox execution failed",
                stderr=repr(exc),
            )
            return
        await redis.hset(f"run:{rid}", mapping={"exit_code": "0", "stderr": ""})
        await transition(redis, rid, "done")
