"""Tests for cross-collection scatter-gather search."""
import pytest
from unittest.mock import MagicMock, patch
from src.memory.cross_search import CrossSearch, SearchResult

COLLECTIONS = ["nexus", "sidequests", "ai_files"]


@pytest.fixture()
def mock_cross(monkeypatch):
    fake_point = MagicMock()
    fake_point.score = 0.85
    fake_point.payload = {"text": "def login(): ...", "path": "server/auth.ts", "start_line": 1}

    mock_qdrant = MagicMock()
    mock_qdrant.query_points.return_value.points = [fake_point]

    mock_cache = MagicMock()
    mock_cache.get_embedding.return_value = None
    mock_cache.get_search.return_value = None

    mock_embedder = MagicMock()
    mock_embedder.embed.return_value = [0.1] * 2048

    with patch("src.memory.cross_search.QdrantClient", return_value=mock_qdrant), \
         patch("src.memory.cross_search.Cache", return_value=mock_cache), \
         patch("src.memory.cross_search.OpenRouterEmbedder", return_value=mock_embedder):
        cs = CrossSearch(
            collections=COLLECTIONS,
            api_key="sk-or-fake",
        )
    return cs, mock_qdrant, mock_cache


def test_search_queries_all_collections(mock_cross):
    """Fan-out search queries every collection."""
    cs, qdrant, _ = mock_cross
    cs.search("auth middleware", limit=3)
    assert qdrant.query_points.call_count == len(COLLECTIONS)


def test_results_are_sorted_by_score(mock_cross):
    """Merged results are sorted descending by score."""
    cs, qdrant, _ = mock_cross
    p1, p2, p3 = MagicMock(), MagicMock(), MagicMock()
    p1.score, p1.payload = 0.9, {"text": "a", "path": "a.ts", "start_line": 1}
    p2.score, p2.payload = 0.5, {"text": "b", "path": "b.ts", "start_line": 1}
    p3.score, p3.payload = 0.7, {"text": "c", "path": "c.ts", "start_line": 1}
    qdrant.query_points.side_effect = [
        MagicMock(points=[p1]),
        MagicMock(points=[p2]),
        MagicMock(points=[p3]),
    ]
    results = cs.search("something", limit=5)
    scores = [r.score for r in results]
    assert scores == sorted(scores, reverse=True)


def test_result_has_collection_tag(mock_cross):
    """Each result carries the collection it came from."""
    cs, _, _ = mock_cross
    results = cs.search("auth", limit=3)
    assert all(r.collection in COLLECTIONS for r in results)


def test_limit_is_respected(mock_cross):
    """Total results do not exceed requested limit."""
    cs, qdrant, _ = mock_cross
    # each collection returns 3 points
    pts = [MagicMock(score=0.8, payload={"text": "x", "path": "x.ts", "start_line": 1}) for _ in range(3)]
    qdrant.query_points.return_value.points = pts
    results = cs.search("query", limit=4)
    assert len(results) <= 4


def test_search_result_fields(mock_cross):
    """SearchResult has score, collection, path, text fields."""
    cs, _, _ = mock_cross
    results = cs.search("find auth", limit=2)
    r = results[0]
    assert isinstance(r, SearchResult)
    assert isinstance(r.score, float)
    assert isinstance(r.collection, str)
    assert isinstance(r.path, str)
    assert isinstance(r.text, str)


def test_cache_hit_skips_embed(mock_cross):
    """When embedding is cached, the embedder is not called."""
    cs, _, cache = mock_cross
    cache.get_embedding.return_value = [0.2] * 2048
    cs.search("cached query", limit=3)
    cs._embedder.embed.assert_not_called()


def test_empty_collections_returns_empty(mock_cross):
    """No results when all collections return nothing."""
    cs, qdrant, _ = mock_cross
    qdrant.query_points.return_value.points = []
    results = cs.search("nothing here", limit=5)
    assert results == []
