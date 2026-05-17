"""Phase 8.6 — sequence router: create and fetch ordered run chains."""
from fastapi import APIRouter, Depends, HTTPException

from backend.deps import get_redis
from backend.schemas.sequence import Sequence, SequenceCreate
from backend.services.run_state import get_run
from backend.services.sequences import create_sequence, get_sequence

router = APIRouter(prefix="/api/v1/sequences", tags=["sequence"])


@router.post("", status_code=201, response_model=Sequence)
async def create_run_sequence(body: SequenceCreate, redis=Depends(get_redis)) -> Sequence:
    """Create a sequence. Every referenced run must already exist (else 404)."""
    for rid in body.run_ids:
        if await get_run(redis, rid) is None:
            raise HTTPException(status_code=404, detail=f"Unknown run: {rid}")
    return Sequence(**await create_sequence(redis, body.run_ids))


@router.get("/{sid}", response_model=Sequence)
async def get_run_sequence(sid: str, redis=Depends(get_redis)) -> Sequence:
    """Fetch a sequence by id."""
    seq = await get_sequence(redis, sid)
    if seq is None:
        raise HTTPException(status_code=404, detail=f"Unknown sequence: {sid}")
    return Sequence(**seq)
