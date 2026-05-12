"""TDD tests for CrossEncoderReranker.

Runs CPU-only, offline.  The cross-encoder model is mocked so tests don't
need the actual weights downloaded.
"""
from __future__ import annotations

import pytest


# ── helpers ──────────────────────────────────────────────────────────────────

def make_docs(texts: list[str]) -> list[dict]:
    return [{"id": i, "text": t} for i, t in enumerate(texts)]


# ── 1. construction ──────────────────────────────────────────────────────────

def test_reranker_constructs():
    from src.retrieval.reranker import CrossEncoderReranker
    r = CrossEncoderReranker()
    assert r is not None


def test_reranker_accepts_custom_model_name():
    from src.retrieval.reranker import CrossEncoderReranker
    r = CrossEncoderReranker(model_name="cross-encoder/ms-marco-MiniLM-L-6-v2")
    assert r.model_name == "cross-encoder/ms-marco-MiniLM-L-6-v2"


# ── 2. rerank interface ──────────────────────────────────────────────────────

def test_rerank_returns_same_length(monkeypatch):
    from src.retrieval.reranker import CrossEncoderReranker

    def fake_predict(pairs):
        return [float(i) for i in range(len(pairs))]

    r = CrossEncoderReranker()
    monkeypatch.setattr(r, "_predict", fake_predict)

    docs = make_docs(["alpha", "beta", "gamma"])
    result = r.rerank("query", docs)
    assert len(result) == 3


def test_rerank_orders_by_score_descending(monkeypatch):
    from src.retrieval.reranker import CrossEncoderReranker

    scores = {"alpha": 0.1, "beta": 0.9, "gamma": 0.5}

    def fake_predict(pairs):
        return [scores[p[1]] for p in pairs]

    r = CrossEncoderReranker()
    monkeypatch.setattr(r, "_predict", fake_predict)

    docs = make_docs(["alpha", "beta", "gamma"])
    result = r.rerank("query", docs)
    texts = [d["text"] for d in result]
    assert texts == ["beta", "gamma", "alpha"]


def test_rerank_empty_docs_returns_empty(monkeypatch):
    from src.retrieval.reranker import CrossEncoderReranker

    r = CrossEncoderReranker()
    monkeypatch.setattr(r, "_predict", lambda pairs: [])
    assert r.rerank("q", []) == []


# ── 3. CV-based early prune ──────────────────────────────────────────────────

def test_cv_prune_skips_rerank_when_scores_uniform(monkeypatch):
    """All identical scores → CV=0 → returns original order unchanged."""
    from src.retrieval.reranker import CrossEncoderReranker

    call_count = {"n": 0}

    def fake_predict(pairs):
        call_count["n"] += 1
        return [0.5] * len(pairs)

    r = CrossEncoderReranker(cv_threshold=0.05)
    monkeypatch.setattr(r, "_predict", fake_predict)

    docs = make_docs(["a", "b", "c"])
    result = r.rerank("q", docs)

    # Should still return docs (same order, no error)
    assert len(result) == 3
    # The original order is preserved when CV is below threshold
    assert [d["text"] for d in result] == ["a", "b", "c"]


def test_cv_prune_does_rerank_when_scores_vary(monkeypatch):
    """Scores with high variance → reranked (order changes)."""
    from src.retrieval.reranker import CrossEncoderReranker

    def fake_predict(pairs):
        # text length as a proxy for score → deterministic variation
        return [float(len(p[1])) for p in pairs]

    r = CrossEncoderReranker(cv_threshold=0.05)
    monkeypatch.setattr(r, "_predict", fake_predict)

    docs = make_docs(["x", "longer text here", "mid"])
    result = r.rerank("q", docs)
    # "longer text here" (16 chars) should come first
    assert result[0]["text"] == "longer text here"


# ── 4. top_k truncation ──────────────────────────────────────────────────────

def test_top_k_truncates_results(monkeypatch):
    from src.retrieval.reranker import CrossEncoderReranker

    def fake_predict(pairs):
        return [float(i) for i in range(len(pairs))]

    r = CrossEncoderReranker()
    monkeypatch.setattr(r, "_predict", fake_predict)

    docs = make_docs(["a", "b", "c", "d", "e"])
    result = r.rerank("q", docs, top_k=3)
    assert len(result) == 3


def test_top_k_none_returns_all(monkeypatch):
    from src.retrieval.reranker import CrossEncoderReranker

    def fake_predict(pairs):
        return [1.0] * len(pairs)

    r = CrossEncoderReranker()
    monkeypatch.setattr(r, "_predict", fake_predict)

    docs = make_docs(["a", "b", "c"])
    result = r.rerank("q", docs, top_k=None)
    assert len(result) == 3


# ── 5. lazy loading ───────────────────────────────────────────────────────────

def test_model_not_loaded_at_construction():
    from src.retrieval.reranker import CrossEncoderReranker
    r = CrossEncoderReranker()
    # _model should be None until first call to _predict
    assert r._model is None


# ── 6. cv metric stable with logit scores ────────────────────────────────────

def test_cv_stable_when_mean_near_zero(monkeypatch):
    """Logit scores straddling zero (mean≈0) must not suppress reranking."""
    from src.retrieval.reranker import CrossEncoderReranker

    # scores: [-8.6, +8.6] — large spread, mean=0 — should rerank
    def fake_predict(pairs):
        return [-8.6, 8.6]

    r = CrossEncoderReranker(cv_threshold=0.1)
    monkeypatch.setattr(r, "_predict", fake_predict)

    docs = make_docs(["low", "high"])
    result = r.rerank("q", docs)
    assert result[0]["text"] == "high"


def test_cv_skips_rerank_when_scores_flat(monkeypatch):
    """Truly flat logit scores (all identical) → original order preserved."""
    from src.retrieval.reranker import CrossEncoderReranker

    def fake_predict(pairs):
        return [-2.5, -2.5, -2.5]

    r = CrossEncoderReranker(cv_threshold=0.1)
    monkeypatch.setattr(r, "_predict", fake_predict)

    docs = make_docs(["a", "b", "c"])
    result = r.rerank("q", docs)
    assert [d["text"] for d in result] == ["a", "b", "c"]


# ── 7. thread-safe lazy load ──────────────────────────────────────────────────

def test_reranker_has_load_lock():
    """A threading.Lock must exist on the reranker for safe lazy-loading."""
    import threading
    from src.retrieval.reranker import CrossEncoderReranker
    r = CrossEncoderReranker()
    assert isinstance(r._load_lock, type(threading.Lock()))


def test_concurrent_rerank_loads_model_once(monkeypatch):
    """Concurrent calls to _predict must not load the model more than once."""
    import threading
    from src.retrieval.reranker import CrossEncoderReranker

    load_count = {"n": 0}

    class FakeModel:
        def predict(self, pairs):
            import numpy as np
            return np.array([1.0] * len(pairs))

    def fake_load():
        load_count["n"] += 1
        return FakeModel()

    r = CrossEncoderReranker()
    monkeypatch.setattr(r, "_load_model", fake_load)

    errors = []
    def call_predict():
        try:
            r._predict([("q", "doc")])
        except Exception as e:
            errors.append(e)

    threads = [threading.Thread(target=call_predict) for _ in range(10)]
    for t in threads:
        t.start()
    for t in threads:
        t.join()

    assert not errors
    assert load_count["n"] == 1
