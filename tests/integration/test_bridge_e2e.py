"""Cross-process E2E proof: Python AshBridgeClient ↔ Bun sidecar (subprocess).

This is the first artifact proving the two subsystems can actually
communicate. The mirror.test.ts already guarantees the parser is
byte-identical across them; this test proves the HTTP boundary works.

Run from anywhere in the venv:
    uv run pytest tests/integration -q
"""
from __future__ import annotations

import asyncio
import os
import socket
import subprocess
import sys
import time
from pathlib import Path

import httpx
import pytest

from backend.services.ash_bridge import (
    AshBridgeClient,
    AshBridgeError,
    AshBridgeSettings,
)


REPO_ROOT = Path(__file__).resolve().parent.parent.parent
SIDECAR_TS = REPO_ROOT / "src" / "ash-core" / "bridge" / "sidecar.ts"


def _free_port() -> int:
    """Bind a transient socket to grab a free port, then release it."""
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


async def _wait_for_health(port: int, timeout_s: float = 10.0) -> None:
    """Poll /v1/health until 200 or timeout."""
    deadline = time.monotonic() + timeout_s
    async with httpx.AsyncClient(timeout=0.5) as client:
        while time.monotonic() < deadline:
            try:
                r = await client.get(f"http://127.0.0.1:{port}/v1/health")
                if r.status_code == 200 and r.json().get("ok") is True:
                    return
            except (httpx.RequestError, ValueError):
                pass
            await asyncio.sleep(0.1)
    raise TimeoutError(f"sidecar on port {port} did not become healthy within {timeout_s}s")


@pytest.fixture
async def sidecar_proc():
    """Spawn the Bun sidecar on a free port with ASH_BASH_GATE=on."""
    assert SIDECAR_TS.exists(), f"sidecar.ts not found at {SIDECAR_TS}"

    port = _free_port()
    env = os.environ.copy()
    env["ASH_SIDECAR_PORT"] = str(port)
    env["ASH_BASH_GATE"] = "on"

    creationflags = 0
    if sys.platform == "win32":
        # Detach so terminate() targets the bun process group cleanly.
        creationflags = subprocess.CREATE_NEW_PROCESS_GROUP  # type: ignore[attr-defined]

    proc = subprocess.Popen(
        ["bun", "run", str(SIDECAR_TS)],
        cwd=str(REPO_ROOT),
        env=env,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        creationflags=creationflags,
    )

    try:
        await _wait_for_health(port)
        yield port
    finally:
        if proc.poll() is None:
            proc.terminate()
            try:
                proc.wait(timeout=5)
            except subprocess.TimeoutExpired:
                proc.kill()
                proc.wait(timeout=2)


async def _build_client(port: int) -> AshBridgeClient:
    s = AshBridgeSettings(
        ash_sidecar_host="127.0.0.1",
        ash_sidecar_port=port,
        ash_sidecar_timeout_ms=2000,
    )
    return AshBridgeClient(settings=s)


async def test_e2e_safe_payload_is_approved(sidecar_proc: int) -> None:
    client = await _build_client(sidecar_proc)
    try:
        resp = await client.approve(action_class="shell.exec", target="host", payload="echo hi")
        assert resp.ok is True
        assert resp.ticket is not None and len(resp.ticket) > 0
    finally:
        await client.close()


async def test_e2e_eval_payload_is_rejected_by_bash_gate(sidecar_proc: int) -> None:
    client = await _build_client(sidecar_proc)
    try:
        resp = await client.approve(
            action_class="shell.exec", target="host", payload='eval "rm -rf /"'
        )
        assert resp.ok is False
        assert resp.reason is not None
        assert "eval" in resp.reason.lower() or "bash-gate" in resp.reason.lower()
    finally:
        await client.close()


async def test_e2e_heredoc_payload_is_rejected(sidecar_proc: int) -> None:
    client = await _build_client(sidecar_proc)
    try:
        resp = await client.approve(
            action_class="shell.exec", target="host", payload="cat <<EOF\nx\nEOF"
        )
        assert resp.ok is False
        assert resp.reason is not None
        assert "heredoc" in resp.reason.lower()
    finally:
        await client.close()


async def test_e2e_health_endpoint_via_client(sidecar_proc: int) -> None:
    client = await _build_client(sidecar_proc)
    try:
        assert await client.health() is True
    finally:
        await client.close()
