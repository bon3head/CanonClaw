"""Phase 8.4 — routing router: profile config CRUD + SLM classification."""
from fastapi import APIRouter, Depends

from backend.deps import get_routing_path
from backend.schemas.routing import ClassifyRequest, RouteDecisionOut, RoutingConfig
from backend.services.routing_config import load_profiles, save_profiles
from backend.vendor.memory_stack.router.slm_classifier import SLMRouter

router = APIRouter(prefix="/api/v1/routing", tags=["routing"])

# The vendored classifier is stateless and rule-based — one shared instance.
_classifier = SLMRouter()


@router.get("/config", response_model=RoutingConfig)
async def get_routing_config(path: str = Depends(get_routing_path)) -> RoutingConfig:
    """Return the current routing profiles."""
    return RoutingConfig(profiles=load_profiles(path))


@router.put("/config", response_model=RoutingConfig)
async def put_routing_config(
    config: RoutingConfig, path: str = Depends(get_routing_path)
) -> RoutingConfig:
    """Validate (via the RoutingConfig schema) and persist routing profiles.

    An invalid ``accuracy_tier`` is rejected by Pydantic with HTTP 422 before
    this body runs.
    """
    save_profiles(
        path, {name: prof.model_dump() for name, prof in config.profiles.items()}
    )
    return RoutingConfig(profiles=load_profiles(path))


@router.post("/classify", response_model=RouteDecisionOut)
async def classify_message(req: ClassifyRequest) -> RouteDecisionOut:
    """Classify a message into a LiteLLM tier + retrieval mode."""
    decision = _classifier.classify(req.message)
    return RouteDecisionOut(
        intent=decision.intent, tier=decision.tier, mode=decision.mode
    )
