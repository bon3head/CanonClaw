"""Tests that Qdrant and Redis services are reachable and healthy."""
from qdrant_client import QdrantClient
import redis


def test_qdrant_is_healthy():
    client = QdrantClient(url="http://localhost:6333", timeout=5)
    info = client.get_collections()
    assert info is not None


def test_redis_is_healthy():
    client = redis.from_url("redis://localhost:6379", decode_responses=True)
    assert client.ping() is True
    client.close()
