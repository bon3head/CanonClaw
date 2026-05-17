"""Tests for the BGE-M3 embedder wrapper.

Unit tests mock the underlying model; integration tests (marked bge_integration)
require the full ~2GB model and run only when BGE_M3_INTEGRATION=1 is set.
"""
import os
from unittest.mock import MagicMock, patch
import numpy as np
import pytest

from src.memory.embedder import Embedder


# ── unit tests (no model download) ──────────────────────────────────────────

@pytest.fixture()
def mock_embedder(monkeypatch):
    """Embedder with BGEM3FlagModel patched to a fast mock."""
    dense = np.random.rand(1024).astype(np.float32)
    sparse_idx = [10, 42, 100]
    sparse_val = [0.8, 0.5, 0.3]

    fake_output = {
        "dense_vecs": dense,
        "lexical_weights": {str(i): v for i, v in zip(sparse_idx, sparse_val)},
    }
    mock_model = MagicMock()
    mock_model.encode.return_value = fake_output

    with patch("src.memory.embedder.BGEM3FlagModel", return_value=mock_model):
        emb = Embedder(model_name="mock-model", use_fp16=False)
    return emb


def test_dense_shape(mock_embedder):
    """Dense vector has exactly 1024 dimensions."""
    dense, _ = mock_embedder.embed("some code")
    assert len(dense) == 1024


def test_dense_is_list_of_floats(mock_embedder):
    """Dense vector is a plain Python list of floats (JSON-serialisable)."""
    dense, _ = mock_embedder.embed("some code")
    assert isinstance(dense, list)
    assert all(isinstance(v, float) for v in dense)


def test_sparse_is_dict_int_float(mock_embedder):
    """Sparse vector is {token_id: weight} with int keys and float values."""
    _, sparse = mock_embedder.embed("some code")
    assert isinstance(sparse, dict)
    assert all(isinstance(k, int) for k in sparse.keys())
    assert all(isinstance(v, float) for v in sparse.values())


def test_sparse_indices_and_values(mock_embedder):
    """Embedder exposes indices/values lists matching the sparse dict."""
    _, sparse = mock_embedder.embed("some code")
    indices, values = mock_embedder.sparse_to_lists(sparse)
    assert len(indices) == len(values)
    assert sorted(indices) == indices  # indices returned sorted


def test_embed_batch_returns_lists_of_pairs(mock_embedder):
    """embed_batch returns one (dense, sparse) pair per input text."""
    texts = ["def foo(): pass", "class Bar: pass", "import os"]
    results = mock_embedder.embed_batch(texts)
    assert len(results) == 3
    for dense, sparse in results:
        assert len(dense) == 1024
        assert isinstance(sparse, dict)


# ── integration test (requires real model) ───────────────────────────────────

bge_integration = pytest.mark.skipif(
    os.environ.get("BGE_M3_INTEGRATION") != "1",
    reason="set BGE_M3_INTEGRATION=1 to run real model tests",
)


@bge_integration
def test_real_model_dense_cosine_range():
    """Real BGE-M3 dense vectors are unit-normalised (norm ≈ 1.0)."""
    emb = Embedder()
    dense, _ = emb.embed("def fibonacci(n): return n if n <= 1 else fibonacci(n-1) + fibonacci(n-2)")
    norm = float(np.linalg.norm(dense))
    assert 0.99 < norm < 1.01


@bge_integration
def test_real_model_similar_texts_higher_score():
    """Similar texts produce closer dense vectors than dissimilar ones."""
    emb = Embedder()
    d1, _ = emb.embed("def add(a, b): return a + b")
    d2, _ = emb.embed("def sum_two(x, y): return x + y")
    d3, _ = emb.embed("SELECT * FROM users WHERE id = 1")

    v1 = np.array(d1)
    v2 = np.array(d2)
    v3 = np.array(d3)
    sim_close = float(np.dot(v1, v2))
    sim_far = float(np.dot(v1, v3))
    assert sim_close > sim_far
