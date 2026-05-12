"""Ingestion pipeline: walk repo → chunk → embed → upsert into Qdrant."""
import hashlib
import os
import sys
import time
from pathlib import Path

from qdrant_client import QdrantClient
from qdrant_client.models import (
    Distance,
    PointStruct,
    VectorParams,
)

from src.ingest.chunker import Chunker
from src.memory.cache import Cache
from src.memory.lmstudio_embedder import DENSE_DIM as LMSTUDIO_DIM
from src.memory.lmstudio_embedder import LMStudioEmbedder
from src.memory.openrouter_embedder import OpenRouterEmbedder

MAX_RETRIES = 5
RETRY_BASE = 2.0  # seconds

DENSE_DIM = LMSTUDIO_DIM  # 1024 — mxbai-embed-large-v1 via LM Studio
BATCH_SIZE = 8


def _chunk_id(path: str, start_line: int) -> int:
    raw = f"{path}:{start_line}"
    return int(hashlib.sha256(raw.encode()).hexdigest()[:15], 16)


def _embed_with_retry(embedder: OpenRouterEmbedder, texts: list[str]) -> list[list[float]]:
    for attempt in range(MAX_RETRIES):
        try:
            return embedder.embed_batch(texts)
        except Exception as e:
            if attempt == MAX_RETRIES - 1:
                raise
            wait = RETRY_BASE * (2 ** attempt)
            print(f"  [retry {attempt+1}] {e} — waiting {wait:.0f}s", flush=True)
            time.sleep(wait)
    raise RuntimeError("unreachable")


def ensure_collection(client: QdrantClient, collection: str) -> None:
    if not client.collection_exists(collection):
        client.create_collection(
            collection_name=collection,
            vectors_config=VectorParams(size=DENSE_DIM, distance=Distance.COSINE),
        )


def _build_embedder(lmstudio_url: str, api_key: str | None):
    """Prefer local LM Studio; fall back to OpenRouter if unreachable."""
    import httpx
    try:
        r = httpx.get(f"{lmstudio_url.rstrip('/v1').rstrip('/')}/v1/models", timeout=3)
        if r.status_code == 200:
            return LMStudioEmbedder(base_url=lmstudio_url)
    except Exception:
        pass
    if not api_key:
        raise ValueError("LM Studio unreachable and OPENROUTER_API_KEY not set")
    return OpenRouterEmbedder(api_key=api_key)


def ingest(
    repo_root: Path,
    collection: str = "nexus",
    qdrant_url: str = "http://localhost:6333",
    redis_url: str = "redis://localhost:6379",
    api_key: str | None = None,
    lmstudio_url: str = "http://127.0.0.1:1234/v1",
    chunk_lines: int = 60,
    overlap_lines: int = 10,
    batch_size: int = BATCH_SIZE,
    verbose: bool = True,
) -> int:
    """Ingest a repo into Qdrant. Returns total chunks upserted."""
    api_key = api_key or os.environ.get("OPENROUTER_API_KEY")
    embedder = _build_embedder(lmstudio_url, api_key)
    if verbose:
        print(f"Embedder: {type(embedder).__name__}", flush=True)
    qdrant = QdrantClient(url=qdrant_url, timeout=30, check_compatibility=False)
    cache = Cache(redis_url=redis_url)  # emb_ttl=0 → no expiry for ingested chunks
    chunker = Chunker(chunk_lines=chunk_lines, overlap_lines=overlap_lines)

    ensure_collection(qdrant, collection)

    all_chunks = list(chunker.walk_repo(repo_root))
    total = len(all_chunks)
    upserted = 0

    if verbose:
        print(f"Ingesting {total} chunks from {repo_root}", flush=True)

    for i in range(0, total, batch_size):
        batch = all_chunks[i : i + batch_size]
        texts = [c.text for c in batch]

        # check cache first to avoid re-embedding unchanged chunks
        vectors = []
        uncached_idx = []
        uncached_texts = []
        for j, (chunk, text) in enumerate(zip(batch, texts)):
            cached = cache.get_embedding(text)
            if cached is not None:
                dense, _ = cached  # pipeline uses dense only; sparse not applicable here
                vectors.append(dense)
            else:
                vectors.append(None)
                uncached_idx.append(j)
                uncached_texts.append(text)

        if uncached_texts:
            new_vecs = _embed_with_retry(embedder, uncached_texts)
            for j, vec in zip(uncached_idx, new_vecs):
                vectors[j] = vec
                cache.set_embedding(texts[j], vec, {})

        points = [
            PointStruct(
                id=_chunk_id(chunk.path, chunk.start_line),
                vector=vec,
                payload={
                    "text": chunk.text,
                    "path": chunk.path,
                    "start_line": chunk.start_line,
                    "end_line": chunk.end_line,
                    "language": chunk.language,
                },
            )
            for chunk, vec in zip(batch, vectors)
        ]
        qdrant.upsert(collection_name=collection, points=points)
        upserted += len(points)

        if verbose:
            pct = 100 * upserted / total
            print(f"  [{upserted}/{total}] {pct:.0f}%  last: {batch[-1].path}", flush=True)

    if verbose:
        print(f"Done. {upserted} chunks in collection '{collection}'.", flush=True)

    cache.close()
    return upserted


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(description="Ingest a repo into Qdrant memory store")
    parser.add_argument("repo", help="Path to repo root")
    parser.add_argument("--collection", default="nexus")
    parser.add_argument("--qdrant", default="http://localhost:6333")
    parser.add_argument("--redis", default="redis://localhost:6379")
    parser.add_argument("--chunk-lines", type=int, default=60)
    parser.add_argument("--overlap-lines", type=int, default=10)
    parser.add_argument("--batch-size", type=int, default=BATCH_SIZE)
    args = parser.parse_args()

    ingest(
        repo_root=Path(args.repo),
        collection=args.collection,
        qdrant_url=args.qdrant,
        redis_url=args.redis,
        chunk_lines=args.chunk_lines,
        overlap_lines=args.overlap_lines,
        batch_size=args.batch_size,
    )
