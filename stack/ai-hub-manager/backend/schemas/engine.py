"""Phase 8.6 — engine schemas: static model inventory + VRAM state + hot-swap."""
from pydantic import BaseModel, ConfigDict


class ModelInfo(BaseModel):
    """One entry in the static model inventory."""

    tag: str
    tier: str
    provider: str
    vram_gb: float


class ModelInventory(BaseModel):
    """The full static inventory — never sourced from a live Ollama query."""

    models: list[ModelInfo]


class EngineState(BaseModel):
    """Current hardware state: which model is resident and VRAM allocation."""

    active_model: str | None = None
    vram_total_gb: float = 8.0
    vram_used_gb: float = 0.0


class HotSwapRequest(BaseModel):
    """Request to make a model resident. ``model_tag`` is an arbitrary string —
    the local inventory mutates, so no rigid enum is imposed."""

    model_config = ConfigDict(protected_namespaces=())

    model_tag: str
