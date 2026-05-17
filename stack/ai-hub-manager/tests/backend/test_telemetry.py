"""Phase 8.2 — WebSocket telemetry endpoint tests."""
import fakeredis
import fakeredis.aioredis
import pytest
import respx
from fastapi.testclient import TestClient
from httpx import Response

from backend.deps import get_redis
from backend.main import app

# read_spend hits the litellm default endpoint
SPEND_URL = "http://localhost:4000/spend/logs"


@pytest.fixture
def fake_server():
    """A shared in-memory Redis backend (sync + async clients both attach)."""
    return fakeredis.FakeServer()


@pytest.fixture
def client(fake_server):
    """TestClient with get_redis overridden to a fake async Redis client."""
    fake = fakeredis.aioredis.FakeRedis(server=fake_server, decode_responses=True)
    app.dependency_overrides[get_redis] = lambda: fake
    yield TestClient(app)
    app.dependency_overrides.clear()


@respx.mock
def test_telemetry_stream_first_frame_has_required_keys(client):
    """The first frame carries ts, health, metrics and spend."""
    respx.get(SPEND_URL).mock(return_value=Response(200, json={"total_spend": 0.0}))
    with client.websocket_connect("/api/v1/telemetry/stream") as ws:
        frame = ws.receive_json()
    assert {"ts", "health", "metrics", "spend"} <= set(frame)
    assert "cpu_pct" in frame["health"]
    assert "ram_used_mb" in frame["health"]


@respx.mock
def test_telemetry_metrics_read_from_redis(client, fake_server):
    """metrics is computed from the MetricsPlane Redis key convention."""
    sync = fakeredis.FakeStrictRedis(server=fake_server, decode_responses=True)
    sync.sadd("metrics:_names", "latency_ms")
    sync.rpush("metrics:latency_ms", "30", "20", "10")

    respx.get(SPEND_URL).mock(return_value=Response(200, json={}))
    with client.websocket_connect("/api/v1/telemetry/stream") as ws:
        frame = ws.receive_json()

    assert "latency_ms" in frame["metrics"]
    stat = frame["metrics"]["latency_ms"]
    assert stat["count"] == 3
    assert stat["max"] == 30.0
    assert stat["latest"] == 30.0


@respx.mock
def test_telemetry_spend_degrades_when_litellm_down(client):
    """When LiteLLM returns an error, spend degrades to an empty object."""
    respx.get(SPEND_URL).mock(return_value=Response(500))
    with client.websocket_connect("/api/v1/telemetry/stream") as ws:
        frame = ws.receive_json()
    assert frame["spend"] == {}
