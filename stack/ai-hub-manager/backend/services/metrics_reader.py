"""Async reader for the MetricsPlane Redis key convention.

memory-stack's MetricsPlane stores each metric as a capped Redis list
``metrics:<name>`` (newest at index 0 via LPUSH) and registers metric names in
the set ``metrics:_names``. This re-implements its ``snapshot()`` asynchronously
so the Hub Manager never imports memory-stack (which would pull in torch).
"""


async def read_metrics(redis) -> dict[str, dict[str, float]]:
    """Return ``{name: {latest, count, mean, max}}`` for every registered metric."""
    names = await redis.smembers("metrics:_names")
    out: dict[str, dict[str, float]] = {}
    for name in sorted(names):
        raw = await redis.lrange(f"metrics:{name}", 0, -1)
        nums = [float(v) for v in raw]
        if not nums:
            continue
        out[name] = {
            "latest": nums[0],
            "count": len(nums),
            "mean": sum(nums) / len(nums),
            "max": max(nums),
        }
    return out
