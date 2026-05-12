"""TDD: Dynamic Wavelet Matrix signature index (Hippocampus, arXiv 2602.13594).

Binary d-bit signatures from a dense embedding + POPCOUNT Hamming-ball recall.
"""
import pytest

from src.memory.tiered.dwm_index import DWMIndex, hamming, signature


def test_signature_picks_top_d_by_magnitude_and_signs_them():
    # dims (by index):       0     1     2     3      4
    vec = [0.05, 0.90, -0.80, 0.02, -0.40]
    # top-3 by |v|: idx 1 (0.90,+), idx 2 (0.80,-), idx 4 (0.40,-)
    # sorted ascending: [1, 2, 4]  ->  bits MSB-first: (+,-,-) = 1,0,0  = 0b100 = 4
    assert signature(vec, d=3) == 0b100


def test_signature_is_deterministic_and_d_bits_wide():
    vec = [0.1, -0.2, 0.3, -0.4, 0.5, -0.6]
    s = signature(vec, d=4)
    assert 0 <= s < (1 << 4)
    assert signature(vec, d=4) == s


def test_hamming_is_popcount_of_xor():
    assert hamming(0b1011, 0b1011) == 0
    assert hamming(0b1011, 0b1001) == 1
    assert hamming(0b1111, 0b0000) == 4


def test_index_exact_recall_within_zero_ball():
    idx = DWMIndex(d=8)
    idx.add("a", [0.9, -0.8, 0.7, -0.6, 0.5, -0.4, 0.3, -0.2, 0.1])
    idx.add("b", [-0.9, 0.8, -0.7, 0.6, -0.5, 0.4, -0.3, 0.2, -0.1])
    got = idx.query([0.9, -0.8, 0.7, -0.6, 0.5, -0.4, 0.3, -0.2, 0.1], r=0)
    assert "a" in got and "b" not in got


def test_index_hamming_ball_includes_near_and_excludes_far():
    idx = DWMIndex(d=6)
    base = [1.0, -1.0, 1.0, -1.0, 1.0, -1.0]
    idx.add("base", base)
    # flip the sign of exactly one (smallest-magnitude) component -> 1-bit difference
    near = [1.0, -1.0, 1.0, -1.0, 1.0, 1.0]
    far = [-1.0, 1.0, -1.0, 1.0, -1.0, 1.0]  # all six flipped
    assert "base" in idx.query(near, r=1)
    assert "base" not in idx.query(far, r=1)


def test_index_supports_incremental_add():
    idx = DWMIndex(d=4)
    idx.add("x", [1.0, 1.0, 1.0, 1.0])
    assert idx.query([1.0, 1.0, 1.0, 1.0], r=0) == ["x"]
    idx.add("y", [1.0, 1.0, 1.0, 1.0])  # same signature, added later
    assert set(idx.query([1.0, 1.0, 1.0, 1.0], r=0)) == {"x", "y"}
    assert len(idx) == 2
