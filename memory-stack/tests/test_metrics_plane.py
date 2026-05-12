"""TDD: SDAS-style low-overhead metrics plane (Redis ring buffers)."""
import fakeredis
import pytest

from src.telemetry.metrics_plane import MetricsPlane


@pytest.fixture
def mp():
    return MetricsPlane(client=fakeredis.FakeStrictRedis(decode_responses=True), cap=4)


def test_record_and_snapshot_basic_stats(mp):
    for v in (2.0, 4.0, 6.0):
        mp.record("latency_ms", v)
    snap = mp.snapshot()
    assert snap["latency_ms"]["count"] == 3
    assert snap["latency_ms"]["latest"] == pytest.approx(6.0)
    assert snap["latency_ms"]["mean"] == pytest.approx(4.0)
    assert snap["latency_ms"]["max"] == pytest.approx(6.0)


def test_ring_buffer_caps_retained_samples(mp):
    for v in (1, 2, 3, 4, 5, 6):  # cap=4 -> only last 4 retained
        mp.record("cpu", float(v))
    snap = mp.snapshot()
    assert snap["cpu"]["count"] == 4
    assert snap["cpu"]["latest"] == pytest.approx(6.0)
    assert snap["cpu"]["max"] == pytest.approx(6.0)
    assert snap["cpu"]["mean"] == pytest.approx((3 + 4 + 5 + 6) / 4)


def test_multiple_metrics_isolated(mp):
    mp.record("a", 10.0)
    mp.record("b", 20.0)
    snap = mp.snapshot()
    assert set(snap) == {"a", "b"}
    assert snap["a"]["latest"] == pytest.approx(10.0)
    assert snap["b"]["latest"] == pytest.approx(20.0)


def test_snapshot_empty_when_nothing_recorded(mp):
    assert mp.snapshot() == {}
