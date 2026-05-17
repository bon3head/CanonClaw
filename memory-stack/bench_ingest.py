"""
Benchmark: ingestion speed across all collections.
Re-ingests using cached embeddings (Redis) to isolate Qdrant upsert throughput,
then flushes cache and re-ingests cold to measure full embed+upsert pipeline.
"""
import os
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
from qdrant_client import QdrantClient
from src.ingest.pipeline import ingest
from src.memory.cache import Cache

API_KEY = os.environ["OPENROUTER_API_KEY"]
REDIS_URL = "redis://localhost:6379"

TARGETS = [
    ("nexus",       "/var/home/justin/PROJECTS/Nexus/Nexus(1)/Nexus"),
    ("sidequests",  "/var/home/justin/PROJECTS/SideQuests-dev-new"),
    ("hackathon26", "/var/home/justin/PROJECTS/Hackathon26-dev"),
    ("mindwave",    "/var/home/justin/PROJECTS/MindwaveRadioLive-dev"),
    ("ai_files",    "/var/home/justin/Documents/Misc_Docs/AI_Files"),
    ("claude_cfg",  "/var/home/justin/.claude"),
]

def hr(label=""):
    w = 64
    if label:
        pad = (w - len(label) - 2) // 2
        print(f"{'─'*pad} {label} {'─'*(w-pad-len(label)-2)}")
    else:
        print("─" * w)

def run_one(name, path, label):
    t0 = time.perf_counter()
    count = ingest(
        repo_root=Path(path),
        collection=name,
        api_key=API_KEY,
        batch_size=16,
        verbose=False,
    )
    elapsed = time.perf_counter() - t0
    return name, count, elapsed

def bench_pass(label, flush_cache=False):
    hr(label)
    if flush_cache:
        cache = Cache(redis_url=REDIS_URL)
        cache.flush()
        cache.close()
        print("  (embedding cache flushed)\n")

    results = {}
    t_total = time.perf_counter()
    with ThreadPoolExecutor(max_workers=6) as pool:
        futures = {pool.submit(run_one, name, path, label): name for name, path in TARGETS}
        for future in as_completed(futures):
            name, count, elapsed = future.result()
            results[name] = (count, elapsed)
            rate = count / elapsed
            print(f"  {name:<15}  {count:>5} chunks  {elapsed:5.1f}s  ({rate:.0f} chunks/s)")

    wall = time.perf_counter() - t_total
    total_chunks = sum(r[0] for r in results.values())
    print(f"\n  Wall time (parallel): {wall:.1f}s   Total chunks: {total_chunks:,}   Overall rate: {total_chunks/wall:.0f} chunks/s\n")
    return results, wall

def main():
    qdrant = QdrantClient(url="http://localhost:6333", check_compatibility=False)
    cols = {c.name for c in qdrant.get_collections().collections}
    total_existing = sum(qdrant.get_collection(c).points_count for c in cols)

    print(f"\n{'═'*64}")
    print(f"  Ingestion speed benchmark — {len(TARGETS)} collections")
    print(f"  Existing Qdrant points: {total_existing:,}")
    print(f"{'═'*64}\n")

    # Pass 1: warm cache (embeddings already in Redis from prior ingest)
    warm_results, warm_wall = bench_pass("PASS 1 — WARM CACHE  (Redis hits + Qdrant upsert)")

    # Pass 2: cold cache (must re-embed everything via API)
    cold_results, cold_wall = bench_pass("PASS 2 — COLD CACHE  (embed via API + Qdrant upsert)", flush_cache=True)

    hr("SUMMARY")
    print(f"  {'Collection':<15}  {'Chunks':>6}  {'Warm':>7}  {'Cold':>7}  {'Speedup':>8}")
    print(f"  {'─'*15}  {'─'*6}  {'─'*7}  {'─'*7}  {'─'*8}")
    for name, _ in TARGETS:
        wc, wt = warm_results[name]
        cc, ct = cold_results[name]
        print(f"  {name:<15}  {wc:>6,}  {wt:>6.1f}s  {ct:>6.1f}s  {ct/wt:>7.1f}×")
    print(f"\n  Parallel wall time  —  warm: {warm_wall:.1f}s   cold: {cold_wall:.1f}s")
    print(f"  Embedding cache speedup: {cold_wall/warm_wall:.1f}×\n")

if __name__ == "__main__":
    main()
