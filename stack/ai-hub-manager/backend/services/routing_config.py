"""Load and persist the routing-profiles YAML.

Routing configuration is always YAML-serializable and lives in a file — never
hardcoded in application logic — so it can be edited without a code change.
"""
import pathlib

import yaml


def load_profiles(path: str) -> dict:
    """Return the ``profiles`` mapping from the YAML file ({} if it is absent)."""
    p = pathlib.Path(path)
    if not p.exists():
        return {}
    data = yaml.safe_load(p.read_text()) or {}
    return data.get("profiles", {})


def save_profiles(path: str, profiles: dict) -> None:
    """Write the ``profiles`` mapping back to the YAML file atomically.

    The YAML is written to a sibling temp file and then ``replace``-d into
    place — an os-level atomic rename — so a reader (or a crash) never sees a
    half-written config.
    """
    p = pathlib.Path(path)
    tmp = p.with_suffix(p.suffix + ".tmp")
    tmp.write_text(yaml.safe_dump({"profiles": profiles}, sort_keys=True))
    tmp.replace(p)
