"""Tests for the OpenRouter cloud embedder (free-tier fallback).

Unit tests mock the HTTP call. Integration tests require OPENROUTER_API_KEY env var.
"""
import os
import pytest
from unittest.mock import MagicMock, patch

from src.memory.openrouter_embedder import OpenRouterEmbedder

OR_MODEL = "nvidia/llama-nemotron-embed-vl-1b-v2:free"
EMBED_DIM = 4096  # nemotron embed output dimension


@pytest.fixture()
def mock_or(monkeypatch):
    fake_vec = [0.01 * i for i in range(EMBED_DIM)]
    fake_resp = MagicMock()
    fake_resp.data = [MagicMock(embedding=fake_vec)]

    mock_client = MagicMock()
    mock_client.embeddings.create.return_value = fake_resp

    with patch("src.memory.openrouter_embedder.OpenAI", return_value=mock_client):
        emb = OpenRouterEmbedder(api_key="sk-or-fake", model=OR_MODEL)
    emb._client = mock_client
    return emb


def test_embed_returns_list_of_floats(mock_or):
    """embed() returns a plain list of floats."""
    vec = mock_or.embed("def hello(): pass")
    assert isinstance(vec, list)
    assert all(isinstance(v, float) for v in vec)


def test_embed_length(mock_or):
    """Returned vector has expected dimensionality."""
    vec = mock_or.embed("test text")
    assert len(vec) == EMBED_DIM


def test_embed_batch_length(mock_or):
    """embed_batch returns one vector per input text."""
    texts = ["alpha", "beta", "gamma"]
    mock_or._client.embeddings.create.return_value.data = [
        MagicMock(embedding=[0.0] * EMBED_DIM) for _ in texts
    ]
    results = mock_or.embed_batch(texts)
    assert len(results) == len(texts)
    assert all(len(v) == EMBED_DIM for v in results)


or_integration = pytest.mark.skipif(
    not os.environ.get("OPENROUTER_API_KEY"),
    reason="set OPENROUTER_API_KEY to run live OpenRouter tests",
)


@or_integration
def test_live_embed_returns_nonzero_vector():
    """Live call returns a non-zero embedding vector."""
    emb = OpenRouterEmbedder(api_key=os.environ["OPENROUTER_API_KEY"], model=OR_MODEL)
    vec = emb.embed("def fibonacci(n): return n if n<=1 else fibonacci(n-1)+fibonacci(n-2)")
    assert len(vec) > 0
    assert any(v != 0.0 for v in vec)
