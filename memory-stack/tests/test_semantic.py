"""TDD: SemanticStore — distilled facts in Qdrant, with near-duplicate dedup at cosine >= 0.92."""
import uuid

import pytest

from src.memory.tiered.semantic import Fact, SemanticStore

QURL = "http://localhost:6333"


@pytest.fixture()
def store():
    name = f"test_semantic_{uuid.uuid4().hex[:8]}"
    s = SemanticStore(qdrant_url=QURL, collection=name, dense_dim=4)
    yield s
    s._qdrant.delete_collection(name)


def test_distill_uses_injected_summarizer_and_embedder(store):
    fact = store.distill(
        ["raw note one", "raw note two"],
        summarize=lambda chunks: f"summary of {len(chunks)} notes",
        embed=lambda text: [1.0, 0.0, 0.0, 0.0],
        sources=["e1", "e2"],
    )
    assert isinstance(fact, Fact)
    assert fact.text == "summary of 2 notes"
    assert fact.vec == pytest.approx([1.0, 0.0, 0.0, 0.0])
    assert sorted(fact.sources) == ["e1", "e2"]


def test_add_persists_and_lists(store):
    f = Fact(id=str(uuid.uuid4()), text="the sky is blue", vec=[1.0, 0.0, 0.0, 0.0], sources=["e1"])
    assert store.add(f) is True
    facts = store.all_facts()
    assert len(facts) == 1 and facts[0].text == "the sky is blue"


def test_add_dedups_near_identical_and_merges_sources(store):
    a = Fact(id=str(uuid.uuid4()), text="grass is green", vec=[1.0, 0.0, 0.0, 0.0], sources=["e1"])
    b = Fact(id=str(uuid.uuid4()), text="the grass is green", vec=[0.99, 0.02, 0.0, 0.0], sources=["e2"])
    assert store.add(a) is True
    assert store.add(b) is False           # cosine ~0.999 >= 0.92 -> deduped
    facts = store.all_facts()
    assert len(facts) == 1
    assert sorted(facts[0].sources) == ["e1", "e2"]   # sources merged into the survivor


def test_add_keeps_distinct_facts(store):
    a = Fact(id=str(uuid.uuid4()), text="a", vec=[1.0, 0.0, 0.0, 0.0], sources=[])
    b = Fact(id=str(uuid.uuid4()), text="b", vec=[0.0, 1.0, 0.0, 0.0], sources=[])
    assert store.add(a) is True
    assert store.add(b) is True            # orthogonal -> not a dup
    assert len(store.all_facts()) == 2


# ── consolidation metadata round-trip ────────────────────────────────────────

def test_fact_persists_consolidation_metadata(store):
    """uses, success_uses, recalls, session_ids must survive an upsert/load round-trip."""
    fid = str(uuid.uuid4())
    f = Fact(
        id=fid,
        text="Python is great",
        vec=[1.0, 0.0, 0.0, 0.0],
        uses=5,
        success_uses=3,
        recalls=2,
        session_ids=["s1", "s2", "s3"],
    )
    store.add(f)
    loaded = store.all_facts()
    assert len(loaded) == 1
    r = loaded[0]
    assert r.uses == 5
    assert r.success_uses == 3
    assert r.recalls == 2
    assert sorted(r.session_ids) == ["s1", "s2", "s3"]


def test_dedup_merges_session_ids_and_counters(store):
    """Near-duplicate fact: survivor accumulates session_ids union + summed counters."""
    base = Fact(
        id=str(uuid.uuid4()), text="base", vec=[1.0, 0.0, 0.0, 0.0],
        uses=3, success_uses=2, recalls=1, session_ids=["s1", "s2"],
    )
    store.add(base)

    # Near-duplicate (same direction + tiny noise → cosine >= 0.92)
    dup = Fact(
        id=str(uuid.uuid4()), text="dup", vec=[1.0, 0.01, 0.0, 0.0],
        uses=4, success_uses=1, recalls=2, session_ids=["s2", "s3"],
    )
    added = store.add(dup)
    assert added is False  # was deduped

    facts = store.all_facts()
    assert len(facts) == 1
    r = facts[0]
    assert r.uses == 7                          # 3 + 4
    assert r.success_uses == 3                  # 2 + 1
    assert r.recalls == 3                       # 1 + 2
    assert sorted(r.session_ids) == ["s1", "s2", "s3"]  # union


def test_record_recall_increments_counter(store):
    """record_recall(id) must increment the recalls field in Qdrant."""
    fid = str(uuid.uuid4())
    f = Fact(id=fid, text="recall me", vec=[1.0, 0.0, 0.0, 0.0], recalls=0)
    store.add(f)
    store.record_recall(fid)
    store.record_recall(fid)
    loaded = store.all_facts()
    assert loaded[0].recalls == 2


def test_fact_defaults_to_zero_metadata(store):
    """Existing facts without metadata fields load as zeros/empty."""
    f = Fact(id=str(uuid.uuid4()), text="old fact", vec=[0.0, 1.0, 0.0, 0.0])
    store.add(f)
    loaded = store.all_facts()
    r = loaded[0]
    assert r.uses == 0
    assert r.success_uses == 0
    assert r.recalls == 0
    assert r.session_ids == []
