"""BGE-M3 embedding wrapper producing dense + sparse vectors."""
from typing import Optional
import numpy as np
from FlagEmbedding import BGEM3FlagModel


class Embedder:
    DEFAULT_MODEL = "BAAI/bge-m3"

    def __init__(self, model_name: str = DEFAULT_MODEL, use_fp16: bool = True):
        self._model = BGEM3FlagModel(model_name, use_fp16=use_fp16)

    def embed(self, text: str) -> tuple[list[float], dict[int, float]]:
        """Return (dense_vector, sparse_dict) for a single text."""
        out = self._model.encode(
            [text],
            return_dense=True,
            return_sparse=True,
            return_colbert_vecs=False,
        )
        dense = self._extract_dense(out, 0)
        sparse = self._extract_sparse(out, 0)
        return dense, sparse

    def embed_batch(self, texts: list[str]) -> list[tuple[list[float], dict[int, float]]]:
        """Return a list of (dense, sparse) pairs for a batch of texts."""
        out = self._model.encode(
            texts,
            return_dense=True,
            return_sparse=True,
            return_colbert_vecs=False,
        )
        return [
            (self._extract_dense(out, i), self._extract_sparse(out, i))
            for i in range(len(texts))
        ]

    @staticmethod
    def sparse_to_lists(sparse: dict[int, float]) -> tuple[list[int], list[float]]:
        """Convert sparse dict to sorted (indices, values) lists for Qdrant."""
        pairs = sorted(sparse.items())
        indices = [int(k) for k, _ in pairs]
        values = [float(v) for _, v in pairs]
        return indices, values

    # ── private helpers ──────────────────────────────────────────────────────

    @staticmethod
    def _extract_dense(out: dict, idx: int) -> list[float]:
        vec = out["dense_vecs"]
        arr = np.array(vec, dtype=np.float32)
        # arr may be shape (1024,) for a single text or (N, 1024) for a batch
        if arr.ndim == 1:
            return arr.astype(float).tolist()
        return arr[idx].astype(float).tolist()

    @staticmethod
    def _extract_sparse(out: dict, idx: int) -> dict[int, float]:
        weights = out["lexical_weights"]
        if isinstance(weights, list):
            row = weights[idx]
        else:
            row = weights
        return {int(k): float(v) for k, v in row.items()}
