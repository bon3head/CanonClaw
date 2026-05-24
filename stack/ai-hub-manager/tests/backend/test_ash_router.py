"""Backend tests for the ASH router (POST /api/v1/ash/approve).

Mock the AshBridgeClient via dependency_overrides so no real Bun
sidecar is required. Cover:

  1. Safe payload  → 200 ok=True with ticket, action_class echoed through
  2. Denied payload → 200 ok=False with reason
  3. Bridge error   → 502 with detail (fail-closed)
  4. Malformed body → 422 (FastAPI default validation)
"""
import pytest
from fastapi.testclient import TestClient

from backend.deps import get_ash_bridge_client
from backend.main import app
from backend.services.ash_bridge import ApproveResponse, AshBridgeError


# ---------------------------------------------------------------------------
# Fake client implementations
# ---------------------------------------------------------------------------

class FakeAshBridgeClientApproved:
    """Always approves — returns ok=True with a ticket."""

    async def approve(self, action_class: str, target: str, payload: str) -> ApproveResponse:
        return ApproveResponse(
            ok=True,
            ticket="test-ticket-abc",
            digest="deadbeef",
            action_class=action_class,
            target=target,
        )

    async def close(self) -> None:
        pass


class FakeAshBridgeClientDenied:
    """Always denies — returns ok=False with a reason."""

    async def approve(self, action_class: str, target: str, payload: str) -> ApproveResponse:
        return ApproveResponse(
            ok=False,
            reason="bash-gate: test denial reason",
        )

    async def close(self) -> None:
        pass


class FakeAshBridgeClientError:
    """Raises AshBridgeError — simulates transport failure."""

    async def approve(self, action_class: str, target: str, payload: str) -> ApproveResponse:
        raise AshBridgeError("sidecar connection refused: [Errno 111] Connection refused")

    async def close(self) -> None:
        pass


# ---------------------------------------------------------------------------
# Fixtures
# ---------------------------------------------------------------------------

@pytest.fixture
def client_approved():
    """TestClient with bridge wired to always approve."""
    app.dependency_overrides[get_ash_bridge_client] = lambda: FakeAshBridgeClientApproved()
    yield TestClient(app)
    app.dependency_overrides.clear()


@pytest.fixture
def client_denied():
    """TestClient with bridge wired to always deny."""
    app.dependency_overrides[get_ash_bridge_client] = lambda: FakeAshBridgeClientDenied()
    yield TestClient(app)
    app.dependency_overrides.clear()


@pytest.fixture
def client_error():
    """TestClient with bridge wired to raise AshBridgeError."""
    app.dependency_overrides[get_ash_bridge_client] = lambda: FakeAshBridgeClientError()
    yield TestClient(app)
    app.dependency_overrides.clear()


# ---------------------------------------------------------------------------
# Test 1: safe payload → 200 ok=True
# ---------------------------------------------------------------------------

def test_approve_safe_payload_returns_ok_true(client_approved):
    """A safe payload proxied through the router returns 200 with ok=True and a ticket.

    Also asserts the router passes ``action_class`` through to the bridge unchanged
    (verifies field mapping, not just mock plumbing).
    """
    resp = client_approved.post(
        "/api/v1/ash/approve",
        json={"action_class": "shell.run", "target": "cli", "payload": "echo hello"},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["ok"] is True
    assert body["ticket"] == "test-ticket-abc"
    assert body["reason"] is None
    assert body["action_class"] == "shell.run"
    assert body["target"] == "cli"


# ---------------------------------------------------------------------------
# Test 2: denied payload → 200 ok=False with reason
# ---------------------------------------------------------------------------

def test_approve_denied_payload_returns_ok_false_with_reason(client_denied):
    """A denied payload returns 200 with ok=False and a reason string (not an HTTP error)."""
    resp = client_denied.post(
        "/api/v1/ash/approve",
        json={"action_class": "bash", "target": "cli", "payload": "cat /proc/self/environ"},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["ok"] is False
    assert body["reason"] is not None
    assert isinstance(body["reason"], str)
    assert len(body["reason"]) > 0


# ---------------------------------------------------------------------------
# Test 3: bridge transport error → 502 fail-closed
# ---------------------------------------------------------------------------

def test_approve_bridge_error_returns_502(client_error):
    """AshBridgeError from the bridge client must map to HTTP 502, never to ok=True."""
    resp = client_error.post(
        "/api/v1/ash/approve",
        json={"action_class": "shell.run", "target": "cli", "payload": "echo hi"},
    )
    assert resp.status_code == 502
    body = resp.json()
    assert "detail" in body
    # FastAPI's 502 response shape is {"detail": "..."} — assert the field
    # is absent (a regression returning {"ok": True, "detail": "..."} would
    # be caught). The previous form short-circuited on the absent key.
    assert "ok" not in body
    # The bridge's error message must propagate to the operator for debugging.
    assert "Connection refused" in body["detail"]


# ---------------------------------------------------------------------------
# Test 4: malformed body → 422 (FastAPI validation)
# ---------------------------------------------------------------------------

def test_approve_missing_body_returns_422(client_approved):
    """A completely missing body results in HTTP 422 Unprocessable Entity."""
    resp = client_approved.post("/api/v1/ash/approve", json={})
    assert resp.status_code == 422


def test_approve_partial_body_missing_payload_returns_422(client_approved):
    """A body missing the required 'payload' field results in HTTP 422."""
    resp = client_approved.post(
        "/api/v1/ash/approve",
        json={"action_class": "bash"},  # target and payload missing
    )
    assert resp.status_code == 422
