"""Pytest fixtures for cross-process E2E security-gate tests (Phase 5, SUB-A).

Boots the Bun sidecar (``src/ash-core/bridge/sidecar.ts``) as a real
subprocess on a free loopback port and exposes it to tests via the
session-scoped ``bun_sidecar`` fixture.

Design notes (do not weaken without re-reading the SUB-A spec):

* **Deterministic port allocation.** We bind ``(127.0.0.1, 0)`` in Python to
  let the OS pick a free port, then close the socket and hand that port
  to Bun via ``ASH_SIDECAR_PORT``. We do NOT use ``--port 0`` + stdout
  parsing — that introduces a race and makes failures hard to diagnose.
  There is a TOCTOU window where another process could grab the port
  before Bun binds it; in practice on a developer box this is fine, and
  the two-stage startup check below will surface any collision quickly.

* **Two-stage startup detection.** First a TCP-connect loop (proves the
  socket is bound), then an HTTP ``GET /v1/health`` poll (proves the app
  handler is wired). This separates "port not listening" from
  "HTTP error during boot" in failure messages.

* **Diagnostic capture.** All sidecar stdout (with stderr merged in) is
  accumulated in a list and surfaced in any RuntimeError raised on
  startup failure, so CI logs are actually useful.

* **Windows teardown.** ``proc.terminate()`` on Windows is
  ``TerminateProcess`` (no SIGTERM); Bun has no graceful-shutdown hook
  installed, so this is functionally equivalent to ``kill()`` for the
  parent. We still do the two-stage terminate→kill dance in case a
  future Bun version learns to handle Ctrl-Break-equivalents.
"""
from __future__ import annotations

import os
import socket
import subprocess
import threading
import time
from pathlib import Path
from typing import Iterator

import httpx
import pytest


REPO_ROOT = Path(__file__).resolve().parent.parent.parent
SIDECAR_TS = REPO_ROOT / "src" / "ash-core" / "bridge" / "sidecar.ts"


def pytest_configure(config) -> None:
    """Register custom markers + enforce strict mode for the e2e suite.

    When running ``uv run pytest ../../tests/e2e`` from ``stack/ai-hub-manager``,
    pytest's rootdir resolves to the repo root and the ``[tool.pytest.ini_options]``
    block in ``stack/ai-hub-manager/pyproject.toml`` is NOT loaded. We mirror the
    relevant marker registrations here so ``@pytest.mark.e2e`` is recognized and
    so unknown markers within this suite still fail loudly.
    """
    config.option.strict_markers = True
    config.addinivalue_line(
        "markers",
        "deferred: test stub for an attack class explicitly deferred to v2 "
        "(always paired with @pytest.mark.skip — payload is NEVER executed in CI)",
    )
    config.addinivalue_line(
        "markers",
        "openclaw: test maps to a known OpenClaw failure class (CVE-2026-44118 et al.)",
    )
    config.addinivalue_line(
        "markers",
        "obfuscation: test proves AST-based gate catches a payload that defeats regex baselines",
    )
    config.addinivalue_line(
        "markers",
        "e2e: cross-process end-to-end test (boots the Bun sidecar)",
    )

# Boot deadlines (seconds). Bun cold-starts under ~1s on developer hardware;
# the generous budget is to absorb cold-disk + AV interference on Windows CI.
TCP_DEADLINE_S = 15.0
HEALTH_DEADLINE_S = 15.0
POLL_INTERVAL_S = 0.2


def _allocate_free_port() -> int:
    """Bind ephemeral, read assigned port, release. See module docstring."""
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def _wait_for_tcp(port: int, proc: subprocess.Popen, deadline_s: float) -> None:
    """Poll until TCP connect succeeds on 127.0.0.1:<port>, or raise."""
    end = time.monotonic() + deadline_s
    last_err: Exception | None = None
    while time.monotonic() < end:
        if proc.poll() is not None:
            raise RuntimeError(
                f"sidecar exited early during TCP wait (returncode={proc.returncode})"
            )
        try:
            with socket.create_connection(("127.0.0.1", port), timeout=0.5):
                return
        except (ConnectionRefusedError, socket.timeout, OSError) as e:
            last_err = e
            time.sleep(POLL_INTERVAL_S)
    raise RuntimeError(
        f"sidecar did not bind 127.0.0.1:{port} within {deadline_s}s "
        f"(last socket error: {last_err!r})"
    )


def _wait_for_health(base_url: str, proc: subprocess.Popen, deadline_s: float) -> None:
    """Poll GET /v1/health until 2xx, or raise."""
    end = time.monotonic() + deadline_s
    last_err: Exception | None = None
    last_status: int | None = None
    while time.monotonic() < end:
        if proc.poll() is not None:
            raise RuntimeError(
                f"sidecar exited early during health wait (returncode={proc.returncode})"
            )
        try:
            r = httpx.get(f"{base_url}/v1/health", timeout=1.0)
            last_status = r.status_code
            if 200 <= r.status_code < 300:
                return
        except httpx.RequestError as e:
            last_err = e
        time.sleep(POLL_INTERVAL_S)
    raise RuntimeError(
        f"sidecar /v1/health did not return 2xx within {deadline_s}s "
        f"(last status={last_status!r}, last error={last_err!r})"
    )


def _drain_into(stream, sink: list[str]) -> None:
    """Read every line from `stream` into `sink` until EOF. Runs in a thread."""
    try:
        for line in iter(stream.readline, ""):
            sink.append(line)
    finally:
        try:
            stream.close()
        except Exception:
            pass


@pytest.fixture(scope="session")
def bun_sidecar() -> Iterator[dict]:
    """Boot the Bun sidecar once per pytest session.

    Yields:
        dict with keys ``proc`` (subprocess.Popen), ``base_url`` (str),
        ``stdout_lines`` (list[str], live-appended), ``port`` (int).
    """
    if not SIDECAR_TS.exists():
        raise RuntimeError(f"sidecar.ts not found at {SIDECAR_TS}")

    port = _allocate_free_port()
    base_url = f"http://127.0.0.1:{port}"
    env = os.environ.copy()
    env["ASH_SIDECAR_PORT"] = str(port)
    env["ASH_BASH_GATE"] = "on"

    stdout_lines: list[str] = []

    proc = subprocess.Popen(
        ["bun", "run", str(SIDECAR_TS)],
        cwd=str(REPO_ROOT),
        env=env,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
        bufsize=1,
    )

    # Drain stdout in a background daemon thread so a chatty sidecar can't
    # deadlock on a full PIPE buffer, and so diagnostics are available
    # immediately when we raise.
    drain_thread = threading.Thread(
        target=_drain_into,
        args=(proc.stdout, stdout_lines),
        daemon=True,
        name="bun-sidecar-stdout-drain",
    )
    drain_thread.start()

    try:
        try:
            _wait_for_tcp(port, proc, TCP_DEADLINE_S)
            _wait_for_health(base_url, proc, HEALTH_DEADLINE_S)
        except Exception as boot_err:
            # Surface every line of sidecar output so CI logs are useful.
            captured = "".join(stdout_lines) or "<no output captured>"
            raise RuntimeError(
                f"bun_sidecar fixture failed to start on port {port}: {boot_err}\n"
                f"---- sidecar stdout (stderr merged) ----\n{captured}"
                f"---- end sidecar output ----"
            ) from boot_err

        yield {
            "proc": proc,
            "base_url": base_url,
            "stdout_lines": stdout_lines,
            "port": port,
        }
    finally:
        # Two-stage teardown. NOTE (Windows): proc.terminate() == TerminateProcess,
        # which is effectively a kill — Bun won't run cleanup handlers. That's
        # acceptable for a stateless HTTP sidecar; revisit if we add persistence.
        if proc.poll() is None:
            proc.terminate()
            try:
                proc.wait(timeout=5)
            except subprocess.TimeoutExpired:
                proc.kill()
                try:
                    proc.wait(timeout=5)
                except subprocess.TimeoutExpired:
                    # Last-ditch: leak the proc rather than hang the test run.
                    pass
