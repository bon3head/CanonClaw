"""TDD: DEPTEX Execution Path Dominance (arXiv 2605.00179)."""
import pytest

from src.telemetry.epd_analyzer import epd, score_path


def test_epd_geometric_decay():
    # EPD = W_entry * alpha^d
    assert epd(w_entry=1.0, depth=0) == pytest.approx(1.0)
    assert epd(w_entry=1.0, depth=2, alpha=0.85) == pytest.approx(0.85 ** 2)
    assert epd(w_entry=0.1, depth=3, alpha=0.85) == pytest.approx(0.1 * 0.85 ** 3)


def test_epd_sanitized_forced_to_zero():
    assert epd(w_entry=1.0, depth=0, sanitized=True) == 0.0
    assert epd(w_entry=1.0, depth=5, alpha=0.85, sanitized=True) == 0.0


def test_score_path_uses_shortest_hop_count():
    # entry -> a -> b -> sink  (3 hops)  AND  entry -> c -> sink (2 hops) -> depth 2
    graph = {"entry": ["a", "c"], "a": ["b"], "b": ["sink"], "c": ["sink"], "sink": []}
    assert score_path(graph, "entry", "sink", w_entry=1.0, alpha=0.85) == pytest.approx(0.85 ** 2)


def test_score_path_no_path_is_zero():
    graph = {"entry": ["a"], "a": [], "sink": []}
    assert score_path(graph, "entry", "sink") == 0.0


def test_score_path_entry_is_sink_depth_zero():
    assert score_path({"x": []}, "x", "x", w_entry=0.7) == pytest.approx(0.7)
