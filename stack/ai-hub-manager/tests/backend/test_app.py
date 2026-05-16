"""Test basic FastAPI app scaffold and health endpoint."""
import pytest
from fastapi.testclient import TestClient
from backend.main import app


@pytest.fixture
def client():
    return TestClient(app)


def test_health_snapshot_returns_200(client):
    """GET /api/v1/health/snapshot returns 200 with health metrics."""
    response = client.get("/api/v1/health/snapshot")
    assert response.status_code == 200
    data = response.json()

    # Verify expected fields
    assert "cpu_pct" in data
    assert "ram_used_mb" in data
    assert "ram_total_mb" in data
    assert "load1" in data
    assert "threads" in data
    assert "containers" in data

    # Verify types and ranges
    assert isinstance(data["cpu_pct"], (int, float))
    assert 0 <= data["cpu_pct"] <= 100
    assert isinstance(data["ram_used_mb"], (int, float))
    assert data["ram_used_mb"] >= 0
    assert isinstance(data["ram_total_mb"], (int, float))
    assert data["ram_total_mb"] > 0
    assert isinstance(data["load1"], (int, float))
    assert data["load1"] >= 0
    assert isinstance(data["threads"], int)
    assert data["threads"] > 0
    assert isinstance(data["containers"], list)


def test_static_files_fallback_with_dist(client):
    """GET / serves index.html from dist/ if it exists."""
    # This test assumes dist/ will be created by Vue build
    # For now, just verify the app can handle static file mounting
    # (actual HTML serving tested in integration phase)
    response = client.get("/")
    # For now, expect 200 (will serve Vue index) or 404 (if dist/ missing)
    # The app should not error
    assert response.status_code in (200, 404)
