"""Smoke test for the bun_sidecar pytest fixture (SUB-A).

If the fixture in conftest.py boots the Bun sidecar correctly and the
/v1/health endpoint answers 200, the cross-process E2E harness is wired
up and the rest of Phase 5's categorical-superiority matrix (SUB-B/C)
can layer on top of it.
"""
import pytest
import httpx


@pytest.mark.e2e
def test_sidecar_health_responds_200(bun_sidecar):
    """Smoke test: fixture boots sidecar, /v1/health returns 200."""
    r = httpx.get(f"{bun_sidecar['base_url']}/v1/health", timeout=5.0)
    assert r.status_code == 200
