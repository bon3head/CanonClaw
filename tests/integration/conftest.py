"""Pytest config for cross-process integration tests.

Forces pytest-asyncio into auto mode so async tests + async fixtures
"just work" without explicit decoration. This conftest is scoped to
tests/integration/ so it doesn't affect any sibling test trees.
"""


def pytest_configure(config) -> None:
    config.option.asyncio_mode = "auto"
