"""TDD: ElephantBroker 9-stage idle consolidation flywheel (7/9 stages zero-LLM).

Each stage is a pure function over an in-memory list of ConsolidationFacts;
run_consolidation wires them together and returns a ConsolidationReport.
"""
import math

import pytest

from src.consolidation.flywheel import (
    ConsolidationFact,
    ConsolidationReport,
    run_consolidation,
    stage1_cluster_near_dups,
    stage3_strengthen,
    stage4_decay,
    stage5_blacklisted,
    stage9_recompute_salience,
)


def _f(fid, vec=(1.0, 0.0), **kw):
    base = dict(text=fid, confidence=0.5, uses=0, success_uses=0, recalls=0,
                archived=False, salience=0.5, session_ids=())
    base.update(kw)
    return ConsolidationFact(id=fid, vec=list(vec), **base)


def test_stage1_clusters_near_duplicates_by_cosine():
    a = _f("a", (1.0, 0.0))
    b = _f("b", (0.99, 0.02))     # cosine ~0.999 -> same cluster as a
    c = _f("c", (0.0, 1.0))       # orthogonal -> its own cluster
    clusters = stage1_cluster_near_dups([a, b, c], thr=0.92)
    sizes = sorted(len(cl) for cl in clusters)
    assert sizes == [1, 2]
    big = next(cl for cl in clusters if len(cl) == 2)
    assert {f.id for f in big} == {"a", "b"}


def test_stage3_strengthen_formula():
    # c' = min(c + (s/u)*0.3, 1.0)
    f = _f("x", confidence=0.5, uses=4, success_uses=2)   # 0.5 + 0.5*0.3 = 0.65
    stage3_strengthen(f)
    assert f.confidence == pytest.approx(0.65)
    # caps at 1.0
    g = _f("y", confidence=0.95, uses=2, success_uses=2)  # 0.95 + 1.0*0.3 = 1.25 -> 1.0
    stage3_strengthen(g)
    assert g.confidence == pytest.approx(1.0)
    # never used -> unchanged
    h = _f("z", confidence=0.4, uses=0, success_uses=0)
    stage3_strengthen(h)
    assert h.confidence == pytest.approx(0.4)


def test_stage4_decay_recalled_unused_vs_never_recalled_and_archive():
    # recalled-but-unused: c' = c * 0.9^t
    a = _f("a", confidence=0.8, recalls=3, uses=0)
    stage4_decay(a, periods=2)
    assert a.confidence == pytest.approx(0.8 * 0.9 ** 2)
    assert a.archived is False
    # never-recalled: c' = c * 0.95^t
    b = _f("b", confidence=0.8, recalls=0, uses=0)
    stage4_decay(b, periods=2)
    assert b.confidence == pytest.approx(0.8 * 0.95 ** 2)
    # drops below 0.1 -> archived
    c = _f("c", confidence=0.11, recalls=5, uses=0)
    stage4_decay(c, periods=2)   # 0.11 * 0.81 = 0.0891 < 0.1
    assert c.archived is True


def test_stage5_blacklisted_when_auto_recalled_but_never_used():
    assert stage5_blacklisted(_f("a", recalls=5, uses=0)) is True
    assert stage5_blacklisted(_f("b", recalls=5, uses=1)) is False   # was used
    assert stage5_blacklisted(_f("c", recalls=4, uses=0)) is False   # < 5 recalls


def test_stage9_salience_ema_capped_at_five_percent_per_cycle():
    f = _f("a", salience=0.50)
    stage9_recompute_salience(f, target=0.95, cap=0.05)   # big jump -> clamp to +0.05
    assert f.salience == pytest.approx(0.55)
    g = _f("b", salience=0.50)
    stage9_recompute_salience(g, target=0.10, cap=0.05)   # big drop -> clamp to -0.05
    assert g.salience == pytest.approx(0.45)
    h = _f("c", salience=0.50)
    stage9_recompute_salience(h, target=0.52, cap=0.05)   # small move -> exact
    assert h.salience == pytest.approx(0.52)


def test_run_consolidation_reports_clusters_strengthening_archiving_and_blacklist():
    facts = [
        _f("dup1", (1.0, 0.0), confidence=0.6, uses=4, success_uses=2),
        _f("dup2", (0.99, 0.01), confidence=0.6),
        _f("stale", (0.0, 1.0), confidence=0.11, recalls=1, uses=0),
        _f("noisy", (0.0, 0.0, 1.0), confidence=0.7, recalls=6, uses=0),
        _f("solid", (1.0, 1.0), confidence=0.7, uses=10, success_uses=8),
    ]
    rep = run_consolidation(facts, decay_periods=2)
    assert isinstance(rep, ConsolidationReport)
    assert any(len(cl) >= 2 for cl in rep.clusters)             # dup1+dup2 clustered
    assert "dup1" in rep.strengthened and "solid" in rep.strengthened
    assert "stale" in rep.archived                              # 0.11*0.81 < 0.1
    assert "noisy" in rep.blacklisted                           # 6 recalls, 0 uses


def test_run_consolidation_refines_procedures_from_traces():
    facts = [_f("a")]
    traces = [("s1", ["p", "c", "t"]), ("s2", ["p", "c", "t"]), ("s3", ["p", "c", "t"])]
    rep = run_consolidation(facts, step_traces=traces)
    assert any(p.steps == ("p", "c", "t") for p in rep.procedures)
