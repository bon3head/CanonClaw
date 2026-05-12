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
