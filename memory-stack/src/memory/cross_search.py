"""Cross-collection scatter-gather search — agent fallback when scoped search misses."""
from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor, as_completed
from dataclasses import dataclass
from typing import Optional, TYPE_CHECKING

from qdrant_client import QdrantClient

if TYPE_CHECKING:
    from src.retrieval.vextra_adapter import VextraClient

from src.memory.cache import Cache
from src.memory.openrouter_embedder import OpenRouterEmbedder

DEFAULT_COLLECTIONS = ["nexus", "sidequests", "hackathon26", "mindwave", "ai_files", "claude_cfg"]


@dataclass
class SearchResult:
    score: float
    collection: str
    path: str
    text: str
    start_line: int


class CrossSearch:
    def __init__(
        self,
        collections: list[str] = DEFAULT_COLLECTIONS,
        qdrant_url: str = "http://localhost:6333",
        redis_url: str = "redis://localhost:6379",
        api_key: str = "",
        per_collection_limit: int = 5,
        client: "VextraClient | None" = None,
    ):
        self._collections = collections
        self._qdrant = QdrantClient(url=qdrant_url, timeout=10, check_compatibility=False)
        self._cache = Cache(redis_url=redis_url)
        self._embedder = OpenRouterEmbedder(api_key=api_key)
        self._per_col = per_collection_limit
        self._vextra_client = client

    def search(self, query: str, limit: int = 10) -> list[SearchResult]:
        """Query all collections in parallel; return top-`limit` merged by score."""
        vec = self._get_or_embed(query)

        def _query_one(collection: str) -> list[SearchResult]:
            try:
                resp = self._qdrant.query_points(
                    collection_name=collection,
                    query=vec,
                    limit=self._per_col,
                )
                return [
                    SearchResult(
                        score=float(p.score),
                        collection=collection,
                        path=p.payload.get("path", ""),
                        text=p.payload.get("text", ""),
                        start_line=p.payload.get("start_line", 0),
                    )
                    for p in resp.points
                ]
            except Exception:
                return []

        all_results: list[SearchResult] = []
        with ThreadPoolExecutor(max_workers=len(self._collections)) as pool:
            futures = {pool.submit(_query_one, col): col for col in self._collections}
            for future in as_completed(futures):
                all_results.extend(future.result())

        all_results.sort(key=lambda r: r.score, reverse=True)
        return all_results[:limit]

    def close(self) -> None:
        self._cache.close()

    def _get_or_embed(self, text: str) -> list[float]:
        cached = self._cache.get_embedding(text)
        if cached is not None:
            return cached
        vec = self._embedder.embed(text)
        self._cache.set_embedding(text, vec)
        return vec
