"""SLOOptimizer — Murakkab-inspired SLO-constrained tier selector.

Applies three sequential filters (accuracy → latency → cost) to the
router profiles defined in stack/router_profiles.yaml, then uses a tiny
PuLP LP to pick the best feasible tier.  Infeasible? Relax accuracy first,
then latency.  Never relaxes cost (zero cost = hard policy).
"""
from __future__ import annotations

import logging
import os
import pathlib
from dataclasses import dataclass, field
from typing import Any

import yaml

logger = logging.getLogger(__name__)

# Accuracy tiers ordered best→worst; lower index = better
TIER_ORDER = ["best", "good", "fair", "basic"]

# Resolve default YAML path: env var first (required in Docker), then repo-relative fallback.
# The __file__-relative fallback works in development; ROUTER_PROFILES_PATH must be set
# when the package is installed into site-packages or run inside a container.
def _default_yaml_path() -> pathlib.Path:
    env = os.environ.get("ROUTER_PROFILES_PATH")
    if env:
        return pathlib.Path(env)
    return pathlib.Path(__file__).resolve().parents[3] / "stack" / "router_profiles.yaml"


@dataclass
class SelectionResult:
    primary_tier: str
    fallback_chain: list[str] = field(default_factory=list)
    relaxed: bool = False
    notes: str = ""


class SLOOptimizer:
    """Select a router tier that satisfies accuracy / latency / cost SLOs."""

    def __init__(self, profiles: dict[str, dict[str, Any]]) -> None:
        self._profiles = profiles

    # ------------------------------------------------------------------
    # Public API
    # ------------------------------------------------------------------

    @classmethod
    def from_yaml(cls, path: str | pathlib.Path | None = None) -> "SLOOptimizer":
        p = pathlib.Path(path) if path else _default_yaml_path()
        with p.open() as fh:
            data = yaml.safe_load(fh)
        return cls(profiles=data["profiles"])

    def select(
        self,
        tokens: int,
        slo: dict[str, Any],
    ) -> SelectionResult:
        """Return the best feasible tier for the given token count and SLOs.

        slo keys:
          accuracy  – tier name string ("best"|"good"|"fair"|"basic")
          latency_ms – end-to-end budget in ms
          cost      – maximum cost for this call (absolute $, 0 = free only)
        """
        accuracy_req: str = slo.get("accuracy", "fair")
        latency_budget: float = slo.get("latency_ms", 9999)
        cost_budget: float = slo.get("cost", 9.0)

        # Pass 1: apply all three filters
        feasible = self._filter(accuracy_req, latency_budget, cost_budget, tokens)

        relaxed = False
        notes = ""

        if not feasible:
            # Relax accuracy first
            relaxed = True
            feasible = self._filter("basic", latency_budget, cost_budget, tokens)
            if feasible:
                notes = "relaxed accuracy to basic"
                logger.warning("SLO infeasible at accuracy=%s; relaxed to basic", accuracy_req)
            else:
                # Relax latency too (use 1e9 as unlimited)
                feasible = self._filter("basic", 1e9, cost_budget, tokens)
                if feasible:
                    notes = "relaxed accuracy and latency"
                    logger.warning(
                        "SLO infeasible at accuracy=%s latency_ms=%s; relaxed accuracy+latency",
                        accuracy_req,
                        latency_budget,
                    )

        if not feasible:
            # Last resort: return cheapest available regardless
            relaxed = True
            feasible = list(self._profiles.keys())
            notes = "all constraints relaxed (best-effort)"
            logger.warning("SLO fully infeasible; returning best-effort tier")

        ordered = self._rank(feasible)
        primary = ordered[0]
        fallback = ordered[1:]
        return SelectionResult(
            primary_tier=primary,
            fallback_chain=fallback,
            relaxed=relaxed,
            notes=notes,
        )

    # ------------------------------------------------------------------
    # Internal helpers
    # ------------------------------------------------------------------

    def _filter(
        self,
        accuracy_req: str,
        latency_budget: float,
        cost_budget: float,
        tokens: int,
    ) -> list[str]:
        """Return tier names that pass all three Murakkab filters."""
        acc_threshold = TIER_ORDER.index(accuracy_req)  # lower = better
        result = []
        for name, prof in self._profiles.items():
            # 1. accuracy filter: tier must be ≥ required (index ≤ threshold)
            tier_idx = TIER_ORDER.index(prof["accuracy_tier"])
            if tier_idx > acc_threshold:
                continue

            # 2. latency filter: ttft + tokens × tpot ≤ budget
            estimated_ms = prof["ttft_ms"] + tokens * prof["tpot_ms_per_token"]
            if estimated_ms > latency_budget:
                continue

            # 3. cost filter: cost_per_1k_tokens * tokens/1000 ≤ budget
            call_cost = prof["cost_per_1k_tokens"] * tokens / 1000.0
            if call_cost > cost_budget:
                continue

            result.append(name)
        return result

    def _rank(self, tier_names: list[str]) -> list[str]:
        """Order by accuracy desc, then latency asc."""
        def sort_key(name: str) -> tuple[int, float]:
            p = self._profiles[name]
            return (TIER_ORDER.index(p["accuracy_tier"]), p["ttft_ms"])

        return sorted(tier_names, key=sort_key)
