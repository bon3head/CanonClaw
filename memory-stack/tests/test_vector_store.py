"""Tests for Qdrant hybrid vector store (dense + sparse)."""
import pytest
import numpy as np
from qdrant_client import QdrantClient
from qdrant_client.models import (
    VectorParams,
    Distance,
    SparseVectorParams,
    SparseIndexParams,
    PointStruct,
    SparseVector,
    FusionQuery,
    Fusion,
    Prefetch,
)

QDRANT_URL = "http://localhost:6333"
COLLECTION = "test_codebase"
DENSE_DIM = 1024  # BGE-M3 dense output dimension


@pytest.fixture(scope="module")
def client():
    c = QdrantClient(url=QDRANT_URL, timeout=10, check_compatibility=False)
    yield c
    try:
        c.delete_collection(COLLECTION)
    except Exception:
        pass


def test_can_create_hybrid_collection(client):
    """Collection with both dense and sparse named vectors is created successfully."""
    if client.collection_exists(COLLECTION):
        client.delete_collection(COLLECTION)

    client.create_collection(
        collection_name=COLLECTION,
        vectors_config={
            "dense": VectorParams(size=DENSE_DIM, distance=Distance.COSINE),
        },
        sparse_vectors_config={
            "sparse": SparseVectorParams(
                index=SparseIndexParams(on_disk=False),
            ),
        },
    )
    info = client.get_collection(COLLECTION)
    assert info.config.params.vectors["dense"].size == DENSE_DIM
    assert "sparse" in info.config.params.sparse_vectors


def test_can_upsert_hybrid_point(client):
    """A point with both dense and sparse vectors can be inserted."""
    dense_vec = np.random.rand(DENSE_DIM).astype(np.float32).tolist()
    sparse_indices = [10, 42, 100, 500]
    sparse_values = [0.8, 0.5, 0.3, 0.9]

    client.upsert(
        collection_name=COLLECTION,
        points=[
            PointStruct(
                id=1,
                vector={
                    "dense": dense_vec,
                    "sparse": SparseVector(
                        indices=sparse_indices,
                        values=sparse_values,
                    ),
                },
                payload={"text": "def hello_world(): pass", "type": "code"},
            )
        ],
    )
    result = client.retrieve(collection_name=COLLECTION, ids=[1], with_vectors=True)
    assert len(result) == 1
    assert result[0].payload["type"] == "code"


def test_dense_similarity_search_returns_results(client):
    """Dense vector similarity search returns matching points."""
    query_vec = np.random.rand(DENSE_DIM).astype(np.float32).tolist()
    results = client.query_points(
        collection_name=COLLECTION,
        query=query_vec,
        using="dense",
        limit=1,
    )
    assert len(results.points) == 1


def test_sparse_similarity_search_returns_results(client):
    """Sparse vector similarity search returns matching points."""
    results = client.query_points(
        collection_name=COLLECTION,
        query=SparseVector(indices=[10, 42], values=[0.8, 0.5]),
        using="sparse",
        limit=1,
    )
    assert len(results.points) == 1


def test_hybrid_fusion_search_returns_results(client):
    """Hybrid search (dense + sparse via RRF fusion) returns results."""
    query_dense = np.random.rand(DENSE_DIM).astype(np.float32).tolist()
    results = client.query_points(
        collection_name=COLLECTION,
        prefetch=[
            Prefetch(query=query_dense, using="dense", limit=5),
            Prefetch(
                query=SparseVector(indices=[10, 42], values=[0.8, 0.5]),
                using="sparse",
                limit=5,
            ),
        ],
        query=FusionQuery(fusion=Fusion.RRF),
        limit=3,
    )
    assert len(results.points) >= 1
