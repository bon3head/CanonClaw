"""Tests for Redis embedding/search result cache."""
import json
import hashlib
import time
import pytest
import redis

REDIS_URL = "redis://localhost:6379"


@pytest.fixture(scope="module")
def r():
    client = redis.from_url(REDIS_URL, decode_responses=True)
    client.flushdb()
    yield client
    client.flushdb()
    client.close()


def _emb_key(text: str) -> str:
    return f"emb:{hashlib.sha256(text.encode()).hexdigest()[:16]}"


def _search_key(query: str, collection: str, limit: int) -> str:
    raw = f"{query}:{collection}:{limit}"
    return f"search:{hashlib.sha256(raw.encode()).hexdigest()[:16]}"


def test_store_and_retrieve_embedding(r):
    """Embedding vectors are stored and retrieved correctly from Redis."""
    text = "def fibonacci(n): return n if n <= 1 else fibonacci(n-1) + fibonacci(n-2)"
    key = _emb_key(text)
    embedding = [0.1, 0.2, 0.3, 0.4]  # placeholder

    r.setex(key, 3600, json.dumps(embedding))

    cached = r.get(key)
    assert cached is not None
    assert json.loads(cached) == embedding


def test_embedding_cache_expires(r):
    """Embedding entries expire after their TTL."""
    text = "temporary"
    key = _emb_key(text)
    r.setex(key, 1, json.dumps([0.5, 0.6]))

    time.sleep(1.1)
    assert r.get(key) is None


def test_store_and_retrieve_search_result(r):
    """Search results are cached with metadata intact."""
    query = "find authentication code"
    collection = "codebase"
    results = [{"id": 1, "score": 0.95, "text": "def login(user, pw): ..."}]
    key = _search_key(query, collection, limit=5)

    r.setex(key, 3600, json.dumps(results))

    cached = r.get(key)
    assert cached is not None
    loaded = json.loads(cached)
    assert loaded[0]["score"] == 0.95


def test_cache_miss_returns_none(r):
    """Non-existent cache key returns None (miss)."""
    key = _emb_key("this text was never cached")
    assert r.get(key) is None


def test_redis_respects_512mb_maxmemory(r):
    """Redis server reports maxmemory is configured."""
    info = r.config_get("maxmemory")
    maxmem = int(info.get("maxmemory", 0))
    assert maxmem == 512 * 1024 * 1024
