"""Tests for backend.services.ash_bridge — Python client for the Bun sidecar."""
from __future__ import annotations

import json
from typing import Iterator

import httpx
import pytest
import respx

from backend.services.ash_bridge import (
    AshBridgeClient,
    AshBridgeError,
    ApproveResponse,
    AshBridgeSettings,
)


@pytest.fixture
def settings() -> AshBridgeSettings:
    return AshBridgeSettings(
        ash_sidecar_host="127.0.0.1",
        ash_sidecar_port=4242,
        ash_sidecar_timeout_ms=2000,
    )


@pytest.fixture
def base_url(settings: AshBridgeSettings) -> str:
    return f"http://{settings.ash_sidecar_host}:{settings.ash_sidecar_port}"


@pytest.fixture
async def client(settings: AshBridgeSettings) -> Iterator[AshBridgeClient]:
    c = AshBridgeClient(settings=settings)
    try:
        yield c
    finally:
        await c.close()


# ---- 1: happy path -------------------------------------------------------

@respx.mock
async def test_approve_happy_path_returns_ticket(client: AshBridgeClient, base_url: str) -> None:
    respx.post(f"{base_url}/v1/approve").mock(
        return_value=httpx.Response(
            200,
            json={
                "ok": True,
                "ticket": "abc123",
                "digest": "deadbeef",
                "action_class": "shell.exec",
                "target": "host",
            },
        )
    )
    resp = await client.approve(action_class="shell.exec", target="host", payload="echo hi")
    assert isinstance(resp, ApproveResponse)
    assert resp.ok is True
    assert resp.ticket == "abc123"
    assert resp.reason is None


# ---- 2: denial path ------------------------------------------------------

@respx.mock
async def test_approve_denial_preserves_reason(client: AshBridgeClient, base_url: str) -> None:
    respx.post(f"{base_url}/v1/approve").mock(
        return_value=httpx.Response(
            200, json={"ok": False, "reason": "bash-gate: eval bypass attempt"}
        )
    )
    resp = await client.approve(action_class="shell.exec", target="host", payload="eval $x")
    assert resp.ok is False
    assert resp.ticket is None
    assert resp.reason == "bash-gate: eval bypass attempt"


# ---- 3: sidecar 5xx → AshBridgeError -------------------------------------

@respx.mock
async def test_approve_5xx_raises_bridge_error(client: AshBridgeClient, base_url: str) -> None:
    respx.post(f"{base_url}/v1/approve").mock(
        return_value=httpx.Response(500, text="boom")
    )
    with pytest.raises(AshBridgeError) as exc:
        await client.approve(action_class="shell.exec", target="host", payload="echo hi")
    assert "500" in str(exc.value)


# ---- 4: connection refused → AshBridgeError -----------------------------

@respx.mock
async def test_approve_connection_refused_raises_bridge_error(
    client: AshBridgeClient, base_url: str
) -> None:
    respx.post(f"{base_url}/v1/approve").mock(side_effect=httpx.ConnectError("nope"))
    with pytest.raises(AshBridgeError) as exc:
        await client.approve(action_class="shell.exec", target="host", payload="echo hi")
    assert "connect" in str(exc.value).lower() or "nope" in str(exc.value).lower()


# ---- 5: timeout → AshBridgeError ----------------------------------------

@respx.mock
async def test_approve_timeout_raises_bridge_error(
    client: AshBridgeClient, base_url: str
) -> None:
    respx.post(f"{base_url}/v1/approve").mock(
        side_effect=httpx.ReadTimeout("slow", request=None)
    )
    with pytest.raises(AshBridgeError) as exc:
        await client.approve(action_class="shell.exec", target="host", payload="echo hi")
    assert "timeout" in str(exc.value).lower() or "slow" in str(exc.value).lower()


# ---- 6: malformed JSON response → AshBridgeError ------------------------

@respx.mock
async def test_approve_malformed_json_raises_bridge_error(
    client: AshBridgeClient, base_url: str
) -> None:
    respx.post(f"{base_url}/v1/approve").mock(
        return_value=httpx.Response(200, text="not-json-at-all")
    )
    with pytest.raises(AshBridgeError) as exc:
        await client.approve(action_class="shell.exec", target="host", payload="echo hi")
    assert "json" in str(exc.value).lower() or "malformed" in str(exc.value).lower()


# ---- 7: env var honored at settings construction ------------------------

def test_settings_honor_env_vars(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("ASH_SIDECAR_PORT", "9999")
    monkeypatch.setenv("ASH_SIDECAR_HOST", "127.0.0.1")
    monkeypatch.setenv("ASH_SIDECAR_TIMEOUT_MS", "5000")
    s = AshBridgeSettings()
    assert s.ash_sidecar_port == 9999
    assert s.ash_sidecar_host == "127.0.0.1"
    assert s.ash_sidecar_timeout_ms == 5000


# ---- 8 (bonus): health endpoint --------------------------------------------

@respx.mock
async def test_health_returns_bool(client: AshBridgeClient, base_url: str) -> None:
    respx.get(f"{base_url}/v1/health").mock(
        return_value=httpx.Response(200, json={"ok": True, "gate_enabled": True})
    )
    assert await client.health() is True
