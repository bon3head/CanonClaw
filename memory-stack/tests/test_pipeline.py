"""Tests for the ingestion pipeline."""
import pytest
from pathlib import Path
from unittest.mock import MagicMock, patch

from src.ingest.pipeline import ingest, _chunk_id, ensure_collection
from qdrant_client import QdrantClient

COLLECTION = "test_pipeline_col"
QDRANT_URL = "http://localhost:6333"


@pytest.fixture(scope="module")
def qdrant():
    c = QdrantClient(url=QDRANT_URL, timeout=10, check_compatibility=False)
    yield c
    try:
        c.delete_collection(COLLECTION)
    except Exception:
        pass


@pytest.fixture()
def fake_repo(tmp_path):
    (tmp_path / "src").mkdir()
    (tmp_path / "src" / "auth.ts").write_text(
        "export function login(user: string, pw: string) {\n  return check(user, pw);\n}\n"
    )
    (tmp_path / "src" / "schema.sql").write_text(
        "CREATE TABLE users (id SERIAL PRIMARY KEY, email TEXT NOT NULL);\n"
    )
    (tmp_path / "README.md").write_text("# My App\nA workflow automation platform.\n")
    (tmp_path / "node_modules" / "lib.ts").mkdir(parents=True)  # should be skipped
    return tmp_path


def test_chunk_id_is_deterministic():
    a = _chunk_id("server/api.ts", 1)
    b = _chunk_id("server/api.ts", 1)
    assert a == b


def test_chunk_id_differs_by_path():
    assert _chunk_id("a.ts", 1) != _chunk_id("b.ts", 1)


def test_chunk_id_differs_by_line():
    assert _chunk_id("a.ts", 1) != _chunk_id("a.ts", 61)


def test_ingest_returns_chunk_count(fake_repo, qdrant):
    with patch("src.ingest.pipeline.OpenRouterEmbedder") as MockEmb:
        instance = MockEmb.return_value
        instance.embed_batch.side_effect = lambda texts: [[0.1] * 2048 for _ in texts]
        count = ingest(
            repo_root=fake_repo,
            collection=COLLECTION,
            api_key="sk-or-fake",
            verbose=False,
        )
    assert count >= 3  # at least one chunk per file


def test_ingest_points_retrievable(fake_repo, qdrant):
    """After ingestion, Qdrant holds the expected number of points."""
    with patch("src.ingest.pipeline.OpenRouterEmbedder") as MockEmb:
        instance = MockEmb.return_value
        instance.embed_batch.side_effect = lambda texts: [[0.2] * 2048 for _ in texts]
        ingest(
            repo_root=fake_repo,
            collection=COLLECTION,
            api_key="sk-or-fake",
            verbose=False,
        )
    info = qdrant.get_collection(COLLECTION)
    assert info.points_count >= 3


def test_ingest_payload_has_path(fake_repo, qdrant):
    """Ingested points carry path metadata in payload."""
    with patch("src.ingest.pipeline.OpenRouterEmbedder") as MockEmb:
        instance = MockEmb.return_value
        instance.embed_batch.side_effect = lambda texts: [[0.3] * 2048 for _ in texts]
        ingest(
            repo_root=fake_repo,
            collection=COLLECTION,
            api_key="sk-or-fake",
            verbose=False,
        )
    results = qdrant.scroll(collection_name=COLLECTION, limit=10, with_payload=True)
    points = results[0]
    paths = {p.payload["path"] for p in points}
    assert any("auth.ts" in p for p in paths)


def test_reingest_is_idempotent(fake_repo, qdrant):
    """Running ingest twice does not duplicate points (upsert by stable ID)."""
    def run():
        with patch("src.ingest.pipeline.OpenRouterEmbedder") as MockEmb:
            instance = MockEmb.return_value
            instance.embed_batch.side_effect = lambda texts: [[0.4] * 2048 for _ in texts]
            return ingest(
                repo_root=fake_repo,
                collection=COLLECTION,
                api_key="sk-or-fake",
                verbose=False,
            )

    count1 = run()
    count2 = run()
    info = qdrant.get_collection(COLLECTION)
    assert info.points_count == count1 == count2
