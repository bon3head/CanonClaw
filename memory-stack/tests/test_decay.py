"""TDD: intelligent-decay utility scoring (Memory-Context S(Mi)=αR+βE+γU + ElephantBroker half-life presets)."""
import math

import pytest

from src.memory.tiered.decay import (
    DecayAction,
    UtilityScore,
    HALF_LIFE_PRESETS,
    half_life_recency,
    policy,
)


def test_recency_exponential_decay_at_zero_is_one():
    us = UtilityScore(alpha=1.0, beta=0.0, gamma=0.0, lam=0.001)
    assert us.score(dt_seconds=0.0, sim=0.0, user_u=0) == pytest.approx(1.0)


def test_recency_decays_with_elapsed_time():
    lam = 1e-4
    us = UtilityScore(alpha=1.0, beta=0.0, gamma=0.0, lam=lam)
    dt = 3600.0
    assert us.score(dt_seconds=dt, sim=0.0, user_u=0) == pytest.approx(math.exp(-lam * dt))


def test_weighted_sum_of_all_three_terms():
    us = UtilityScore(alpha=0.5, beta=0.3, gamma=0.2, lam=0.0)  # lam=0 -> R=1
    # R=1, E=0.8, U=2  ->  0.5*1 + 0.3*0.8 + 0.2*2 = 0.5 + 0.24 + 0.4 = 1.14
    assert us.score(dt_seconds=999.0, sim=0.8, user_u=2) == pytest.approx(1.14)


def test_half_life_recency_halves_after_one_half_life():
    t_half = 24 * 3600.0
    assert half_life_recency(dt_seconds=t_half, t_half_seconds=t_half) == pytest.approx(0.5)
    assert half_life_recency(dt_seconds=0.0, t_half_seconds=t_half) == pytest.approx(1.0)
    assert half_life_recency(dt_seconds=2 * t_half, t_half_seconds=t_half) == pytest.approx(0.25)


def test_half_life_presets_match_elephantbroker():
    # hours, per ElephantBroker profile presets
    assert HALF_LIFE_PRESETS["fast"] == 12 * 3600
    assert HALF_LIFE_PRESETS["coding"] == 24 * 3600
    assert HALF_LIFE_PRESETS["managerial"] == 72 * 3600
    assert HALF_LIFE_PRESETS["research"] == 168 * 3600
    assert HALF_LIFE_PRESETS["personal"] == 720 * 3600


def test_policy_keep_distill_forget_bands():
    assert policy(0.9, keep_thr=0.6, distill_thr=0.2) is DecayAction.KEEP
    assert policy(0.6, keep_thr=0.6, distill_thr=0.2) is DecayAction.KEEP        # boundary inclusive
    assert policy(0.4, keep_thr=0.6, distill_thr=0.2) is DecayAction.DISTILL
    assert policy(0.2, keep_thr=0.6, distill_thr=0.2) is DecayAction.DISTILL     # boundary inclusive
    assert policy(0.1, keep_thr=0.6, distill_thr=0.2) is DecayAction.FORGET


def test_policy_rejects_inverted_thresholds():
    with pytest.raises(ValueError):
        policy(0.5, keep_thr=0.2, distill_thr=0.6)
