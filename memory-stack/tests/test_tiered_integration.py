"""Integration test: decay_pass → distilled entries move into SemanticStore.

Requires Qdrant on localhost:6333.  Skipped automatically when unavailable.

Flow: seed EpisodicStore with entries that are very old (low recency score)
and irrelevant to the task vector → decay_pass should classify them as
DISTILL → caller inserts them into SemanticStore.distill → verify ≥1 Fact
persists in semantic store.
"""
from __future__ import annotations

import time
import uuid

import pytest

QDRANT_URL = "http://localhost:6333"
DIM = 8  # small dim for speed


@pytest.fixture(scope="module")
def qdrant_client():
    try:
        from qdrant_client import QdrantClient
        c = QdrantClient(url=QDRANT_URL, timeout=3, check_compatibility=False)
        c.get_collections()  # raises if unreachable
        return c
    except Exception:
        pytest.skip("Qdrant not available — skipping integration test")


@pytest.fixture
def unique_suffix():
    return uuid.uuid4().hex[:8]


def _unit_vec(dim: int, idx: int = 0) -> list[float]:
    v = [0.0] * dim
    v[idx % dim] = 1.0
    return v


# ── test ─────────────────────────────────────────────────────────────────────

def test_decay_pass_produces_distilled_entries(qdrant_client, unique_suffix):
    """decay_pass on stale entries → at least one DISTILL → SemanticStore has a fact."""
    from src.memory.tiered.episodic import EpisodicStore, MemoryEntry
    from src.memory.tiered.semantic import SemanticStore
    from qdrant_client.models import Distance, VectorParams

    epis_col = f"integ_epis_{unique_suffix}"
    sem_col = f"integ_sem_{unique_suffix}"

    try:
        epis = EpisodicStore(client=qdrant_client, collection=epis_col, dense_dim=DIM)
        sem_store = SemanticStore(client=qdrant_client, collection=sem_col, dense_dim=DIM)

        # Seed entries: 1 hour old, orthogonal to task vec, user_u=0.
        # Formula: S = α×R + β×E + γ×U
        #   R = exp(-1e-5 × 3600) ≈ 0.965, E = 0 (orthogonal), U = user_u = 0
        #   → S ≈ 0.5×0.965 = 0.482, which is in DISTILL band [0.3, 0.6).
        stale_ts = time.time() - 3600  # 1 hour ago
        for i in range(3):
            epis.add(MemoryEntry(
                id=i,
                text=f"stale entry {i}",
                vec=_unit_vec(DIM, i + 2),  # orthogonal to task vec at idx 0
                ts=stale_ts,
                uses=0,
                user_u=0,  # low user utility → drives score below keep_thr
            ))

        # task_vec points at dimension 0; stale entries point at dims 2,3,4 → low similarity
        task_vec = _unit_vec(DIM, 0)
        report = epis.decay_pass(
            task_vec=task_vec,
            weights={"alpha": 0.5, "beta": 0.3, "gamma": 0.2, "lam": 1e-5},
            keep_thr=0.6,
            distill_thr=0.3,
        )

        assert len(report.distilled) >= 1, (
            f"Expected ≥1 distilled entry; got distilled={len(report.distilled)}, "
            f"kept={len(report.kept)}, forgotten={len(report.forgotten)}"
        )

        # Push distilled entries into SemanticStore
        def fake_summarize(texts: list[str]) -> str:
            return " | ".join(texts)

        def fake_embed(text: str) -> list[float]:
            return _unit_vec(DIM, 1)

        fact = sem_store.distill(
            [e.text for e in report.distilled],
            summarize=fake_summarize,
            embed=fake_embed,
        )
        sem_store.add(fact)

        facts = sem_store.all_facts()
        assert len(facts) >= 1

    finally:
        try:
            qdrant_client.delete_collection(epis_col)
            qdrant_client.delete_collection(sem_col)
        except Exception:
            pass
