"""Phase 8.6 — sequence router tests (ordered run chain, unknown-run 404)."""
import uuid

import fakeredis.aioredis
import pytest
from fastapi.testclient import TestClient

from backend.deps import get_redis
from backend.main import app
from backend.schemas.sequence import Sequence


@pytest.fixture
def fake_redis():
    return fakeredis.aioredis.FakeRedis(decode_responses=True)


@pytest.fixture
def client(fake_redis):
    app.dependency_overrides[get_redis] = lambda: fake_redis
    yield TestClient(app)
    app.dependency_overrides.clear()


def _new_run(client) -> str:
    resp = client.post("/api/v1/runs", json={"model_tag": "m", "prompt": "p"})
    assert resp.status_code == 201
    return resp.json()["id"]


def test_create_sequence_preserves_run_order(client):
    ids = [_new_run(client) for _ in range(3)]
    resp = client.post("/api/v1/sequences", json={"run_ids": ids})
    assert resp.status_code == 201
    assert resp.json()["run_ids"] == ids


def test_sequence_with_unknown_run_returns_404(client):
    rid = _new_run(client)
    bogus = str(uuid.uuid4())
    resp = client.post("/api/v1/sequences", json={"run_ids": [rid, bogus]})
    assert resp.status_code == 404


def test_get_sequence_returns_ordered_chain(client):
    ids = [_new_run(client) for _ in range(2)]
    sid = client.post("/api/v1/sequences", json={"run_ids": ids}).json()["id"]
    resp = client.get(f"/api/v1/sequences/{sid}")
    assert resp.status_code == 200
    assert resp.json()["run_ids"] == ids


def test_sequence_schema_has_no_concurrency_field(client):
    # 8GB VRAM ceiling — a sequence is strictly ordered, never concurrent.
    assert "concurrency" not in Sequence.model_fields
    assert "parallel" not in Sequence.model_fields
