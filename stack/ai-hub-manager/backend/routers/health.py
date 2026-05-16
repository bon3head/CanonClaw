"""Health check endpoint — system metrics and container status."""
import psutil
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel


router = APIRouter(prefix="/api/v1/health", tags=["health"])


class ContainerStatus(BaseModel):
    """Container info from docker ps."""
    name: str
    status: str
    mem_mb: float | None = None


class HealthSnapshot(BaseModel):
    """System health snapshot."""
    cpu_pct: float
    ram_used_mb: float
    ram_total_mb: float
    load1: float
    threads: int
    containers: list[ContainerStatus]


@router.get("/snapshot", response_model=HealthSnapshot)
async def health_snapshot() -> HealthSnapshot:
    """Return system health metrics and container status."""
    try:
        # CPU and memory
        cpu_pct = psutil.cpu_percent(interval=0.1)
        mem = psutil.virtual_memory()
        ram_used_mb = mem.used / (1024 * 1024)
        ram_total_mb = mem.total / (1024 * 1024)

        # Load average (1-minute)
        load1, _, _ = psutil.getloadavg()

        # Thread count of the current process
        threads = psutil.Process().num_threads()

        # Container list (degrade gracefully without Docker)
        containers = _get_containers() or []

        return HealthSnapshot(
            cpu_pct=cpu_pct,
            ram_used_mb=ram_used_mb,
            ram_total_mb=ram_total_mb,
            load1=load1,
            threads=threads,
            containers=containers,
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Health check failed: {e}")


def _get_containers() -> list[ContainerStatus] | None:
    """Try to get container status via docker CLI; return None if unavailable."""
    import subprocess
    try:
        # Run docker ps without sudo (assumes user has Docker socket permissions)
        result = subprocess.run(
            ["docker", "ps", "--format", "{{.Names}}|{{.Status}}|{{.MemUsage}}"],
            capture_output=True,
            text=True,
            timeout=2,
        )
        if result.returncode != 0:
            return None

        containers = []
        for line in result.stdout.strip().split("\n"):
            if not line:
                continue
            parts = line.split("|")
            if len(parts) < 2:
                continue
            name, status = parts[0], parts[1]
            mem_str = parts[2] if len(parts) > 2 else None
            mem_mb = _parse_memory_string(mem_str) if mem_str else None
            containers.append(ContainerStatus(name=name, status=status, mem_mb=mem_mb))
        return containers
    except (FileNotFoundError, subprocess.TimeoutExpired, Exception):
        # Docker not installed, not accessible, or timed out
        return None


def _parse_memory_string(mem_str: str) -> float | None:
    """Parse Docker memory string like '45.2MiB / 512MiB' → MiB as float."""
    if not mem_str or "/" not in mem_str:
        return None
    used_str = mem_str.split("/")[0].strip()
    try:
        # Handle 'NNN.NMiB', 'NNNGiB', etc.
        for suffix, multiplier in [("GiB", 1024), ("MiB", 1), ("KiB", 1/1024), ("B", 1/1024/1024)]:
            if used_str.endswith(suffix):
                value = float(used_str[:-len(suffix)].strip())
                return value * multiplier
        # Fallback: assume MiB
        return float(used_str)
    except (ValueError, IndexError):
        return None
