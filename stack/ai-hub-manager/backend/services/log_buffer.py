"""Phase 8.5 / 11 — Redis-backed ring buffer for sandbox run logs.

Logs live in a Redis list at ``run:{rid}:logs``. The buffer is hard-capped at
``LOG_BYTE_CAP`` bytes of log content per run: a sibling counter
``run:{rid}:logs:bytes`` tracks the running total, and after every append the
oldest lines are dropped (LPOP) until the buffer is back under budget.
"""

# hard cap on retained log content per run — 50MB
LOG_BYTE_CAP = 50 * 1024 * 1024


def _key(rid: str) -> str:
    return f"run:{rid}:logs"


def _bytes_key(rid: str) -> str:
    return f"run:{rid}:logs:bytes"


def _size(line: str) -> int:
    return len(line.encode())


async def append_log(redis, rid: str, line: str) -> None:
    """Append a log line, evicting oldest lines until under the 50MB cap."""
    await redis.rpush(_key(rid), line)
    total = await redis.incrby(_bytes_key(rid), _size(line))
    while total > LOG_BYTE_CAP:
        oldest = await redis.lpop(_key(rid))
        if oldest is None:
            break
        total = await redis.decrby(_bytes_key(rid), _size(oldest))


async def read_logs(redis, rid: str) -> list[str]:
    """Return all retained log lines for a run, oldest first."""
    return await redis.lrange(_key(rid), 0, -1)
