"""TDD tests: VextraClient opt-in in MemoryManager and CrossSearch.

Non-breaking: when client=None (default), direct qdrant-client path is used.
When client=VextraClient, all searches go through the adapter.
"""
from __future__ import annotations

from unittest.mock import MagicMock, patch


# ── helpers ──────────────────────────────────────────────────────────────────

def make_vextra_client(results=None):
    """Return a mock VextraClient whose search() returns `results`."""
    from src.retrieval.vextra_adapter import VextraClient, Query
    mock_client = MagicMock(spec=VextraClient)
    mock_client.search.return_value = results or []
    return mock_client


# ── MemoryManager ─────────────────────────────────────────────────────────────

def test_memory_manager_accepts_vextra_client_kwarg():
    """MemoryManager.__init__ should accept client= without error."""
    from src.memory.manager import MemoryManager
    from src.retrieval.vextra_adapter import VextraClient

    mock_qdrant = MagicMock()
    mock_cache = MagicMock()
    mock_embedder = MagicMock()
    mock_vextra = make_vextra_client()

    with patch("src.memory.manager.QdrantClient", return_value=mock_qdrant), \
         patch("src.memory.manager.Cache", return_value=mock_cache), \
         patch("src.memory.manager.Embedder", return_value=mock_embedder):
        mock_qdrant.collection_exists.return_value = True
        mm = MemoryManager(client=mock_vextra)

    assert mm is not None


def test_memory_manager_default_client_is_none():
    """Default construction (no client=) should still work."""
    from src.memory.manager import MemoryManager

    mock_qdrant = MagicMock()
    mock_cache = MagicMock()
    mock_embedder = MagicMock()

    with patch("src.memory.manager.QdrantClient", return_value=mock_qdrant), \
         patch("src.memory.manager.Cache", return_value=mock_cache), \
         patch("src.memory.manager.Embedder", return_value=mock_embedder):
        mock_qdrant.collection_exists.return_value = True
        mm = MemoryManager()

    assert mm._vextra_client is None


def test_memory_manager_search_uses_vextra_when_provided():
    """When a VextraClient is provided, search() should delegate to it."""
    from src.memory.manager import MemoryManager

    mock_qdrant = MagicMock()
    mock_cache = MagicMock()
    mock_embedder = MagicMock()
    mock_embedder.embed.return_value = ([0.1] * 1024, {0: 0.5})
    mock_embedder.sparse_to_lists.return_value = ([0], [0.5])
    mock_cache.get_embedding.return_value = None
    mock_cache.get_search.return_value = None

    vextra_result = [{"id": 99, "score": 0.99, "payload": {"text": "via vextra"}}]
    mock_vextra = make_vextra_client(results=vextra_result)

    with patch("src.memory.manager.QdrantClient", return_value=mock_qdrant), \
         patch("src.memory.manager.Cache", return_value=mock_cache), \
         patch("src.memory.manager.Embedder", return_value=mock_embedder):
        mock_qdrant.collection_exists.return_value = True
        mm = MemoryManager(client=mock_vextra)

    results = mm.search("find something")
    mock_vextra.search.assert_called_once()
    assert results == vextra_result


def test_memory_manager_search_uses_qdrant_when_no_client():
    """Without client=, search() should use the existing qdrant path."""
    from src.memory.manager import MemoryManager

    mock_qdrant = MagicMock()
    mock_cache = MagicMock()
    mock_embedder = MagicMock()
    mock_embedder.embed.return_value = ([0.1] * 1024, {0: 0.5})
    mock_embedder.sparse_to_lists.return_value = ([0], [0.5])
    mock_cache.get_embedding.return_value = None
    mock_cache.get_search.return_value = None

    fake_point = MagicMock()
    fake_point.id = 1
    fake_point.score = 0.8
    fake_point.payload = {"text": "direct"}
    mock_qdrant.query_points.return_value = MagicMock(points=[fake_point])

    with patch("src.memory.manager.QdrantClient", return_value=mock_qdrant), \
         patch("src.memory.manager.Cache", return_value=mock_cache), \
         patch("src.memory.manager.Embedder", return_value=mock_embedder):
        mock_qdrant.collection_exists.return_value = True
        mm = MemoryManager()

    mm.search("hello")
    mock_qdrant.query_points.assert_called_once()


# ── CrossSearch ───────────────────────────────────────────────────────────────

def test_cross_search_accepts_vextra_client_kwarg():
    from src.memory.cross_search import CrossSearch

    mock_qdrant = MagicMock()
    mock_cache = MagicMock()
    mock_embedder = MagicMock()
    mock_vextra = make_vextra_client()

    with patch("src.memory.cross_search.QdrantClient", return_value=mock_qdrant), \
         patch("src.memory.cross_search.Cache", return_value=mock_cache), \
         patch("src.memory.cross_search.OpenRouterEmbedder", return_value=mock_embedder):
        cs = CrossSearch(client=mock_vextra)

    assert cs._vextra_client is mock_vextra


def test_memory_manager_vextra_results_are_cached(monkeypatch):
    """Vextra results must be written to Redis cache so repeat calls are served from cache."""
    from src.memory.manager import MemoryManager

    mock_qdrant = MagicMock()
    mock_cache = MagicMock()
    mock_embedder = MagicMock()
    mock_embedder.embed.return_value = ([0.1] * 1024, {0: 0.5})
    mock_embedder.sparse_to_lists.return_value = ([0], [0.5])
    mock_cache.get_embedding.return_value = None
    mock_cache.get_search.return_value = None  # cache miss

    vextra_result = [{"id": 7, "score": 0.9, "payload": {"text": "cached"}}]
    mock_vextra = make_vextra_client(results=vextra_result)

    with patch("src.memory.manager.QdrantClient", return_value=mock_qdrant), \
         patch("src.memory.manager.Cache", return_value=mock_cache), \
         patch("src.memory.manager.Embedder", return_value=mock_embedder):
        mock_qdrant.collection_exists.return_value = True
        mm = MemoryManager(client=mock_vextra)

    mm.search("find something")
    mock_cache.set_search.assert_called_once()


def test_cross_search_default_client_is_none():
    from src.memory.cross_search import CrossSearch

    mock_qdrant = MagicMock()
    mock_cache = MagicMock()
    mock_embedder = MagicMock()

    with patch("src.memory.cross_search.QdrantClient", return_value=mock_qdrant), \
         patch("src.memory.cross_search.Cache", return_value=mock_cache), \
         patch("src.memory.cross_search.OpenRouterEmbedder", return_value=mock_embedder):
        cs = CrossSearch()

    assert cs._vextra_client is None
