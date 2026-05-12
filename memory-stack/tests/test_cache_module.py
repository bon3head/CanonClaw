"""Tests for the Cache module — embedding and search result caching API."""
import pytest
from src.memory.cache import Cache

REDIS_URL = "redis://localhost:6379"

_DENSE = [0.1, 0.2, 0.3, 0.4]
_SPARSE = {0: 0.9, 42: 0.5}


@pytest.fixture(scope="module")
def cache():
    c = Cache(redis_url=REDIS_URL, emb_ttl=3600, search_ttl=3600)
    c.flush()
    yield c
    c.flush()
    c.close()


def test_embedding_miss_returns_none(cache):
    """Cache returns None for an unseen text."""
    assert cache.get_embedding("never stored before xyz") is None


def test_store_and_retrieve_embedding(cache):
    """Stored dense+sparse embedding is retrieved correctly."""
    text = "def add(a, b): return a + b"
    cache.set_embedding(text, _DENSE, _SPARSE)
    result = cache.get_embedding(text)
    assert result is not None
    dense, sparse = result
    assert dense == pytest.approx(_DENSE, abs=1e-5)
    assert sparse == _SPARSE


def test_same_text_same_key(cache):
    """Identical texts map to identical cache slots."""
    text = "hello world"
    cache.set_embedding(text, _DENSE, _SPARSE)
    r1 = cache.get_embedding(text)
    r2 = cache.get_embedding(text)
    assert r1 is not None and r2 is not None
    assert r1[0] == pytest.approx(r2[0], abs=1e-5)


def test_search_miss_returns_none(cache):
    """Cache returns None for an unseen search query."""
    assert cache.get_search("unseen query", "codebase", limit=5) is None


def test_store_and_retrieve_search(cache):
    """Stored search results are retrieved with metadata intact."""
    results = [{"id": 1, "score": 0.95, "text": "def login(): ..."}]
    cache.set_search("find auth", "codebase", limit=5, results=results)
    loaded = cache.get_search("find auth", "codebase", limit=5)
    assert loaded is not None
    assert loaded[0]["score"] == 0.95


def test_different_limits_different_slots(cache):
    """Search results keyed by (query, collection, limit) are independent."""
    cache.set_search("q", "col", limit=3, results=[{"id": 1}])
    cache.set_search("q", "col", limit=10, results=[{"id": 2}])
    assert cache.get_search("q", "col", limit=3)[0]["id"] == 1
    assert cache.get_search("q", "col", limit=10)[0]["id"] == 2
