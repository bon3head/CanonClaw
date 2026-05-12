"""SemanticStore — distilled long-term facts in Qdrant.

A `Fact` is a concise statement distilled from a cluster of episodic entries
(the summarization step is an injected callable so it can be an LLM call in
production and a stub in tests).  On `add`, the store searches for the nearest
existing fact; at cosine >= DEDUP_THRESHOLD it treats the new fact as a
duplicate, merges its source ids into the survivor, and returns False.
"""
from __future__ import annotations

import uuid
from collections.abc import Callable
from dataclasses import dataclass, field

from qdrant_client import QdrantClient
from qdrant_client.models import Distance, PointStruct, VectorParams


@dataclass
class Fact:
    id: str
    text: str
    vec: list[float]
    sources: list[str] = field(default_factory=list)   # episodic-entry ids this was distilled from
    confidence: float = 1.0
    # Consolidation flywheel metadata — persisted so re-consolidation passes
    # can reconstruct full ConsolidationFact objects without losing history.
    uses: int = 0
    success_uses: int = 0
    recalls: int = 0
    session_ids: list[str] = field(default_factory=list)


class SemanticStore:
    DEDUP_THRESHOLD = 0.92

    def __init__(self, qdrant_url: str = "http://localhost:6333", collection: str = "semantic",
                 dense_dim: int = 1024, client: QdrantClient | None = None):
        self.collection = collection
        self.dense_dim = dense_dim
        self._qdrant = client or QdrantClient(url=qdrant_url, timeout=10, check_compatibility=False)
        if not self._qdrant.collection_exists(self.collection):
            self._qdrant.create_collection(
                self.collection,
                vectors_config=VectorParams(size=self.dense_dim, distance=Distance.COSINE),
            )

    # ── distillation (LLM step injected) ─────────────────────────────────────
    def distill(self, cluster_texts: list[str], *, summarize: Callable[[list[str]], str],
                embed: Callable[[str], list[float]], sources: list[str] | None = None) -> Fact:
        text = summarize(cluster_texts)
        return Fact(id=str(uuid.uuid4()), text=text, vec=embed(text), sources=list(sources or []))

    # ── persistence + dedup ──────────────────────────────────────────────────
    @staticmethod
    def _to_fact(pt) -> Fact:
        p = pt.payload or {}
        return Fact(
            id=pt.id,
            text=p.get("text", ""),
            vec=list(pt.vector or []),
            sources=list(p.get("sources", [])),
            confidence=p.get("confidence", 1.0),
            uses=p.get("uses", 0),
            success_uses=p.get("success_uses", 0),
            recalls=p.get("recalls", 0),
            session_ids=list(p.get("session_ids", [])),
        )

    def _upsert(self, fact: Fact) -> None:
        self._qdrant.upsert(self.collection, points=[PointStruct(
            id=fact.id, vector=fact.vec,
            payload={
                "text": fact.text,
                "sources": list(fact.sources),
                "confidence": fact.confidence,
                "uses": fact.uses,
                "success_uses": fact.success_uses,
                "recalls": fact.recalls,
                "session_ids": list(fact.session_ids),
            },
        )])

    def add(self, fact: Fact) -> bool:
        hits = self._qdrant.query_points(self.collection, query=fact.vec, limit=1,
                                         with_vectors=True, with_payload=True).points
        if hits and hits[0].score >= self.DEDUP_THRESHOLD:
            survivor = self._to_fact(hits[0])
            new_sources = sorted(set(survivor.sources) | set(fact.sources))
            new_sessions = sorted(set(survivor.session_ids) | set(fact.session_ids))
            changed = (
                new_sources != sorted(survivor.sources)
                or new_sessions != sorted(survivor.session_ids)
                or fact.uses or fact.success_uses or fact.recalls
            )
            if changed:
                survivor.sources = new_sources
                survivor.session_ids = new_sessions
                survivor.uses += fact.uses
                survivor.success_uses += fact.success_uses
                survivor.recalls += fact.recalls
                self._upsert(survivor)
            return False
        self._upsert(fact)
        return True

    def all_facts(self) -> list[Fact]:
        out: list[Fact] = []
        offset = None
        while True:
            pts, offset = self._qdrant.scroll(self.collection, limit=256, offset=offset,
                                              with_vectors=True, with_payload=True)
            out.extend(self._to_fact(p) for p in pts)
            if offset is None:
                break
        return out
