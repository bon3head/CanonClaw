"""SDAS metrics plane (simplified): per-node metric collection into Redis ring buffers.

`record(name, value)` pushes onto a capped list `metrics:<name>` (LPUSH + LTRIM),
and registers `name` in the set `metrics:_names`.  `snapshot()` returns
`{name: {latest, count, mean, max}}` over the retained window — low-overhead,
on-demand polling rather than streaming (per the paper's two-tier design).
"""
from __future__ import annotations

import redis as _redis

_NAMES_KEY = "metrics:_names"
_PREFIX = "metrics:"


class MetricsPlane:
    def __init__(self, redis_url: str | None = None, client=None, cap: int = 256):
        self.r = client if client is not None else _redis.from_url(redis_url, decode_responses=True)
        self.cap = cap

    def _key(self, name: str) -> str:
        return f"{_PREFIX}{name}"

    def record(self, name: str, value: float) -> None:
        pipe = self.r.pipeline()
        pipe.sadd(_NAMES_KEY, name)
        pipe.lpush(self._key(name), float(value))
        pipe.ltrim(self._key(name), 0, self.cap - 1)
        pipe.execute()

    def snapshot(self) -> dict[str, dict[str, float]]:
        out: dict[str, dict[str, float]] = {}
        for name in self.r.smembers(_NAMES_KEY):
            raw = self.r.lrange(self._key(name), 0, -1)  # index 0 = most recent (LPUSH)
            if not raw:
                continue
            vals = [float(x) for x in raw]
            out[name] = {
                "latest": vals[0],
                "count": len(vals),
                "mean": sum(vals) / len(vals),
                "max": max(vals),
            }
        return out
