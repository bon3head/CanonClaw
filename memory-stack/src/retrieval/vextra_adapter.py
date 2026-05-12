"""Vextra — a unified middleware abstraction over heterogeneous vector databases
(arXiv 2601.06727), simplified for the Antonio stack.

`VextraClient` is the public API gateway; `connect({provider, url})` looks the
provider up in an `AdapterRegistry` and injects the matching `IVextraAdapter`.
A `Query` is Vextra's canonical query model; `to_ast()` lowers it to a
backend-agnostic AST that each adapter's `translate()` compiles to its own
dialect (here: a Qdrant `models.Filter`).  Adding a new backend = registering a
new adapter class; `VextraClient` and callers stay unchanged (resilience to API
churn — the paper's core motivation).
"""
from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from typing import Any


# ── canonical query model ────────────────────────────────────────────────────
@dataclass
class Query:
    vector: list[float]
    limit: int = 10
    must: dict[str, Any] = field(default_factory=dict)   # field == value equality filters

    def to_ast(self) -> dict:
        return {
            "vector": list(self.vector),
            "limit": self.limit,
            "must": [{"key": k, "match": {"value": self.must[k]}} for k in sorted(self.must)],
        }


# ── adapter contract ─────────────────────────────────────────────────────────
class IVextraAdapter(ABC):
    @abstractmethod
    def create_collection(self, name: str, dim: int) -> None: ...
    @abstractmethod
    def upsert(self, name: str, points: list[dict]) -> None: ...
    @abstractmethod
    def search(self, name: str, vector: list[float], limit: int) -> list[dict]: ...
    @abstractmethod
    def delete_collection(self, name: str) -> None: ...
    @abstractmethod
    def translate(self, ast: dict) -> Any: ...


# ── registry ─────────────────────────────────────────────────────────────────
class AdapterRegistry:
    def __init__(self):
        self._by_name: dict[str, type[IVextraAdapter]] = {}

    def register(self, name: str, adapter_cls: type[IVextraAdapter]) -> None:
        self._by_name[name] = adapter_cls

    def get(self, name: str) -> type[IVextraAdapter]:
        if name not in self._by_name:
            raise KeyError(f"no Vextra adapter registered for provider {name!r}")
        return self._by_name[name]


# ── Qdrant adapter ───────────────────────────────────────────────────────────
class QdrantAdapter(IVextraAdapter):
    def __init__(self, url: str = "http://localhost:6333", client=None, **_ignored):
        from qdrant_client import QdrantClient
        self._q = client or QdrantClient(url=url, timeout=10, check_compatibility=False)

    def create_collection(self, name: str, dim: int) -> None:
        from qdrant_client.models import Distance, VectorParams
        if not self._q.collection_exists(name):
            self._q.create_collection(name, vectors_config=VectorParams(size=dim, distance=Distance.COSINE))

    def upsert(self, name: str, points: list[dict]) -> None:
        from qdrant_client.models import PointStruct
        self._q.upsert(name, points=[
            PointStruct(id=p["id"], vector=p["vector"], payload=p.get("payload", {})) for p in points
        ])

    def search(self, name: str, vector: list[float], limit: int, ast_filter: dict | None = None) -> list[dict]:
        flt = self.translate(ast_filter) if ast_filter else None
        res = self._q.query_points(name, query=vector, limit=limit, query_filter=flt,
                                   with_payload=True).points
        return [{"id": p.id, "score": p.score, "payload": p.payload or {}} for p in res]

    def delete_collection(self, name: str) -> None:
        if self._q.collection_exists(name):
            self._q.delete_collection(name)

    def translate(self, ast: dict):
        from qdrant_client import models
        conds = [models.FieldCondition(key=c["key"], match=models.MatchValue(value=c["match"]["value"]))
                 for c in ast.get("must", [])]
        return models.Filter(must=conds)


# ── client ───────────────────────────────────────────────────────────────────
class VextraClient:
    def __init__(self, registry: AdapterRegistry | None = None):
        self._registry = registry or _default_registry()
        self._adapter: IVextraAdapter | None = None

    def connect(self, config: dict) -> "VextraClient":
        adapter_cls = self._registry.get(config["provider"])
        kwargs = {k: v for k, v in config.items() if k != "provider"}
        self._adapter = adapter_cls(**kwargs)  # type: ignore[call-arg]
        return self

    def _need(self) -> IVextraAdapter:
        if self._adapter is None:
            raise RuntimeError("VextraClient: call connect(config) before use")
        return self._adapter

    def create_collection(self, name: str, dim: int) -> None:
        self._need().create_collection(name, dim)

    def upsert(self, collection: str, points: list[dict]) -> None:
        self._need().upsert(collection, points)

    def search(self, query: Query, collection: str) -> list[dict]:
        return self._need().search(collection, query.vector, query.limit)

    def delete_collection(self, name: str) -> None:
        self._need().delete_collection(name)


def _default_registry() -> AdapterRegistry:
    reg = AdapterRegistry()
    reg.register("qdrant", QdrantAdapter)
    return reg
