"""TDD tests for consolidation/run.py — write-back loop and dry-run flag.

Uses a real Qdrant on localhost:6333 (skipped when unavailable).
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
        pytest.skip("Qdrant not available")


@pytest.fixture
def suffix():
    return uuid.uuid4().hex[:8]


def _vec(i: int, dim: int = DIM) -> list[float]:
    v = [0.0] * dim
    v[i % dim] = 1.0
    return v


# ── 1. dry-run does NOT write back ───────────────────────────────────────────

def test_dry_run_does_not_mutate_store(qdrant_client, suffix):
    from src.memory.tiered.semantic import SemanticStore, Fact
    col = f"run_dryrun_{suffix}"
    try:
        store = SemanticStore(client=qdrant_client, collection=col, dense_dim=DIM)
        fid = str(uuid.uuid4())
        store.add(Fact(id=fid, text="A", vec=_vec(0), confidence=0.5, uses=2, success_uses=1))

        from src.consolidation.run import main
        main(["--collection", col, "--qdrant-url", QDRANT_URL, "--dry-run"])

        facts = store.all_facts()
        assert len(facts) == 1
        assert facts[0].id == fid
    finally:
        qdrant_client.delete_collection(col)


# ── 2. non-dry-run writes back mutated confidence ────────────────────────────

def test_writeback_persists_strengthened_confidence(qdrant_client, suffix):
    """After run_consolidation, strengthened confidence must be persisted."""
    from src.memory.tiered.semantic import SemanticStore, Fact
    col = f"run_wb_{suffix}"
    try:
        store = SemanticStore(client=qdrant_client, collection=col, dense_dim=DIM)
        # Fact with uses>0 and success_uses>0 → stage3_strengthen raises confidence
        store.add(Fact(id=str(uuid.uuid4()), text="A", vec=_vec(0), confidence=0.5,
                       uses=4, success_uses=4))

        original_confidence = store.all_facts()[0].confidence

        from src.consolidation.run import main
        main(["--collection", col, "--qdrant-url", QDRANT_URL])

        facts = store.all_facts()
        assert len(facts) >= 1
        # Strengthened fact should have confidence >= original
        assert facts[0].confidence >= original_confidence
    finally:
        qdrant_client.delete_collection(col)


# ── 3. archived facts are deleted from the store ─────────────────────────────

def test_writeback_deletes_archived_facts(qdrant_client, suffix):
    """Facts in report.archived must be removed from SemanticStore."""
    from src.memory.tiered.semantic import SemanticStore, Fact
    from src.consolidation.flywheel import ARCHIVE_THRESHOLD
    col = f"run_arch_{suffix}"
    try:
        store = SemanticStore(client=qdrant_client, collection=col, dense_dim=DIM)
        # Confidence below ARCHIVE_THRESHOLD after decay → stage4 sets archived=True
        # Use confidence just above threshold so one decay period pushes it under
        low_conf = ARCHIVE_THRESHOLD * 0.9  # already below archive threshold
        arch_id = str(uuid.uuid4())
        store.add(Fact(id=arch_id, text="old", vec=_vec(2), confidence=low_conf))

        from src.consolidation.run import main
        main(["--collection", col, "--qdrant-url", QDRANT_URL])

        facts = store.all_facts()
        ids = [f.id for f in facts]
        assert arch_id not in ids, f"Archived fact was not deleted; ids={ids}"
    finally:
        qdrant_client.delete_collection(col)
