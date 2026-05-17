"""Phase 8.3 — memory router: list and patch Qdrant nodes."""
from fastapi import APIRouter, Depends, HTTPException

from backend.deps import get_qdrant
from backend.schemas.memory import MemoryNode, MemoryNodeList, MemoryNodePatch
from backend.services.qdrant_gateway import (
    collection_exists,
    get_node,
    list_nodes,
    patch_node,
)

router = APIRouter(prefix="/api/v1/memory", tags=["memory"])


@router.get("/nodes", response_model=MemoryNodeList)
async def list_memory_nodes(
    collection: str,
    limit: int = 20,
    offset: str | None = None,
    client=Depends(get_qdrant),
) -> MemoryNodeList:
    """List points in a Qdrant collection with limit/offset pagination."""
    if not await collection_exists(client, collection):
        raise HTTPException(status_code=404, detail=f"Unknown collection: {collection}")
    nodes, next_offset = await list_nodes(client, collection, limit, offset)
    return MemoryNodeList(nodes=nodes, next_offset=next_offset)


@router.patch("/nodes/{point_id}", response_model=MemoryNode)
async def patch_memory_node(
    point_id: str,
    patch: MemoryNodePatch,
    collection: str,
    client=Depends(get_qdrant),
) -> MemoryNode:
    """Merge new payload fields into an existing node."""
    if not await collection_exists(client, collection):
        raise HTTPException(status_code=404, detail=f"Unknown collection: {collection}")
    if await get_node(client, collection, point_id) is None:
        raise HTTPException(status_code=404, detail=f"Unknown node: {point_id}")
    await patch_node(client, collection, point_id, patch.payload)
    updated = await get_node(client, collection, point_id)
    return MemoryNode(**updated)
