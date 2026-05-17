import pytest
from qdrant_client import QdrantClient
import redis

QDRANT_URL = "http://localhost:6333"
REDIS_URL = "redis://localhost:6379"
TEST_COLLECTION = "test_memory"


@pytest.fixture(scope="session")
def qdrant():
    client = QdrantClient(url=QDRANT_URL, timeout=10)
    yield client
    # cleanup test collection after session
    try:
        client.delete_collection(TEST_COLLECTION)
    except Exception:
        pass


@pytest.fixture(scope="session")
def redis_client():
    client = redis.from_url(REDIS_URL, decode_responses=True)
    yield client
    client.flushdb()
    client.close()
