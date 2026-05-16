"""Dependencies — env settings, cached async clients."""
import os
from functools import lru_cache
from pydantic import BaseSettings


class Settings(BaseSettings):
    """Hub Manager environment configuration."""

    litellm_url: str = os.environ.get("LITELLM_URL", "http://localhost:4000")
    litellm_master_key: str = os.environ.get("LITELLM_MASTER_KEY", "sk-local-master-key")
    qdrant_url: str = os.environ.get("QDRANT_URL", "http://localhost:6333")
    redis_url: str = os.environ.get("REDIS_URL", "redis://localhost:6379")
    environment: str = os.environ.get("ENVIRONMENT", "development")

    class Config:
        env_file = ".env"


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Get cached settings instance."""
    return Settings()


# Cached async clients are injected via FastAPI dependency injection
# (see routers for usage examples)
