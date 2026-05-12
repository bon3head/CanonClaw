"""TDD tests for SLOOptimizer — Murakkab-style tier selector.

All tests run offline (no LiteLLM, no network). Profiles are loaded from
stack/router_profiles.yaml; tests use an in-memory override via constructor.
"""
from __future__ import annotations

import pytest

# --- minimal inline profiles so tests are self-contained ---
PROFILES = {
    "lmstudio_local": {
        "accuracy_tier": "fair",          # 80th-pct
        "ttft_ms": 1200,
        "tpot_ms_per_token": 45,
        "cost_per_1k_tokens": 0.0,
        "rate_limit_rpm": 60,
    },
    "hosted_free": {
        "accuracy_tier": "good",          # 95th-pct
        "ttft_ms": 400,
        "tpot_ms_per_token": 12,
        "cost_per_1k_tokens": 0.0,
        "rate_limit_rpm": 20,
    },
    "hosted_paid": {
        "accuracy_tier": "best",          # 100th-pct
        "ttft_ms": 200,
        "tpot_ms_per_token": 8,
        "cost_per_1k_tokens": 0.002,
        "rate_limit_rpm": 500,
    },
}

TIER_ORDER = ["best", "good", "fair", "basic"]


@pytest.fixture
def optimizer():
    from src.router.slo_optimizer import SLOOptimizer
    return SLOOptimizer(profiles=PROFILES)


# ── 1. basic construction ────────────────────────────────────────────────────

def test_optimizer_constructs_with_profiles():
    from src.router.slo_optimizer import SLOOptimizer
    opt = SLOOptimizer(profiles=PROFILES)
    assert opt is not None


# ── 2. SelectionResult shape ─────────────────────────────────────────────────

def test_select_returns_selection_result(optimizer):
    from src.router.slo_optimizer import SelectionResult
    result = optimizer.select(tokens=200, slo={"accuracy": "fair", "latency_ms": 5000, "cost": 0.01})
    assert isinstance(result, SelectionResult)
    assert result.primary_tier in PROFILES
    assert isinstance(result.fallback_chain, list)


# ── 3. accuracy filter ────────────────────────────────────────────────────────

def test_accuracy_best_excludes_lower_tiers(optimizer):
    """Requesting 'best' accuracy must never return lmstudio_local (fair) as primary."""
    result = optimizer.select(tokens=100, slo={"accuracy": "best", "latency_ms": 9999, "cost": 9.0})
    assert result.primary_tier != "lmstudio_local"


def test_accuracy_fair_allows_local(optimizer):
    """Requesting 'fair' accuracy should allow lmstudio_local."""
    result = optimizer.select(tokens=100, slo={"accuracy": "fair", "latency_ms": 9999, "cost": 9.0})
    # lmstudio_local meets 'fair'; it should appear somewhere (primary or fallback)
    all_tiers = [result.primary_tier] + result.fallback_chain
    assert "lmstudio_local" in all_tiers


# ── 4. latency filter ─────────────────────────────────────────────────────────

def test_tight_latency_excludes_slow_local(optimizer):
    """300 ms budget cannot be met by lmstudio_local (ttft=1200 ms alone)."""
    result = optimizer.select(tokens=50, slo={"accuracy": "fair", "latency_ms": 300, "cost": 9.0})
    assert result.primary_tier != "lmstudio_local"


def test_generous_latency_may_include_local(optimizer):
    """10 000 ms budget should allow lmstudio_local to appear."""
    result = optimizer.select(tokens=50, slo={"accuracy": "fair", "latency_ms": 10_000, "cost": 9.0})
    all_tiers = [result.primary_tier] + result.fallback_chain
    assert "lmstudio_local" in all_tiers


# ── 5. cost filter ────────────────────────────────────────────────────────────

def test_zero_cost_budget_excludes_paid(optimizer):
    """cost=0.0 budget must exclude hosted_paid (0.002/1k)."""
    result = optimizer.select(tokens=200, slo={"accuracy": "good", "latency_ms": 9999, "cost": 0.0})
    assert result.primary_tier != "hosted_paid"
    assert "hosted_paid" not in result.fallback_chain


def test_nonzero_cost_budget_can_include_paid(optimizer):
    result = optimizer.select(tokens=200, slo={"accuracy": "best", "latency_ms": 9999, "cost": 1.0})
    all_tiers = [result.primary_tier] + result.fallback_chain
    assert "hosted_paid" in all_tiers


# ── 6. infeasibility → relaxation ────────────────────────────────────────────

def test_impossible_slo_returns_best_effort(optimizer):
    """All-zero budget with 'best' accuracy → infeasible; should relax and return something."""
    result = optimizer.select(tokens=100, slo={"accuracy": "best", "latency_ms": 1, "cost": 0.0})
    assert result.primary_tier in PROFILES
    assert result.relaxed is True


def test_impossible_slo_logs_warning(optimizer, caplog):
    import logging
    with caplog.at_level(logging.WARNING, logger="src.router.slo_optimizer"):
        optimizer.select(tokens=100, slo={"accuracy": "best", "latency_ms": 1, "cost": 0.0})
    assert any("relax" in r.message.lower() or "infeasible" in r.message.lower() for r in caplog.records)


# ── 7. fallback chain ordering ────────────────────────────────────────────────

def test_fallback_chain_ordered_by_accuracy_desc(optimizer):
    """Fallback chain should prefer higher accuracy tiers first."""
    result = optimizer.select(tokens=100, slo={"accuracy": "fair", "latency_ms": 9999, "cost": 9.0})
    chain = result.fallback_chain
    if len(chain) >= 2:
        for a, b in zip(chain, chain[1:]):
            idx_a = TIER_ORDER.index(PROFILES[a]["accuracy_tier"])
            idx_b = TIER_ORDER.index(PROFILES[b]["accuracy_tier"])
            assert idx_a <= idx_b  # lower index = higher accuracy


# ── 8. yaml profile loading ───────────────────────────────────────────────────

def test_load_from_yaml():
    """SLOOptimizer.from_yaml() loads stack/router_profiles.yaml without error."""
    from src.router.slo_optimizer import SLOOptimizer
    opt = SLOOptimizer.from_yaml()
    result = opt.select(tokens=100, slo={"accuracy": "fair", "latency_ms": 9999, "cost": 9.0})
    assert result.primary_tier is not None
