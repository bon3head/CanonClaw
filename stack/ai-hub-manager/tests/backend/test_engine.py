"""Phase 8.6 — engine router tests (static inventory, VRAM state, hot-swap)."""
import fakeredis.aioredis
import pytest
from fastapi.testclient import TestClient

from backend.deps import get_redis
from backend.main import app


@pytest.fixture
def fake_redis():
    return fakeredis.aioredis.FakeRedis(decode_responses=True)


@pytest.fixture
def client(fake_redis):
    app.dependency_overrides[get_redis] = lambda: fake_redis
    yield TestClient(app)
    app.dependency_overrides.clear()


def test_models_endpoint_returns_static_inventory(client):
    resp = client.get("/api/v1/engine/models")
    assert resp.status_code == 200
    models = resp.json()["models"]
    assert len(models) > 0
    assert all("tag" in m and "vram_gb" in m for m in models)


def test_state_reports_active_model_and_vram(client):
    resp = client.get("/api/v1/engine/state")
    assert resp.status_code == 200
    state = resp.json()
    assert "active_model" in state
    assert state["vram_total_gb"] == 8


def test_hotswap_accepts_arbitrary_model_tag(client):
    weird = "local/qwen2.5-coder:7b-q5_K_M"
    resp = client.post("/api/v1/engine/hotswap", json={"model_tag": weird})
    assert resp.status_code == 200
    assert resp.json()["active_model"] == weird


def test_hotswap_persists_to_state(client):
    client.post("/api/v1/engine/hotswap", json={"model_tag": "Fast"})
    assert client.get("/api/v1/engine/state").json()["active_model"] == "Fast"
