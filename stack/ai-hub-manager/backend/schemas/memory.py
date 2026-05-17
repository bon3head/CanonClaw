"""Phase 8.3 — memory node schemas."""
from pydantic import BaseModel


class MemoryNode(BaseModel):
    """One Qdrant point exposed through the memory router."""

    id: str | int
    collection: str
    payload: dict
    vector_present: bool


class MemoryNodeList(BaseModel):
    """A page of memory nodes plus the offset to fetch the next page."""

    nodes: list[MemoryNode]
    next_offset: str | int | None = None


class MemoryNodePatch(BaseModel):
    """Payload-merge patch for a memory node."""

    payload: dict
