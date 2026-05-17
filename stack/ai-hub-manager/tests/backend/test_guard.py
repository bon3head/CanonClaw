"""Phase 8.5 — guard router tests (run creation, HITL approve/reject, log WS)."""
import uuid

import fakeredis
import fakeredis.aioredis
import pytest
from fastapi.testclient import TestClient

from backend.deps import get_redis
from backend.main import app


@pytest.fixture
def fake_server():
    return fakeredis.FakeServer()


@pytest.fixture
def fake_redis(fake_server):
    return fakeredis.aioredis.FakeRedis(server=fake_server, decode_responses=True)


@pytest.fixture
def client(fake_redis):
    app.dependency_overrides[get_redis] = lambda: fake_redis
    yield TestClient(app)
    app.dependency_overrides.clear()


def _new_run(client) -> str:
    """POST a run and return its id (advance_run runs before this returns)."""
    resp = client.post(
        "/api/v1/runs", json={"model_tag": "qwen2.5-coder:7b", "prompt": "scan target"}
    )
    assert resp.status_code == 201
    return resp.json()["id"]


def test_create_run_starts_queued_with_uuid(client):
    resp = client.post(
        "/api/v1/runs", json={"model_tag": "qwen2.5-coder:7b", "prompt": "p"}
    )
    assert resp.status_code == 201
    run = resp.json()
    assert run["status"] == "queued"
    uuid.UUID(run["id"])  # raises if not a valid UUID


def test_run_advances_to_pending_approval(client):
    rid = _new_run(client)
    assert client.get(f"/api/v1/runs/{rid}").json()["status"] == "pending_approval"


def test_get_unknown_run_returns_404(client):
    assert client.get(f"/api/v1/runs/{uuid.uuid4()}").status_code == 404


def test_pending_queue_lists_runs_awaiting_approval(client):
    rid = _new_run(client)
    pending = client.get("/api/v1/runs/pending").json()
    assert rid in [r["id"] for r in pending["runs"]]


def test_approve_advances_run_to_done(client):
    rid = _new_run(client)
    resp = client.post(
        f"/api/v1/runs/{rid}/approve", json={"approve": True, "operator_id": "op1"}
    )
    assert resp.status_code == 200
    assert client.get(f"/api/v1/runs/{rid}").json()["status"] == "done"


def test_reject_moves_run_to_failed_with_reason(client):
    rid = _new_run(client)
    resp = client.post(
        f"/api/v1/runs/{rid}/approve",
        json={"approve": False, "reason": "looks malicious"},
    )
    assert resp.status_code == 200
    run = client.get(f"/api/v1/runs/{rid}").json()
    assert run["status"] == "failed"
    assert "looks malicious" in (run["error_detail"] or "")


def test_approve_on_non_pending_run_returns_409(client):
    rid = _new_run(client)
    client.post(f"/api/v1/runs/{rid}/approve", json={"approve": True})  # -> done
    # approving a finished run is illegal
    resp = client.post(f"/api/v1/runs/{rid}/approve", json={"approve": True})
    assert resp.status_code == 409


def test_oversized_body_rejected_with_413(client):
    big = "x" * (10 * 1024 * 1024 + 1)
    resp = client.post("/api/v1/runs", json={"model_tag": "m", "prompt": big})
    assert resp.status_code == 413


def test_run_response_includes_prompt(client):
    """An operator at the HITL gate must see the prompt they are approving."""
    rid = _new_run(client)  # _new_run posts prompt "scan target"
    run = client.get(f"/api/v1/runs/{rid}").json()
    assert run["prompt"] == "scan target"


def test_approve_records_operator_id(client):
    """The approving operator's id is persisted for the audit trail."""
    rid = _new_run(client)
    client.post(
        f"/api/v1/runs/{rid}/approve", json={"approve": True, "operator_id": "op-7"}
    )
    assert client.get(f"/api/v1/runs/{rid}").json()["operator_id"] == "op-7"


def test_log_ws_replays_ring_buffer(client, fake_server):
    rid = _new_run(client)
    sync = fakeredis.FakeStrictRedis(server=fake_server, decode_responses=True)
    sync.rpush(f"run:{rid}:logs", "SEEDED-LINE-1", "SEEDED-LINE-2")

    logs = []
    with client.websocket_connect(f"/api/v1/runs/{rid}/logs") as ws:
        while True:
            msg = ws.receive_json()
            if msg["type"] == "replay_complete":
                break
            logs.append(msg["line"])

    assert "SEEDED-LINE-1" in logs
    assert "SEEDED-LINE-2" in logs
