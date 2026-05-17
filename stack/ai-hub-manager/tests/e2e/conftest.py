"""e2e fixtures — these tests hit a LIVE hub backend on :8081 backed by the
real memory-redis (valkey) and memory-qdrant containers.

Start the server first:

    cd stack/ai-hub-manager && .venv/bin/uvicorn backend.main:app \\
        --host 127.0.0.1 --port 8081

Run the suite:  .venv/bin/python -m pytest tests/e2e/ -q
"""
import httpx
import pytest
import pytest_asyncio

BASE_URL = "http://127.0.0.1:8081"
WS_BASE = "ws://127.0.0.1:8081"


@pytest_asyncio.fixture
async def client():
    """A real HTTP client bound to the live hub backend."""
    async with httpx.AsyncClient(base_url=BASE_URL, timeout=15.0) as c:
        # fail fast with a clear message if the server is not up
        try:
            await c.get("/api/v1/health/snapshot")
        except httpx.HTTPError as exc:  # noqa: BLE001
            pytest.skip(f"hub backend not reachable on :8081 ({exc})")
        yield c
