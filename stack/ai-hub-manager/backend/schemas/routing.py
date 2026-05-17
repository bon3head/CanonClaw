"""Phase 8.4 — routing config and classification schemas."""
from typing import Literal

from pydantic import BaseModel

AccuracyTier = Literal["best", "good", "fair", "basic"]


class RoutingProfile(BaseModel):
    """One model tier's accuracy / latency / cost / rate-limit characteristics."""

    accuracy_tier: AccuracyTier
    ttft_ms: float
    tpot_ms_per_token: float
    cost_per_1k_tokens: float
    rate_limit_rpm: int = 0


class RoutingConfig(BaseModel):
    """The full routing configuration — a named map of tier profiles."""

    profiles: dict[str, RoutingProfile]


class ClassifyRequest(BaseModel):
    """A message to route through the vendored SLM classifier."""

    message: str


class RouteDecisionOut(BaseModel):
    """The classifier's decision: detected intent, LiteLLM tier, retrieval mode."""

    intent: str
    tier: str
    mode: str
