"""TDD: ElephantBroker 11-dimension competitive scoring + budget-constrained greedy assembly."""
import pytest

from src.consolidation.scoring_11dim import Candidate, Scorer, DIM_NAMES

# weight every dim equally for predictable arithmetic; the three penalty dims are
# applied as subtractions in pass 2.
W = {name: 1.0 for name in DIM_NAMES}


def _cand(cid, tokens=10, **dims):
    base = dict(turn_rel=0.0, goal_session=0.0, goal_global=0.0, recency=0.0,
                success_prior=0.0, confidence=0.0, evidence=0.0, novelty=0.0)
    base.update(dims)
    return Candidate(id=cid, tokens=tokens, **base)


def test_dim_names_has_eleven_entries():
    assert len(DIM_NAMES) == 11
    for d in ("redundancy", "contradiction", "token_cost"):
        assert d in DIM_NAMES


def test_pass1_is_weighted_sum_of_independent_dims():
    s = Scorer(W)
    c = _cand("c", turn_rel=0.5, goal_global=0.3, novelty=1.0)
    assert s.pass1_score(c) == pytest.approx(0.5 + 0.3 + 1.0)


def test_pass1_orders_candidates():
    s = Scorer(W)
    hi = _cand("hi", turn_rel=0.9, confidence=0.8)
    lo = _cand("lo", turn_rel=0.1)
    assert s.pass1_score(hi) > s.pass1_score(lo)


def test_assemble_respects_token_budget():
    s = Scorer(W)
    cands = [_cand("a", tokens=40, turn_rel=0.9), _cand("b", tokens=40, turn_rel=0.8),
             _cand("c", tokens=40, turn_rel=0.7)]
    out = s.assemble(cands, token_budget=100)
    assert [c.id for c in out] == ["a", "b"]  # 40+40 fits, third 40 would overflow


def test_mandatory_always_included_even_if_low_scoring():
    s = Scorer(W)
    mand = _cand("must", tokens=10, turn_rel=0.0)
    others = [_cand("x", tokens=10, turn_rel=0.9)]
    out = s.assemble(others, token_budget=100, mandatory=[mand])
    assert "must" in [c.id for c in out]
    assert out[0].id == "must"  # mandatory pre-allocated first


def test_mandatory_included_even_when_it_overflows_budget():
    s = Scorer(W)
    mand = _cand("must", tokens=200)
    out = s.assemble([_cand("x", tokens=10, turn_rel=1.0)], token_budget=50, mandatory=[mand])
    assert [c.id for c in out] == ["must"]  # no room left for x


def test_greedy_picks_higher_pass1_first():
    s = Scorer(W)
    cands = [_cand("low", tokens=30, turn_rel=0.2), _cand("high", tokens=30, turn_rel=0.95)]
    out = s.assemble(cands, token_budget=50)  # high fits first, then no room for low
    assert [c.id for c in out] == ["high"]


def test_redundancy_penalty_can_exclude_a_near_duplicate():
    s = Scorer(W)
    a = _cand("a", tokens=10, turn_rel=0.9)
    dup = _cand("dup", tokens=10, turn_rel=0.5)  # pass1 0.5; redundancy 1.0 -> adjusted 0.5-1.0 < 0
    redundancy_fn = lambda c, selected: 1.0 if (c.id == "dup" and any(x.id == "a" for x in selected)) else 0.0
    out = s.assemble([a, dup], token_budget=100, redundancy_fn=redundancy_fn)
    assert [c.id for c in out] == ["a"]
