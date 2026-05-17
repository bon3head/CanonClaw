"""
Demo: AI agent recall speed — cold embed vs warm cache vs repeated query.

Simulates what an agent experiences when it first indexes a codebase and then
makes repeated semantic queries against the memory store.
"""
import os
import time
from qdrant_client import QdrantClient
from src.memory.openrouter_embedder import OpenRouterEmbedder
from src.memory.cache import Cache

API_KEY = os.environ["OPENROUTER_API_KEY"]
COLLECTION = "nexus"

QUERIES = [
    "workflow run authentication middleware",
    "database schema users table drizzle",
    "run approval rejection cancel endpoint",
    "audit log event tracking",
    "SSE streaming run events frontend",
]

def hr(label=""):
    w = 60
    if label:
        pad = (w - len(label) - 2) // 2
        print(f"{'─'*pad} {label} {'─'*(w-pad-len(label)-2)}")
    else:
        print("─" * w)

def search(qdrant, vec, limit=4):
    return qdrant.query_points(collection_name=COLLECTION, query=vec, limit=limit).points

def main():
    qdrant = QdrantClient(url="http://localhost:6333", check_compatibility=False)
    embedder = OpenRouterEmbedder(api_key=API_KEY)
    cache = Cache(redis_url="redis://localhost:6379", emb_ttl=3600)

    info = qdrant.get_collection(COLLECTION)
    print(f"\n{'═'*60}")
    print(f"  Nexus codebase memory — {info.points_count:,} chunks indexed")
    print(f"  Model: nvidia/llama-nemotron-embed-vl-1b-v2:free (2048-dim)")
    print(f"{'═'*60}\n")

    # ── PASS 1: cold (no cache) ───────────────────────────────────────────
    hr("PASS 1 — COLD  (embed via API + Qdrant)")
    cold_times = []
    for q in QUERIES:
        cache._r.delete(cache._emb_key(q))  # force cache miss
        t0 = time.perf_counter()
        vec = embedder.embed(q)
        results = search(qdrant, vec)
        elapsed = (time.perf_counter() - t0) * 1000
        cold_times.append(elapsed)
        cache.set_embedding(q, vec)  # prime cache for pass 2
        top = results[0] if results else None
        hit = f"{top.payload['path']}:{top.payload['start_line']}" if top else "—"
        print(f"  {elapsed:6.0f} ms  │  {q[:35]:<35}  →  {hit}")

    print(f"\n  avg cold: {sum(cold_times)/len(cold_times):.0f} ms\n")

    # ── PASS 2: warm (embedding from Redis, Qdrant search) ───────────────
    hr("PASS 2 — WARM  (Redis cache + Qdrant)")
    warm_times = []
    for q in QUERIES:
        t0 = time.perf_counter()
        vec = cache.get_embedding(q)          # μs Redis hit
        results = search(qdrant, vec)
        elapsed = (time.perf_counter() - t0) * 1000
        warm_times.append(elapsed)
        top = results[0] if results else None
        hit = f"{top.payload['path']}:{top.payload['start_line']}" if top else "—"
        print(f"  {elapsed:6.1f} ms  │  {q[:35]:<35}  →  {hit}")

    print(f"\n  avg warm: {sum(warm_times)/len(warm_times):.1f} ms\n")

    # ── summary ───────────────────────────────────────────────────────────
    hr("SUMMARY")
    speedup = sum(cold_times) / sum(warm_times)
    print(f"  Cold (API embed + Qdrant):   {sum(cold_times)/len(cold_times):6.0f} ms avg")
    print(f"  Warm (Redis cache + Qdrant): {sum(warm_times)/len(warm_times):6.1f} ms avg")
    print(f"  Cache speedup:               {speedup:.0f}×")
    print(f"\n  Agent sees sub-10ms recall after first query — Redis is the key.\n")

    cache.close()

if __name__ == "__main__":
    main()
