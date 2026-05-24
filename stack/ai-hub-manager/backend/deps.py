"""Dependencies — env settings, cached async clients."""
from collections.abc import AsyncIterator
from functools import lru_cache

import redis.asyncio as redis_asyncio
from pydantic_settings import BaseSettings, SettingsConfigDict
from qdrant_client import QdrantClient

from backend.services.ash_bridge import AshBridgeClient


class Settings(BaseSettings):
    """Hub Manager environment configuration.

    pydantic-settings reads each field from the matching uppercase env var
    (e.g. ``litellm_url`` <- ``LITELLM_URL``) and falls back to the literal
    default below. Extra keys in a loaded .env file are ignored.
    """

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # Service endpoints
    litellm_url: str = "http://localhost:4000"
    litellm_master_key: str = "sk-local-master-key"
    qdrant_url: str = "http://localhost:6333"
    redis_url: str = "redis://localhost:6379"
    environment: str = "development"

    # Hub Manager runtime tunables
    websocket_buffer_cap_mb: int = 50
    router_profiles_path: str = "router_profiles.yaml"


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Get cached settings instance."""
    return Settings()


@lru_cache(maxsize=1)
def get_redis() -> redis_asyncio.Redis:
    """FastAPI dependency: a shared async Redis client.

    Cached so every consumer reuses one connection pool. Tests override this
    via ``app.dependency_overrides[get_redis]`` to inject fakeredis.
    """
    return redis_asyncio.from_url(get_settings().redis_url, decode_responses=True)


@lru_cache(maxsize=1)
def get_qdrant() -> QdrantClient:
    """FastAPI dependency: a shared Qdrant client.

    Tests override this via ``app.dependency_overrides[get_qdrant]`` to inject
    an in-memory ``QdrantClient(":memory:")``.
    """
    return QdrantClient(url=get_settings().qdrant_url)


def get_routing_path() -> str:
    """FastAPI dependency: filesystem path to the routing-profiles YAML.

    Tests override this via ``app.dependency_overrides[get_routing_path]`` to
    point at a temporary file.
    """
    return get_settings().router_profiles_path


async def get_ash_bridge_client() -> AsyncIterator[AshBridgeClient]:
    """FastAPI dependency: a per-request AshBridgeClient.

    Yield-based so FastAPI calls ``client.close()`` after the response is
    sent, deterministically releasing the httpx connection pool instead of
    leaving it to GC. Tests can still override with a plain return-style
    callable via ``app.dependency_overrides[get_ash_bridge_client]``.
    """
    client = AshBridgeClient()
    try:
        yield client
    finally:
        await client.close()
