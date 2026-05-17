"""Shared system-health collection.

Used by both the REST health router and the WebSocket telemetry stream so the
two surfaces always report identical metrics.
"""
import subprocess

import psutil


def collect_snapshot() -> dict:
    """Return a system-health snapshot as a plain JSON-serializable dict."""
    mem = psutil.virtual_memory()
    load1, _, _ = psutil.getloadavg()
    return {
        "cpu_pct": psutil.cpu_percent(interval=0.1),
        "ram_used_mb": mem.used / (1024 * 1024),
        "ram_total_mb": mem.total / (1024 * 1024),
        "load1": load1,
        "threads": psutil.Process().num_threads(),
        "containers": get_containers(),
    }


def get_containers() -> list[dict]:
    """Container status via the docker CLI; empty list if Docker is unavailable."""
    try:
        result = subprocess.run(
            ["docker", "ps", "--format", "{{.Names}}|{{.Status}}|{{.MemUsage}}"],
            capture_output=True,
            text=True,
            timeout=2,
        )
    except (FileNotFoundError, subprocess.TimeoutExpired, OSError):
        # Docker not installed, not on PATH, not accessible, or timed out.
        return []
    if result.returncode != 0:
        return []

    containers: list[dict] = []
    for line in result.stdout.strip().split("\n"):
        if not line:
            continue
        parts = line.split("|")
        if len(parts) < 2:
            continue
        mem_mb = _parse_memory_string(parts[2]) if len(parts) > 2 else None
        containers.append({"name": parts[0], "status": parts[1], "mem_mb": mem_mb})
    return containers


def _parse_memory_string(mem_str: str) -> float | None:
    """Parse a Docker memory string like '45.2MiB / 512MiB' into MiB as a float."""
    if not mem_str or "/" not in mem_str:
        return None
    used_str = mem_str.split("/")[0].strip()
    try:
        for suffix, multiplier in [
            ("GiB", 1024),
            ("MiB", 1),
            ("KiB", 1 / 1024),
            ("B", 1 / 1024 / 1024),
        ]:
            if used_str.endswith(suffix):
                return float(used_str[: -len(suffix)].strip()) * multiplier
        return float(used_str)
    except (ValueError, IndexError):
        return None
