"""Redis-backed cache for embedding vectors and search results.

Dense vectors are stored as raw float32 bytes (4 KB vs ~20 KB JSON) via a
Redis hash alongside the sparse vector.  Search results remain JSON-encoded
strings since they contain mixed types.
"""
import hashlib
import json
from typing import Optional

import numpy as np
import redis


class Cache:
    def __init__(self, redis_url: str, emb_ttl: int = 0, search_ttl: int = 900):
        self._r = redis.from_url(redis_url, decode_responses=False)
        self._emb_ttl = emb_ttl
        self._search_ttl = search_ttl

    # ── key derivation ──────────────────────────────────────────────────────

    def _emb_key(self, text: str) -> bytes:
        return f"emb:{hashlib.sha256(text.encode()).hexdigest()[:16]}".encode()

    def _search_key(self, query: str, collection: str, limit: int) -> bytes:
        raw = f"{query}:{collection}:{limit}"
        return f"search:{hashlib.sha256(raw.encode()).hexdigest()[:16]}".encode()

    # ── embedding cache (dense + sparse stored together) ────────────────────

    def get_embedding(self, text: str) -> Optional[tuple[list[float], dict[int, float]]]:
        """Returns (dense, sparse) or None on miss."""
        data = self._r.hgetall(self._emb_key(text))
        if not data:
            return None
        dense = np.frombuffer(data[b"d"], dtype=np.float32).tolist()
        sparse: dict[int, float] = {
            int(k): v for k, v in json.loads(data[b"s"].decode()).items()
        }
        return dense, sparse

    def set_embedding(self, text: str, dense: list[float], sparse: dict[int, float]) -> None:
        """Persist dense (binary float32) + sparse (JSON) in a Redis hash."""
        key = self._emb_key(text)
        mapping = {
            b"d": np.array(dense, dtype=np.float32).tobytes(),
            b"s": json.dumps(sparse).encode(),
        }
        pipe = self._r.pipeline()
        pipe.hset(key, mapping=mapping)
        if self._emb_ttl:
            pipe.expire(key, self._emb_ttl)
        pipe.execute()

    # ── search result cache ─────────────────────────────────────────────────

    def get_search(self, query: str, collection: str, limit: int) -> Optional[list]:
        raw = self._r.get(self._search_key(query, collection, limit))
        return json.loads(raw.decode()) if raw is not None else None

    def set_search(self, query: str, collection: str, limit: int, results: list) -> None:
        self._r.setex(
            self._search_key(query, collection, limit),
            self._search_ttl,
            json.dumps(results).encode(),
        )

    # ── lifecycle ───────────────────────────────────────────────────────────

    def flush(self) -> None:
        self._r.flushdb()

    def close(self) -> None:
        self._r.close()
