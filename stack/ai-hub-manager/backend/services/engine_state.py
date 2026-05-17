"""Engine hardware state — which model is resident and how much VRAM it holds.

State lives in a single Redis hash ``engine:state``. Hot-swapping is recorded
here only; the Hub Manager never drives the Ollama/vLLM daemon directly.
"""
from backend.services.model_inventory import find_model

VRAM_TOTAL_GB = 8.0

_KEY = "engine:state"


async def get_state(redis) -> dict:
    """Return the current engine state, with defaults if nothing is set yet."""
    data = await redis.hgetall(_KEY)
    return {
        "active_model": data.get("active_model") or None,
        "vram_total_gb": VRAM_TOTAL_GB,
        "vram_used_gb": float(data.get("vram_used_gb", 0.0) or 0.0),
    }


async def hotswap(redis, model_tag: str) -> dict:
    """Record ``model_tag`` as the resident model and update VRAM allocation.

    ``model_tag`` is an arbitrary string. If it is catalogued in the static
    inventory its ``vram_gb`` is used; otherwise allocation is reported as 0.
    """
    entry = find_model(model_tag)
    vram_used = float(entry["vram_gb"]) if entry else 0.0
    await redis.hset(_KEY, mapping={"active_model": model_tag, "vram_used_gb": vram_used})
    return await get_state(redis)
