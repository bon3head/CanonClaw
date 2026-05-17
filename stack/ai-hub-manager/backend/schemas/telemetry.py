"""Phase 8.2 — telemetry frame schemas."""
from pydantic import BaseModel


class MetricStat(BaseModel):
    """Aggregate of one metric's Redis ring-buffer values."""

    latest: float
    count: int
    mean: float
    max: float


class TelemetryFrame(BaseModel):
    """One telemetry push: timestamp, system health, metrics, and LiteLLM spend."""

    ts: float
    health: dict
    metrics: dict[str, MetricStat]
    spend: dict
