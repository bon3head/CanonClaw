"""MemoryManager — cache-aside facade over Qdrant + Redis + BGE-M3."""
from __future__ import annotations

from typing import Any, TYPE_CHECKING

from qdrant_client import QdrantClient

if TYPE_CHECKING:
    from src.retrieval.vextra_adapter import VextraClient
from qdrant_client.models import (
    Distance,
    FusionQuery,
    Fusion,
    PointStruct,
    Prefetch,
    SparseIndexParams,
    SparseVector,
    SparseVectorParams,
    VectorParams,
)

from src.memory.cache import Cache
from src.memory.embedder import Embedder

DENSE_DIM = 1024


class MemoryManager:
    def __init__(
        self,
        qdrant_url: str = "http://localhost:6333",
        redis_url: str = "redis://localhost:6379",
        collection: str = "codebase",
        emb_model: str = Embedder.DEFAULT_MODEL,
        client: "VextraClient | None" = None,
    ):
        self._collection = collection
        self._qdrant = QdrantClient(url=qdrant_url, timeout=10, check_compatibility=False)
        self._cache = Cache(redis_url=redis_url)
        self._embedder = Embedder(model_name=emb_model)
        self._vextra_client = client
        self._ensure_collection()

    # ── public API ───────────────────────────────────────────────────────────

    def upsert(self, doc_id: int, text: str, payload: dict[str, Any] | None = None) -> None:
        """Embed text and upsert into Qdrant; cache the embedding."""
        dense, sparse = self._get_or_embed(text)
        indices, values = self._embedder.sparse_to_lists(sparse)
        self._qdrant.upsert(
            collection_name=self._collection,
            points=[
                PointStruct(
                    id=doc_id,
                    vector={
                        "dense": dense,
                        "sparse": SparseVector(indices=indices, values=values),
                    },
                    payload={**(payload or {}), "text": text},
                )
            ],
        )

    def upsert_batch(self, docs: list[tuple[int, str]], payload_fn=None) -> None:
        """Embed and upsert multiple (id, text) pairs in one Qdrant call."""
        texts = [t for _, t in docs]
        pairs = self._embedder.embed_batch(texts)
        points = []
        for (doc_id, text), (dense, sparse) in zip(docs, pairs):
            self._cache.set_embedding(text, dense)
            indices, values = self._embedder.sparse_to_lists(sparse)
            extra = payload_fn(text) if payload_fn else {}
            points.append(
                PointStruct(
                    id=doc_id,
                    vector={
                        "dense": dense,
                        "sparse": SparseVector(indices=indices, values=values),
                    },
                    payload={**extra, "text": text},
                )
            )
        self._qdrant.upsert(collection_name=self._collection, points=points)

    def search(self, query: str, limit: int = 5) -> list:
        """Hybrid RRF search. Delegates to VextraClient when provided."""
        cached = self._cache.get_search(query, self._collection, limit)
        if cached is not None:
            return cached  # type: ignore[return-value]

        if self._vextra_client is not None:
            from src.retrieval.vextra_adapter import Query
            dense, _ = self._get_or_embed(query)
            vq = Query(vector=dense, limit=limit)
            results = self._vextra_client.search(vq)
            self._cache.set_search(query, self._collection, limit, results)
            return results

        dense, sparse = self._get_or_embed(query)
        indices, values = self._embedder.sparse_to_lists(sparse)

        response = self._qdrant.query_points(
            collection_name=self._collection,
            prefetch=[
                Prefetch(query=dense, using="dense", limit=limit * 2),
                Prefetch(
                    query=SparseVector(indices=indices, values=values),
                    using="sparse",
                    limit=limit * 2,
                ),
            ],
            query=FusionQuery(fusion=Fusion.RRF),
            limit=limit,
        )
        results = [
            {"id": p.id, "score": p.score, "payload": p.payload}
            for p in response.points
        ]
        self._cache.set_search(query, self._collection, limit, results)
        return results

    # ── private helpers ──────────────────────────────────────────────────────

    def _get_or_embed(self, text: str) -> tuple[list[float], dict[int, float]]:
        cached_dense = self._cache.get_embedding(text)
        if cached_dense is not None:
            # sparse not cached separately — re-embed for sparse, dense from cache
            _, sparse = self._embedder.embed(text)
            return cached_dense, sparse
        dense, sparse = self._embedder.embed(text)
        self._cache.set_embedding(text, dense)
        return dense, sparse

    def _ensure_collection(self) -> None:
        if not self._qdrant.collection_exists(self._collection):
            self._qdrant.create_collection(
                collection_name=self._collection,
                vectors_config={"dense": VectorParams(size=DENSE_DIM, distance=Distance.COSINE)},
                sparse_vectors_config={
                    "sparse": SparseVectorParams(index=SparseIndexParams(on_disk=False))
                },
            )
