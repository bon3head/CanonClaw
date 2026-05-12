"""Integration test: seed ConsolidationFacts → run_consolidation → promotions persist.

Requires Qdrant on localhost:6333 (skipped automatically when unavailable).

The flywheel is pure in-memory (run_consolidation takes a list of facts, not a
store), so we test:
  1. Seed facts from ≥3 distinct sessions with similar vectors.
  2. run_consolidation clusters them and marks them as promoted.
  3. Promoted facts can be retrieved from ConsolidationReport.promoted.
  4. (Persistence path) persist promoted fact IDs back to a SemanticStore.
"""
from __future__ import annotations

import uuid

import pytest

QDRANT_URL = "http://localhost:6333"
DIM = 8


@pytest.fixture(scope="module")
def qdrant_client():
    try:
        from qdrant_client import QdrantClient
        c = QdrantClient(url=QDRANT_URL, timeout=3, check_compatibility=False)
        c.get_collections()
        return c
    except Exception:
        pytest.skip("Qdrant not available — skipping integration test")


@pytest.fixture
def unique_suffix():
    return uuid.uuid4().hex[:8]


def _vec(idx: int, dim: int = DIM) -> list[float]:
    v = [0.0] * dim
    v[idx % dim] = 1.0
    return v


def _similar_vec(idx: int, noise: float = 0.01, dim: int = DIM) -> list[float]:
    """Nearly identical to _vec(idx) — cosine similarity will be ≥ DEDUP_THRESHOLD."""
    v = _vec(idx, dim)
    v[(idx + 1) % dim] = noise
    return v


# ── test ─────────────────────────────────────────────────────────────────────

def test_flywheel_promotes_multi_session_facts(qdrant_client, unique_suffix):
    """run_consolidation must promote facts seen across ≥3 distinct sessions."""
    from src.consolidation.flywheel import ConsolidationFact, run_consolidation
    from src.memory.tiered.semantic import SemanticStore, Fact

    sem_col = f"integ_fly_{unique_suffix}"

    try:
        sem_store = SemanticStore(client=qdrant_client, collection=sem_col, dense_dim=DIM)

        # Three near-duplicate facts each from a different session
        session_ids_per_fact = [
            ("session_A",),
            ("session_B",),
            ("session_C",),
        ]
        facts = [
            ConsolidationFact(
                id=f"fact_{i}",
                text="Python decorators are functions that wrap other functions",
                vec=_similar_vec(0),
                confidence=0.7,
                uses=2,
                success_uses=1,
                session_ids=sids,
            )
            for i, sids in enumerate(session_ids_per_fact)
        ]

        report = run_consolidation(facts)

        # The cluster spans 3 sessions → must be promoted
        assert len(report.promoted) >= 1, (
            f"Expected ≥1 promoted fact; clusters={len(report.clusters)}, "
            f"promoted={report.promoted}"
        )

        # Persist each promoted fact into SemanticStore
        def fake_embed(text: str) -> list[float]:
            return _similar_vec(0)

        for fact_id in report.promoted:
            # Find the canonical fact object
            canonical_fact = next(
                (f for f in facts if f.id == fact_id), None
            )
            if canonical_fact is None:
                continue
            sem_fact = Fact(
                id=str(uuid.uuid4()),
                text=canonical_fact.text,
                vec=fake_embed(canonical_fact.text),
            )
            sem_store.add(sem_fact)

        persisted = sem_store.all_facts()
        assert len(persisted) >= 1, "Promoted fact was not persisted to SemanticStore"

    finally:
        try:
            qdrant_client.delete_collection(sem_col)
        except Exception:
            pass


def test_flywheel_no_promotion_below_session_threshold():
    """Cluster spanning only 2 distinct sessions must NOT be promoted (threshold=3).

    Each fact carries one session tag — the flywheel unions them across the cluster.
    With 3 facts: session_A, session_A, session_B → union = {A, B} (size 2) → no promote.
    This mirrors how real data arrives: one session_id per fact, not a pre-merged tuple.
    """
    from src.consolidation.flywheel import ConsolidationFact, run_consolidation

    session_tags = [("session_A",), ("session_A",), ("session_B",)]
    facts = [
        ConsolidationFact(
            id=f"fact_{i}",
            text="same text",
            vec=_similar_vec(1),
            session_ids=sids,
        )
        for i, sids in enumerate(session_tags)
    ]

    report = run_consolidation(facts)
    assert report.promoted == [], (
        f"Expected no promotions for 2-session cluster; got {report.promoted}"
    )
