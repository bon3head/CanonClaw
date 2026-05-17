"""Direct Qdrant access for the memory router.

The Hub Manager talks to Qdrant over the qdrant-client API rather than
importing memory-stack's tiered stores — those pull in torch and would break
the 512MB container cap.

The qdrant-client API is synchronous and makes blocking network calls, so each
function offloads its call to a worker thread via ``run_in_executor``. The
event loop is never blocked on Qdrant I/O, and callers ``await`` these
coroutines exactly as they would a native async client.
"""
import asyncio
from functools import partial

from qdrant_client import QdrantClient


async def _offload(fn, *args, **kwargs):
    """Run a blocking qdrant-client call in the default thread pool."""
    loop = asyncio.get_running_loop()
    return await loop.run_in_executor(None, partial(fn, *args, **kwargs))


def _to_node(point, collection: str) -> dict:
    """Convert a qdrant Record/point into a MemoryNode-shaped dict."""
    return {
        "id": point.id,
        "collection": collection,
        "payload": point.payload or {},
        "vector_present": point.vector is not None,
    }


async def collection_exists(client: QdrantClient, collection: str) -> bool:
    """True if the named collection exists."""
    return await _offload(client.collection_exists, collection)


async def list_nodes(client: QdrantClient, collection: str, limit: int, offset):
    """Scroll a page of points; return ``(nodes, next_offset)``."""
    points, next_offset = await _offload(
        client.scroll,
        collection_name=collection,
        limit=limit,
        offset=offset,
        with_payload=True,
        with_vectors=True,
    )
    return [_to_node(p, collection) for p in points], next_offset


async def get_node(client: QdrantClient, collection: str, point_id: str) -> dict | None:
    """Fetch a single point, or None if it does not exist."""
    records = await _offload(
        client.retrieve,
        collection_name=collection,
        ids=[point_id],
        with_payload=True,
        with_vectors=True,
    )
    if not records:
        return None
    return _to_node(records[0], collection)


async def patch_node(client: QdrantClient, collection: str, point_id: str, payload: dict) -> None:
    """Merge payload keys into an existing point (Qdrant set_payload merges)."""
    await _offload(
        client.set_payload,
        collection_name=collection,
        payload=payload,
        points=[point_id],
    )
