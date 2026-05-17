"""Load the static model inventory.

The inventory is a static YAML file (``model_inventory.yaml`` at the project
root) — the Hub Manager never queries Ollama live for it. This keeps inventory
edits a config change, not a code change.
"""
import pathlib

import yaml

# model_inventory.py -> services -> backend -> ai-hub-manager/
_DEFAULT_PATH = pathlib.Path(__file__).resolve().parents[2] / "model_inventory.yaml"


def load_inventory(path: str | None = None) -> list[dict]:
    """Return the list of model entries from the inventory YAML ([] if absent)."""
    p = pathlib.Path(path) if path else _DEFAULT_PATH
    if not p.exists():
        return []
    data = yaml.safe_load(p.read_text()) or {}
    return data.get("models", [])


def find_model(tag: str, path: str | None = None) -> dict | None:
    """Return the inventory entry for ``tag``, or ``None`` if not catalogued."""
    return next((m for m in load_inventory(path) if m.get("tag") == tag), None)
