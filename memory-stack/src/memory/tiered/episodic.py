"""EpisodicStore — time-indexed episodic memory backed by Qdrant, with an
intelligent-decay pass (Memory-Context arXiv 2509.25250 §3.2).

Each entry carries its own dense vector, creation/last-access timestamp, use
counters and a discrete user-utility value.  `decay_pass` scores every entry
(S = αR + βE + γU using `src.memory.tiered.decay.UtilityScore`), then KEEPs,
DISTILLs (→ removed here; caller moves it to the semantic store) or FORGETs.
"""
from __future__ import annotations

import math
import time
from dataclasses import dataclass, field

from qdrant_client import QdrantClient
from qdrant_client.models import Distance, PointStruct, VectorParams
from qdrant_client.models import PointIdsList, SetPayload

from src.memory.tiered.decay import DecayAction, UtilityScore, policy


@dataclass
class MemoryEntry:
    id: str | int
    text: str
    vec: list[float]
    ts: float = field(default_factory=time.time)   # creation / last-access, epoch seconds
    uses: int = 0
    success_uses: int = 0
    user_u: int = 1                                 # 0=forget, 1=neutral, N=retain
    recalls: int = 0                                # times served to user; drives stage4 decay rate


@dataclass
class DecayReport:
    kept: list[MemoryEntry]
    distilled: list[MemoryEntry]
    forgotten: list[MemoryEntry]


def _cosine(a: list[float], b: list[float]) -> float:
    na = math.sqrt(sum(x * x for x in a))
    nb = math.sqrt(sum(x * x for x in b))
    if na == 0.0 or nb == 0.0:
        return 0.0
    return sum(x * y for x, y in zip(a, b)) / (na * nb)


class EpisodicStore:
    def __init__(self, qdrant_url: str = "http://localhost:6333", collection: str = "episodic",
                 dense_dim: int = 1024, client: QdrantClient | None = None):
        self.collection = collection
        self.dense_dim = dense_dim
        self._qdrant = client or QdrantClient(url=qdrant_url, timeout=10, check_compatibility=False)
        self._ensure_collection()

    def _ensure_collection(self) -> None:
        if not self._qdrant.collection_exists(self.collection):
            self._qdrant.create_collection(
                self.collection,
                vectors_config=VectorParams(size=self.dense_dim, distance=Distance.COSINE),
            )

    # ── persistence ──────────────────────────────────────────────────────────
    def add(self, entry: MemoryEntry) -> None:
        self._qdrant.upsert(
            self.collection,
            points=[PointStruct(id=entry.id, vector=entry.vec, payload={
                "text": entry.text, "ts": entry.ts, "uses": entry.uses,
                "success_uses": entry.success_uses, "user_u": entry.user_u,
                "recalls": entry.recalls,
            })],
        )

    @staticmethod
    def _to_entry(pt) -> MemoryEntry:
        p = pt.payload or {}
        return MemoryEntry(id=pt.id, text=p.get("text", ""), vec=list(pt.vector or []),
                           ts=p.get("ts", 0.0), uses=p.get("uses", 0),
                           success_uses=p.get("success_uses", 0), user_u=p.get("user_u", 1),
                           recalls=p.get("recalls", 0))

    def record_recall(self, entry_id) -> None:
        """Increment recalls counter in-place — payload-only retrieve, no vector fetch."""
        pts = self._qdrant.retrieve(self.collection, ids=[entry_id],
                                    with_vectors=False, with_payload=True)
        if not pts:
            return
        current = (pts[0].payload or {}).get("recalls", 0)
        self._qdrant.set_payload(
            self.collection,
            payload={"recalls": current + 1},
            points=[entry_id],
        )

    def get(self, entry_id) -> MemoryEntry | None:
        pts = self._qdrant.retrieve(self.collection, ids=[entry_id], with_vectors=True)
        return self._to_entry(pts[0]) if pts else None

    def all_entries(self) -> list[MemoryEntry]:
        out: list[MemoryEntry] = []
        offset = None
        while True:
            pts, offset = self._qdrant.scroll(self.collection, limit=256, offset=offset,
                                              with_vectors=True, with_payload=True)
            out.extend(self._to_entry(p) for p in pts)
            if offset is None:
                break
        return out

    def delete(self, entry_id) -> None:
        self._qdrant.delete(self.collection, points_selector=[entry_id])

    # ── decay ────────────────────────────────────────────────────────────────
    def decay_pass(self, task_vec: list[float], weights: dict[str, float],
                   keep_thr: float, distill_thr: float, now: float | None = None) -> DecayReport:
        now = time.time() if now is None else now
        us = UtilityScore(alpha=weights["alpha"], beta=weights["beta"],
                          gamma=weights["gamma"], lam=weights["lam"])
        kept: list[MemoryEntry] = []
        distilled: list[MemoryEntry] = []
        forgotten: list[MemoryEntry] = []
        for e in self.all_entries():
            sim = _cosine(e.vec, task_vec)
            score = us.score(dt_seconds=now - e.ts, sim=sim, user_u=e.user_u)
            action = policy(score, keep_thr=keep_thr, distill_thr=distill_thr)
            if action is DecayAction.KEEP:
                kept.append(e)
            elif action is DecayAction.DISTILL:
                distilled.append(e)
                self.delete(e.id)
            else:
                forgotten.append(e)
                self.delete(e.id)
        return DecayReport(kept=kept, distilled=distilled, forgotten=forgotten)
