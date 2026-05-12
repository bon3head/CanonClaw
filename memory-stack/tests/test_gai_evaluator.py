"""TDD: CAT Goal Achievement Index + integration metric (arXiv 2509.23006)."""
import math

import pytest

from src.consolidation.gai_evaluator import gai, integration


def test_gai_weighted_ratio():
    # GAI = sum(w_i * T_i * G_i) / sum(w_i * T_i)
    pairs = [(0.5, 1.0, 0.8), (0.5, 1.0, 0.4)]  # (w, T, G)
    # num = 0.5*1*0.8 + 0.5*1*0.4 = 0.4 + 0.2 = 0.6 ; den = 0.5 + 0.5 = 1.0
    assert gai(pairs) == pytest.approx(0.6)


def test_gai_all_goals_met_is_one():
    assert gai([(1.0, 1.0, 1.0), (2.0, 0.5, 1.0)]) == pytest.approx(1.0)


def test_gai_is_scale_invariant_in_weights():
    a = gai([(1, 0.9, 0.7), (3, 0.4, 0.5)])
    b = gai([(10, 0.9, 0.7), (30, 0.4, 0.5)])
    assert a == pytest.approx(b)


def test_gai_rejects_out_of_range_T_or_G():
    with pytest.raises(ValueError):
        gai([(1.0, 1.2, 0.5)])
    with pytest.raises(ValueError):
        gai([(1.0, 0.5, -0.1)])


def test_gai_zero_effort_raises():
    with pytest.raises(ZeroDivisionError):
        gai([(1.0, 0.0, 0.9)])


def test_integration_weighted_sum():
    # I = l1*Q + l2*C + l3*P, sum(l)=1
    assert integration(Q=0.8, C=0.5, P=0.6, lambdas=(0.5, 0.2, 0.3)) == pytest.approx(
        0.5 * 0.8 + 0.2 * 0.5 + 0.3 * 0.6
    )


def test_integration_rejects_non_normalized_lambdas():
    with pytest.raises(ValueError):
        integration(Q=1.0, C=1.0, P=1.0, lambdas=(0.5, 0.5, 0.5))
