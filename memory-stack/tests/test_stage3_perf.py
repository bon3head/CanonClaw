"""Speed + mathematical-optimality checks for the Stage 3 math modules.

These are deliberately lightweight (whole file runs in ~1-2s on the target
13.5 GB / no-GPU laptop). Timing thresholds are generous to avoid flakiness;
the *optimality* assertions are the strict ones.
"""
import itertools
import random
import time

import pytest

from src.consolidation.scoring_11dim import Candidate, Scorer, DIM_NAMES
from src.memory.tiered.dwm_index import DWMIndex, hamming, signature

random.seed(1234)


# ---------------------------------------------------------------- DWM index --
def _rand_vec(n=64):
    return [random.uniform(-1, 1) for _ in range(n)]


def test_dwm_recall_is_exact_vs_bruteforce_and_fast():
    d, n, R = 24, 4000, 3
    items = [(f"i{k}", _rand_vec()) for k in range(n)]
    idx = DWMIndex(d=d)
    t0 = time.perf_counter()
    for cid, v in items:
        idx.add(cid, v)
    build_s = time.perf_counter() - t0

    sigs = {cid: signature(v, d) for cid, v in items}
    qv = _rand_vec()
    qs = signature(qv, d)
    expected = {cid for cid, s in sigs.items() if hamming(qs, s) <= R}

    t0 = time.perf_counter()
    got = set(idx.query(qv, r=R))
    query_s = time.perf_counter() - t0

    assert got == expected                       # mathematically exact recall
    assert build_s < 2.0, f"build too slow: {build_s:.3f}s for {n} items"
    assert query_s < 0.5, f"query too slow: {query_s:.3f}s over {n} items"


def test_dwm_query_throughput():
    idx = DWMIndex(d=20)
    for k in range(2000):
        idx.add(f"i{k}", _rand_vec(48))
    t0 = time.perf_counter()
    for _ in range(200):
        idx.query(_rand_vec(48), r=2)
    elapsed = time.perf_counter() - t0
    assert elapsed < 1.5, f"200 queries over 2000 items took {elapsed:.3f}s"


# ----------------------------------------------- 11-dim greedy assembler -----
def _eq_weights():
    return {name: 1.0 for name in DIM_NAMES}


def test_assemble_equal_size_no_penalty_is_provably_optimal():
    # Equal token sizes + no interaction penalty ⇒ knapsack collapses to "pick
    # the k highest pass-1 scores", for which the greedy choice is the optimum.
    s = Scorer({**_eq_weights(), "token_cost": 0.0})
    cands = [Candidate(id=f"c{k}", tokens=10, turn_rel=random.random(),
                       confidence=random.random()) for k in range(40)]
    budget = 10 * 12  # room for exactly 12
    out = s.assemble(cands, token_budget=budget)
    opt_ids = [c.id for c in sorted(cands, key=s.pass1_score, reverse=True)[:12]]
    assert [c.id for c in out] == opt_ids
    assert sum(c.tokens for c in out) <= budget


def test_greedy_beats_one_minus_inv_e_of_optimum_for_submodular_coverage():
    # Coverage-style submodular objective under a cardinality(=k) constraint:
    # each item "covers" a random set of universe elements; value(S) = |∪ cover|.
    # Classic result: greedy ≥ (1 − 1/e)·OPT. We model the marginal-loss as the
    # scorer's redundancy penalty so assemble() reproduces the greedy algorithm.
    import math

    universe = list(range(12))
    items = {f"c{k}": set(random.sample(universe, random.randint(2, 5))) for k in range(14)}
    k = 4
    s = Scorer({**_eq_weights(), "token_cost": 0.0, "redundancy": 1.0,
                # only turn_rel carries the (always-1) "raw coverage potential"
                **{d: 0.0 for d in DIM_NAMES if d not in ("turn_rel", "redundancy", "token_cost")}})

    def covered(selected):
        c = set()
        for x in selected:
            c |= items[x.id]
        return c

    def redundancy_fn(c, selected):
        # fraction of this item's cover already covered ⇒ shrinks marginal gain
        cov = items[c.id]
        already = covered(selected) & cov
        return len(already) / len(cov)

    cands = [Candidate(id=cid, tokens=10, turn_rel=float(len(cov))) for cid, cov in items.items()]
    # pass1 = len(cover); pass2 redundancy penalty (weighted 1.0) ≈ overlap count
    # ⇒ adjusted ≈ marginal coverage gain ⇒ assemble() == greedy max-coverage.
    out = s.assemble(cands, token_budget=10 * k)
    greedy_val = len(covered(out))

    # brute-force optimum over all size-≤k subsets
    best = 0
    for r in range(1, k + 1):
        for combo in itertools.combinations(items, r):
            u = set()
            for cid in combo:
                u |= items[cid]
            best = max(best, len(u))
    assert greedy_val >= (1 - 1 / math.e) * best - 1e-9, f"greedy {greedy_val} < (1-1/e)·{best}"


def test_assemble_scales_to_a_thousand_candidates_quickly():
    s = Scorer(_eq_weights())
    cands = [Candidate(id=f"c{k}", tokens=random.randint(5, 50),
                       turn_rel=random.random(), goal_global=random.random(),
                       recency=random.random(), confidence=random.random())
             for k in range(1000)]
    t0 = time.perf_counter()
    out = s.assemble(cands, token_budget=2000)
    elapsed = time.perf_counter() - t0
    assert sum(c.tokens for c in out) <= 2000
    assert elapsed < 0.5, f"assemble over 1000 candidates took {elapsed:.3f}s"
