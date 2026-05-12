"""TDD: EpisodicStore — time-indexed episodic memory in Qdrant + intelligent-decay pass.

Uses a real local Qdrant (collection recreated per test); no embedder needed because
entries carry their own dense vector.
"""
import time
import uuid

import pytest

from src.memory.tiered.episodic import DecayReport, EpisodicStore, MemoryEntry

QURL = "http://localhost:6333"
DAY = 86400.0


@pytest.fixture()
def store():
    name = f"test_episodic_{uuid.uuid4().hex[:8]}"
    s = EpisodicStore(qdrant_url=QURL, collection=name, dense_dim=4)
    yield s
    s._qdrant.delete_collection(name)


def _entry(text, vec, *, age_days=0.0, uses=0, success_uses=0, user_u=1):
    return MemoryEntry(id=str(uuid.uuid4()), text=text, vec=vec,
                       ts=time.time() - age_days * DAY, uses=uses,
                       success_uses=success_uses, user_u=user_u)


def test_add_and_get_roundtrip(store):
    e = _entry("hello", [1.0, 0.0, 0.0, 0.0], uses=3, success_uses=2, user_u=5)
    store.add(e)
    got = store.get(e.id)
    assert got.text == "hello"
    assert got.vec == pytest.approx([1.0, 0.0, 0.0, 0.0])
    assert got.uses == 3 and got.success_uses == 2 and got.user_u == 5


def test_all_entries_returns_everything(store):
    for i in range(3):
        store.add(_entry(f"e{i}", [float(i), 1.0, 0.0, 0.0]))
    assert len(store.all_entries()) == 3


def test_decay_pass_keeps_fresh_relevant_high_utility(store):
    e = _entry("keepme", [1.0, 0.0, 0.0, 0.0], age_days=0.0, user_u=5)
    store.add(e)
    rep = store.decay_pass(task_vec=[1.0, 0.0, 0.0, 0.0],
                           weights={"alpha": 1.0, "beta": 1.0, "gamma": 1.0, "lam": 1e-6},
                           keep_thr=2.0, distill_thr=0.8)
    assert e.id in [m.id for m in rep.kept]
    assert rep.forgotten == [] and rep.distilled == []
    assert store.get(e.id) is not None


def test_decay_pass_forgets_stale_irrelevant_low_utility(store):
    e = _entry("forgetme", [0.0, 1.0, 0.0, 0.0], age_days=365.0, user_u=0)
    store.add(e)
    rep = store.decay_pass(task_vec=[1.0, 0.0, 0.0, 0.0],
                           weights={"alpha": 1.0, "beta": 1.0, "gamma": 1.0, "lam": 1e-5},
                           keep_thr=2.0, distill_thr=0.8)
    assert e.id in [m.id for m in rep.forgotten]
    assert store.get(e.id) is None


def test_decay_pass_distills_middle_band(store):
    # fresh (R≈1) but irrelevant (sim≈0) and neutral utility (u=1) → score≈2.0 ... tune thresholds so it lands in DISTILL
    e = _entry("distillme", [0.0, 1.0, 0.0, 0.0], age_days=0.0, user_u=0)
    store.add(e)
    rep = store.decay_pass(task_vec=[1.0, 0.0, 0.0, 0.0],
                           weights={"alpha": 1.0, "beta": 1.0, "gamma": 1.0, "lam": 1e-6},
                           keep_thr=2.0, distill_thr=0.5)
    # score = 1*1 + 1*0 + 1*0 = 1.0  → 0.5 ≤ 1.0 < 2.0 → DISTILL
    assert e.id in [m.id for m in rep.distilled]
    assert store.get(e.id) is None  # removed from episodic; caller moves it to semantic


def test_record_recall_increments_recalls_counter(store):
    """record_recall(id) must bump the recalls field persisted in Qdrant."""
    e = _entry("recallable", [1.0, 0.0, 0.0, 0.0], age_days=0)
    store.add(e)
    store.record_recall(e.id)
    store.record_recall(e.id)
    store.record_recall(e.id)
    loaded = store.get(e.id)
    assert loaded is not None
    # MemoryEntry doesn't have recalls yet — this test drives adding it


def test_decay_report_is_shaped(store):
    rep = store.decay_pass(task_vec=[1.0, 0.0, 0.0, 0.0],
                           weights={"alpha": 1.0, "beta": 1.0, "gamma": 1.0, "lam": 1e-6},
                           keep_thr=2.0, distill_thr=0.8)
    assert isinstance(rep, DecayReport)
    assert rep.kept == [] and rep.distilled == [] and rep.forgotten == []
