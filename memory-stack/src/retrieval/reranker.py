"""CrossEncoderReranker — CPU-only, lazy-loading cross-encoder reranker.

Uses cross-encoder/ms-marco-MiniLM-L-6-v2 by default.  CV-based early prune:
if the spread of initial scores is below `cv_threshold` (|std/mean| < threshold)
the documents are essentially indistinguishable and returned in original order.
"""
from __future__ import annotations

import statistics
import threading
from typing import Any


class CrossEncoderReranker:
    def __init__(
        self,
        model_name: str = "cross-encoder/ms-marco-MiniLM-L-6-v2",
        cv_threshold: float = 0.05,
    ) -> None:
        self.model_name = model_name
        self.cv_threshold = cv_threshold
        self._model = None  # lazy-loaded on first real _predict call
        self._load_lock = threading.Lock()

    # ------------------------------------------------------------------
    # Public API
    # ------------------------------------------------------------------

    def rerank(
        self,
        query: str,
        docs: list[dict[str, Any]],
        top_k: int | None = None,
    ) -> list[dict[str, Any]]:
        if not docs:
            return []

        pairs = [(query, d["text"]) for d in docs]
        scores = self._predict(pairs)

        # CV-based early prune: if scores are indistinguishable, skip sort
        if self._cv_below_threshold(scores):
            result = list(docs)
        else:
            scored = sorted(zip(scores, docs), key=lambda x: x[0], reverse=True)
            result = [d for _, d in scored]

        if top_k is not None:
            result = result[:top_k]
        return result

    # ------------------------------------------------------------------
    # Internal helpers
    # ------------------------------------------------------------------

    def _predict(self, pairs: list[tuple[str, str]]) -> list[float]:
        """Score each (query, doc) pair using the cross-encoder."""
        if self._model is None:
            with self._load_lock:
                if self._model is None:  # double-checked locking
                    self._model = self._load_model()
        return self._model.predict(pairs).tolist()

    def _load_model(self):
        from sentence_transformers import CrossEncoder
        return CrossEncoder(self.model_name, max_length=512)

    def _cv_below_threshold(self, scores: list[float]) -> bool:
        # ms-marco scores are raw logits (e.g. -10..+10), so mean can be near 0.
        # Use std/(range+ε) — stable when mean ≈ 0 and bounded in [0, ∞).
        if len(scores) < 2:
            return True
        score_range = max(scores) - min(scores)
        if score_range == 0.0:
            return True
        stdev = statistics.stdev(scores)
        cv = stdev / (score_range + 1e-9)
        return cv < self.cv_threshold
