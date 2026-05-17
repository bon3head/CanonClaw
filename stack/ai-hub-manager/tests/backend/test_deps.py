"""Tests for backend.deps Settings — pydantic-settings migration."""
from backend.deps import get_settings


def test_settings_loads_without_import_error():
    """Settings must import and instantiate.

    deps.py originally used the removed pydantic.BaseSettings, which raises
    PydanticImportError on pydantic 2.x. This test fails red until the module
    migrates to pydantic_settings.BaseSettings.
    """
    settings = get_settings()
    assert settings is not None


def test_settings_exposes_websocket_buffer_cap():
    """websocket_buffer_cap_mb defaults to 50 — the Redis log ring-buffer budget."""
    settings = get_settings()
    assert settings.websocket_buffer_cap_mb == 50


def test_settings_exposes_router_profiles_path():
    """router_profiles_path locates the routing config YAML."""
    settings = get_settings()
    assert isinstance(settings.router_profiles_path, str)
    assert settings.router_profiles_path
