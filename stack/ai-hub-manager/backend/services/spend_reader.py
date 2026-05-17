"""Async reader for LiteLLM spend.

Degrades to an empty dict on any failure so the telemetry stream never crashes
when LiteLLM is down — a hard requirement of the telemetry contract.
"""
import httpx


async def read_spend(settings) -> dict:
    """Fetch LiteLLM spend; return {} on any error (unreachable, non-200, bad body)."""
    url = f"{settings.litellm_url}/spend/logs"
    headers = {"Authorization": f"Bearer {settings.litellm_master_key}"}
    try:
        async with httpx.AsyncClient(timeout=3.0) as client:
            resp = await client.get(url, headers=headers)
        if resp.status_code != 200:
            return {}
        data = resp.json()
    except Exception:
        return {}
    if isinstance(data, dict):
        return data
    if isinstance(data, list):
        return {"logs": data}
    return {}
