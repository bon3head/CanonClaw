"""Phase 8.3 — memory router tests (Qdrant node list + payload patch)."""
import uuid

import pytest
from fastapi.testclient import TestClient
from qdrant_client import QdrantClient
from qdrant_client.models import Distance, PointStruct, VectorParams

from backend.deps import get_qdrant
from backend.main import app

COLLECTION = "test_mem"


@pytest.fixture
def qdrant_setup():
    """In-memory Qdrant seeded with one collection of 3 points."""
    client = QdrantClient(":memory:")
    client.create_collection(
        COLLECTION,
        vectors_config=VectorParams(size=4, distance=Distance.COSINE),
    )
    ids = [str(uuid.uuid4()) for _ in range(3)]
    client.upsert(
        COLLECTION,
        points=[
            PointStruct(
                id=ids[i],
                vector=[0.1, 0.2, 0.3, 0.4],
                payload={"text": f"node {i}", "tier": "semantic"},
            )
            for i in range(3)
        ],
    )
    return client, ids


@pytest.fixture
def client(qdrant_setup):
    qd, _ = qdrant_setup
    app.dependency_overrides[get_qdrant] = lambda: qd
    yield TestClient(app)
    app.dependency_overrides.clear()


def test_list_memory_nodes_returns_points(client):
    resp = client.get(f"/api/v1/memory/nodes?collection={COLLECTION}")
    assert resp.status_code == 200
    data = resp.json()
    assert isinstance(data["nodes"], list)
    assert len(data["nodes"]) == 3
    for node in data["nodes"]:
        assert "id" in node
        assert "payload" in node
        assert node["collection"] == COLLECTION
        assert node["vector_present"] is True


def test_list_unknown_collection_returns_404(client):
    resp = client.get("/api/v1/memory/nodes?collection=does_not_exist")
    assert resp.status_code == 404


def test_patch_memory_node_merges_payload(client, qdrant_setup):
    _, ids = qdrant_setup
    resp = client.patch(
        f"/api/v1/memory/nodes/{ids[0]}?collection={COLLECTION}",
        json={"payload": {"reviewed": True}},
    )
    assert resp.status_code == 200
    node = resp.json()
    assert node["payload"]["reviewed"] is True
    # merge — the original key must survive
    assert node["payload"]["text"] == "node 0"


def test_patch_unknown_node_returns_404(client):
    resp = client.patch(
        f"/api/v1/memory/nodes/{uuid.uuid4()}?collection={COLLECTION}",
        json={"payload": {"x": 1}},
    )
    assert resp.status_code == 404


def test_list_pagination_echoes_next_offset(client):
    resp = client.get(f"/api/v1/memory/nodes?collection={COLLECTION}&limit=2")
    assert resp.status_code == 200
    data = resp.json()
    assert len(data["nodes"]) == 2
    assert "next_offset" in data
