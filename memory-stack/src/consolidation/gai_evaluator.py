"""CAT — Goal Achievement Index and the multi-objective integration metric.

GAI = sum_i (w_i * T_i * G_i) / sum_i (w_i * T_i)        T_i, G_i in [0, 1]
I(c, f) = l1*Q + l2*C + l3*P                              sum(l_i) = 1

(Creative Adversarial Testing, arXiv 2509.23006.)
"""
from __future__ import annotations

from collections.abc import Sequence


def gai(pairs: Sequence[tuple[float, float, float]]) -> float:
    """`pairs` = list of (weight, task_completion T, goal_alignment G)."""
    num = 0.0
    den = 0.0
    for w, t, g in pairs:
        if not (0.0 <= t <= 1.0) or not (0.0 <= g <= 1.0):
            raise ValueError("T and G must lie in [0, 1]")
        num += w * t * g
        den += w * t
    if den == 0.0:
        raise ZeroDivisionError("sum(w_i * T_i) is zero — no effective task effort")
    return num / den


def integration(Q: float, C: float, P: float, lambdas: tuple[float, float, float]) -> float:
    l1, l2, l3 = lambdas
    if abs((l1 + l2 + l3) - 1.0) > 1e-9:
        raise ValueError("lambdas must sum to 1")
    return l1 * Q + l2 * C + l3 * P
