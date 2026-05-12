"""TDD: Vextra unified vector-DB middleware — adapter pattern + AST query translation."""
import uuid

import pytest

from src.retrieval.vextra_adapter import (
    AdapterRegistry,
    IVextraAdapter,
    QdrantAdapter,
    Query,
    VextraClient,
)

QURL = "http://localhost:6333"


# ---------------------------------------------------------- canonical model --
def test_query_to_ast():
    q = Query(vector=[1.0, 0.0, 0.0, 0.0], must={"lang": "py", "kind": "fn"}, limit=5)
    assert q.to_ast() == {
        "vector": [1.0, 0.0, 0.0, 0.0],
        "limit": 5,
        "must": [{"key": "kind", "match": {"value": "fn"}},
                 {"key": "lang", "match": {"value": "py"}}],
    }


def test_query_to_ast_no_filters():
    assert Query(vector=[1.0], limit=3).to_ast() == {"vector": [1.0], "limit": 3, "must": []}


# ------------------------------------------------------------- registry ------
class _FakeAdapter(IVextraAdapter):
    def __init__(self, **kwargs):
        self.calls = []
        self.kwargs = kwargs

    def create_collection(self, name, dim):
        self.calls.append(("create", name, dim))

    def upsert(self, name, points):
        self.calls.append(("upsert", name, len(points)))

    def search(self, name, vector, limit):
        self.calls.append(("search", name, limit))
        return [{"id": "x", "score": 1.0}]

    def delete_collection(self, name):
        self.calls.append(("delete", name))

    def translate(self, ast):
        return ("FAKE_FILTER", ast["must"])


def test_adapter_registry_register_and_get():
    reg = AdapterRegistry()
    reg.register("fake", _FakeAdapter)
    assert reg.get("fake") is _FakeAdapter
    with pytest.raises(KeyError):
        reg.get("nope")


def test_vextra_client_connect_injects_adapter_and_delegates():
    reg = AdapterRegistry()
    reg.register("fake", _FakeAdapter)
    client = VextraClient(registry=reg)
    client.connect({"provider": "fake", "url": "ignored"})
    assert isinstance(client._adapter, _FakeAdapter)
    client.create_collection("c", 4)
    client.upsert("c", [{"id": 1, "vector": [1, 0, 0, 0]}])
    res = client.search(Query(vector=[1, 0, 0, 0], limit=2), collection="c")
    assert res == [{"id": "x", "score": 1.0}]
    assert ("create", "c", 4) in client._adapter.calls
    assert ("search", "c", 2) in client._adapter.calls


def test_vextra_client_requires_connect_first():
    with pytest.raises(RuntimeError):
        VextraClient().create_collection("c", 4)


# ------------------------------------------------------ QdrantAdapter --------
def test_qdrant_adapter_translate_builds_filter():
    from qdrant_client import models

    ad = QdrantAdapter(url=QURL)
    flt = ad.translate({"must": [{"key": "lang", "match": {"value": "py"}}]})
    assert isinstance(flt, models.Filter)
    assert flt.must[0].key == "lang"
    assert flt.must[0].match.value == "py"


def test_qdrant_adapter_roundtrip_against_real_qdrant():
    name = f"test_vextra_{uuid.uuid4().hex[:8]}"
    ad = QdrantAdapter(url=QURL)
    try:
        ad.create_collection(name, dim=4)
        ad.upsert(name, [{"id": 1, "vector": [1.0, 0.0, 0.0, 0.0], "payload": {"lang": "py"}},
                         {"id": 2, "vector": [0.0, 1.0, 0.0, 0.0], "payload": {"lang": "ts"}}])
        hits = ad.search(name, [1.0, 0.0, 0.0, 0.0], limit=1)
        assert hits and hits[0]["id"] == 1
    finally:
        ad.delete_collection(name)
