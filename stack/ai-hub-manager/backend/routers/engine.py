"""Phase 8.6 — engine router: static inventory, VRAM state, model hot-swap."""
from fastapi import APIRouter, Depends

from backend.deps import get_redis
from backend.schemas.engine import EngineState, HotSwapRequest, ModelInfo, ModelInventory
from backend.services.engine_state import get_state, hotswap
from backend.services.model_inventory import load_inventory

router = APIRouter(prefix="/api/v1/engine", tags=["engine"])


@router.get("/models", response_model=ModelInventory)
async def list_models() -> ModelInventory:
    """Return the static model inventory (never a live Ollama query)."""
    return ModelInventory(models=[ModelInfo(**m) for m in load_inventory()])


@router.get("/state", response_model=EngineState)
async def engine_state(redis=Depends(get_redis)) -> EngineState:
    """Return the active model and current VRAM allocation."""
    return EngineState(**await get_state(redis))


@router.post("/hotswap", response_model=EngineState)
async def hotswap_model(body: HotSwapRequest, redis=Depends(get_redis)) -> EngineState:
    """Record an arbitrary model tag as the resident model."""
    return EngineState(**await hotswap(redis, body.model_tag))
