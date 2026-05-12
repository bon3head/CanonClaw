"""Tests for the MemoryManager — the top-level cache-aside facade."""
import numpy as np
import pytest
from unittest.mock import MagicMock, patch
from qdrant_client.models import SparseVector

from src.memory.manager import MemoryManager


DENSE_DIM = 1024


@pytest.fixture()
def mgr(tmp_path):
    """MemoryManager with mocked embedder and real Qdrant/Redis services."""
    dense = np.random.rand(DENSE_DIM).astype(np.float32).tolist()
    sparse = {10: 0.8, 42: 0.5, 100: 0.3}

    mock_emb = MagicMock()
    mock_emb.embed.return_value = (dense, sparse)
    mock_emb.embed_batch.return_value = [(dense, sparse)]
    mock_emb.sparse_to_lists.side_effect = lambda d: (sorted(d.keys()), [d[k] for k in sorted(d.keys())])

    with patch("src.memory.manager.Embedder", return_value=mock_emb):
        m = MemoryManager(
            qdrant_url="http://localhost:6333",
            redis_url="redis://localhost:6379",
            collection="test_manager_col",
        )
    m._embedder = mock_emb
    yield m
    try:
        m._qdrant.delete_collection("test_manager_col")
    except Exception:
        pass
    m._cache.close()


def test_upsert_and_search_returns_results(mgr):
    """Upserting a document and searching for it returns at least one result."""
    mgr.upsert(doc_id=1, text="def login(user, pw): check(user, pw)")
    results = mgr.search("authentication function", limit=1)
    assert len(results) >= 1


def test_search_result_has_payload(mgr):
    """Search results include the original text in payload."""
    mgr.upsert(doc_id=2, text="class Database: pass")
    results = mgr.search("database class", limit=1)
    assert len(results) >= 1
    assert "text" in results[0]["payload"]


def test_search_uses_cache_on_second_call(mgr):
    """Second identical search does not call Qdrant (served from cache)."""
    mgr.upsert(doc_id=3, text="async def fetch(url): ...")
    mgr.search("fetch url async", limit=3)  # populates cache

    mgr._qdrant.query_points = MagicMock(side_effect=AssertionError("should not hit Qdrant"))
    results = mgr.search("fetch url async", limit=3)
    assert len(results) >= 1  # served from cache


def test_embedding_cached_after_upsert(mgr):
    """The embedding for an upserted text is stored in Redis."""
    text = "def cached_function(): return 42"
    mgr.upsert(doc_id=4, text=text)
    cached = mgr._cache.get_embedding(text)
    assert cached is not None
    dense, sparse = cached
    assert len(dense) == DENSE_DIM
    assert isinstance(sparse, dict)


def test_upsert_batch_stores_multiple_docs(mgr):
    """Batch upsert stores all documents and they're retrievable."""
    docs = [
        (10, "def alpha(): pass"),
        (11, "def beta(): pass"),
        (12, "def gamma(): pass"),
    ]
    mgr.upsert_batch(docs)
    results = mgr.search("function definition", limit=5)
    assert len(results) >= 1
