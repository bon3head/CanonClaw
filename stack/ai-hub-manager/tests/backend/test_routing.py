"""Phase 8.4 — routing router tests (config CRUD + vendored SLM classify)."""
import pytest
import yaml
from fastapi.testclient import TestClient

from backend.deps import get_routing_path
from backend.main import app


@pytest.fixture
def profiles_file(tmp_path):
    """A router_profiles.yaml seeded with three tiers."""
    path = tmp_path / "router_profiles.yaml"
    path.write_text(
        yaml.safe_dump(
            {
                "profiles": {
                    "lmstudio_local": {
                        "accuracy_tier": "fair", "ttft_ms": 200,
                        "tpot_ms_per_token": 8, "cost_per_1k_tokens": 0.0,
                        "rate_limit_rpm": 0,
                    },
                    "hosted_free": {
                        "accuracy_tier": "good", "ttft_ms": 600,
                        "tpot_ms_per_token": 12, "cost_per_1k_tokens": 0.0,
                        "rate_limit_rpm": 20,
                    },
                    "hosted_paid": {
                        "accuracy_tier": "best", "ttft_ms": 400,
                        "tpot_ms_per_token": 6, "cost_per_1k_tokens": 3.0,
                        "rate_limit_rpm": 1000,
                    },
                }
            }
        )
    )
    return str(path)


@pytest.fixture
def client(profiles_file):
    app.dependency_overrides[get_routing_path] = lambda: profiles_file
    yield TestClient(app)
    app.dependency_overrides.clear()


def test_get_routing_config_returns_profiles(client):
    resp = client.get("/api/v1/routing/config")
    assert resp.status_code == 200
    profiles = resp.json()["profiles"]
    assert set(profiles) == {"lmstudio_local", "hosted_free", "hosted_paid"}


def test_put_routing_config_round_trips(client):
    new_config = {
        "profiles": {
            "only_tier": {
                "accuracy_tier": "good", "ttft_ms": 100,
                "tpot_ms_per_token": 5, "cost_per_1k_tokens": 0.0,
                "rate_limit_rpm": 0,
            }
        }
    }
    resp = client.put("/api/v1/routing/config", json=new_config)
    assert resp.status_code == 200
    assert set(resp.json()["profiles"]) == {"only_tier"}
    # persisted — a fresh GET sees the new config
    assert set(client.get("/api/v1/routing/config").json()["profiles"]) == {"only_tier"}


def test_put_rejects_bad_accuracy_tier(client):
    bad = {
        "profiles": {
            "x": {
                "accuracy_tier": "ultra", "ttft_ms": 100,
                "tpot_ms_per_token": 5, "cost_per_1k_tokens": 0.0,
                "rate_limit_rpm": 0,
            }
        }
    }
    resp = client.put("/api/v1/routing/config", json=bad)
    assert resp.status_code == 422


def test_classify_coding_prompt_routes_to_code_tier(client):
    resp = client.post(
        "/api/v1/routing/classify", json={"message": "fix this bug in my program"}
    )
    assert resp.status_code == 200
    assert resp.json()["tier"] == "Code-Heavy"


def test_classify_short_fact_routes_to_fast(client):
    resp = client.post(
        "/api/v1/routing/classify", json={"message": "what is the capital of France?"}
    )
    assert resp.status_code == 200
    assert resp.json()["tier"] == "Fast"
