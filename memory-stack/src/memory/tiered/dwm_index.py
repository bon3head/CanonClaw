"""Dynamic Wavelet Matrix signature index (Hippocampus, arXiv 2602.13594), simplified.

Each item's dense embedding is reduced to a d-bit binary *signature*: the d
highest-magnitude components, in ascending dimension order, with bit = 1 iff the
component is positive (Top-d(|e|) then sign). Recall is a Hamming-ball search:
keep candidates whose signature differs from the query signature in at most r
bits, using POPCOUNT (int.bit_count) for the Hamming distance.

The reference paper indexes signatures in a compressed wavelet-matrix structure
for sublinear recall; here we keep an in-memory list (linear scan) which is
sufficient for the Antonio-stack scale and preserves the same external contract,
including append-only ("dynamic") construction.
"""
from __future__ import annotations


def signature(vec: list[float], d: int) -> int:
    """d-bit signature: top-d dims by |value|, ascending index order, MSB-first, bit = (v > 0)."""
    if d <= 0:
        raise ValueError("d must be positive")
    if d > len(vec):
        raise ValueError("d cannot exceed embedding dimensionality")
    top = sorted(range(len(vec)), key=lambda i: (-abs(vec[i]), i))[:d]
    top.sort()
    bits = 0
    for i in top:
        bits = (bits << 1) | (1 if vec[i] > 0 else 0)
    return bits


def hamming(a: int, b: int) -> int:
    """Hamming distance via POPCOUNT of the XOR."""
    return (a ^ b).bit_count()


class DWMIndex:
    """Append-only signature index with Hamming-ball recall."""

    def __init__(self, d: int):
        if d <= 0:
            raise ValueError("d must be positive")
        self.d = d
        self._entries: list[tuple[str, int]] = []

    def add(self, item_id: str, vec: list[float]) -> None:
        self._entries.append((item_id, signature(vec, self.d)))

    def query(self, vec: list[float], r: int) -> list[str]:
        sq = signature(vec, self.d)
        return [item_id for item_id, si in self._entries if hamming(sq, si) <= r]

    def __len__(self) -> int:
        return len(self._entries)
