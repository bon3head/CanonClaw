"""e2e REST functionality tests — real flows end-to-end through the live hub
backend on :8081 and the real memory-redis / memory-qdrant containers.

Unlike the unit suite (fakeredis / in-memory Qdrant), a failure here is a
genuine integration bug.
"""
import asyncio
import time
import uuid

import pytest


async def _poll(client, rid, *targets, timeout=12.0):
    """Poll GET /runs/{rid} until status is one of targets (background-driven)."""
    deadline = time.monotonic() + timeout
    last = None
    while time.monotonic() < deadline:
        last = (await client.get(f"/api/v1/runs/{rid}")).json()
        if last["status"] in targets:
            return last
        await asyncio.sleep(0.15)
    raise AssertionError(
        f"run {rid}: wanted {targets}, last status {last and last['status']}"
    )


async def _new_run(client, model_tag="qwen2.5-coder:7b", prompt="scan target host"):
    r = await client.post(
        "/api/v1/runs", json={"model_tag": model_tag, "prompt": prompt}
    )
    assert r.status_code == 201, r.text
    return r.json()


# --- full run lifecycle ---------------------------------------------------
async def test_full_run_lifecycle_create_to_done(client):
    run = await _new_run(client, prompt="scan target host alpha")
    assert run["status"] == "queued"
    rid = run["id"]

    # background advance_run drives queued -> generating_payload -> pending_approval
    pending = await _poll(client, rid, "pending_approval", "failed")
    assert pending["status"] == "pending_approval"

    # the generated payload is retrievable and carries the prompt
    pr = await client.get(f"/api/v1/runs/{rid}/payload")
    assert pr.status_code == 200
    assert "scan target host alpha" in pr.json()["payload"]

    # operator approves -> execute_run -> done with a clean exit code
    a = await client.post(
        f"/api/v1/runs/{rid}/approve", json={"approve": True, "operator_id": "op-e2e"}
    )
    assert a.status_code == 200
    done = await _poll(client, rid, "done", "failed")
    assert done["status"] == "done"
    assert done["exit_code"] == 0
    assert done["operator_id"] == "op-e2e"


# --- HITL reject ----------------------------------------------------------
async def test_hitl_reject_fails_the_run(client):
    rid = (await _new_run(client, model_tag="m", prompt="p"))["id"]
    await _poll(client, rid, "pending_approval")

    a = await client.post(
        f"/api/v1/runs/{rid}/approve",
        json={"approve": False, "reason": "operator vetoed exploit"},
    )
    assert a.status_code == 200
    run = a.json()
    assert run["status"] == "failed"
    assert run["error_detail"] == "operator vetoed exploit"
    # a rejection is a human decision — it carries no structured error_type
    assert run["error_type"] in (None, "")


# --- unknown run 404 ------------------------------------------------------
async def test_unknown_run_returns_404(client):
    rid = str(uuid.uuid4())
    assert (await client.get(f"/api/v1/runs/{rid}")).status_code == 404
    assert (await client.get(f"/api/v1/runs/{rid}/payload")).status_code == 404
    approve = await client.post(
        f"/api/v1/runs/{rid}/approve", json={"approve": True}
    )
    assert approve.status_code == 404


# --- 409 illegal transition (approving a non-pending run) -----------------
async def test_approving_a_finished_run_returns_409(client):
    rid = (await _new_run(client, model_tag="m", prompt="p"))["id"]
    await _poll(client, rid, "pending_approval")
    await client.post(f"/api/v1/runs/{rid}/approve", json={"approve": True})
    await _poll(client, rid, "done", "failed")

    # the run is terminal — approving again is an illegal transition
    second = await client.post(f"/api/v1/runs/{rid}/approve", json={"approve": True})
    assert second.status_code == 409


# --- 413 oversized request body -------------------------------------------
async def test_oversized_request_body_returns_413(client):
    big_prompt = "x" * (10 * 1024 * 1024 + 1)
    r = await client.post(
        "/api/v1/runs", json={"model_tag": "m", "prompt": big_prompt}
    )
    assert r.status_code == 413


# --- vram_exceeded error taxonomy -----------------------------------------
async def test_oversized_model_run_fails_with_vram_exceeded(client):
    rid = (await _new_run(client, model_tag="llama3:70b", prompt="p"))["id"]
    await _poll(client, rid, "pending_approval")
    await client.post(f"/api/v1/runs/{rid}/approve", json={"approve": True})
    run = await _poll(client, rid, "failed", "done")
    assert run["status"] == "failed"
    assert run["error_type"] == "vram_exceeded"
    assert run["exit_code"] == 1


# --- engine inventory + hot-swap ------------------------------------------
async def test_engine_models_listed_and_hotswap_records_active(client):
    models = (await client.get("/api/v1/engine/models")).json()["models"]
    assert models and all("tag" in m for m in models)

    state = await client.post(
        "/api/v1/engine/hotswap", json={"model_tag": "qwen2.5-coder:7b"}
    )
    assert state.status_code == 200
    assert state.json()["active_model"] == "qwen2.5-coder:7b"


# --- sequence creation + unknown-run 404 ----------------------------------
async def test_sequence_creation_and_unknown_run_404(client):
    r1 = (await _new_run(client, model_tag="m", prompt="a"))["id"]
    r2 = (await _new_run(client, model_tag="m", prompt="b"))["id"]

    seq = await client.post("/api/v1/sequences", json={"run_ids": [r1, r2]})
    assert seq.status_code == 201
    sid = seq.json()["id"]
    fetched = await client.get(f"/api/v1/sequences/{sid}")
    assert fetched.status_code == 200

    # a sequence referencing a non-existent run is rejected
    bad = await client.post(
        "/api/v1/sequences", json={"run_ids": [str(uuid.uuid4())]}
    )
    assert bad.status_code == 404


# --- memory gateway against the real Qdrant -------------------------------
async def test_memory_nodes_listed_on_real_qdrant(client):
    r = await client.get(
        "/api/v1/memory/nodes", params={"collection": "nexus", "limit": 5}
    )
    assert r.status_code == 200
    assert "nodes" in r.json()


async def test_memory_unknown_collection_returns_404(client):
    r = await client.get(
        "/api/v1/memory/nodes", params={"collection": "no_such_collection_xyz"}
    )
    assert r.status_code == 404


async def test_memory_patch_unknown_node_returns_404(client):
    # non-mutating: the node id does not exist, so no real data is touched
    r = await client.patch(
        f"/api/v1/memory/nodes/{uuid.uuid4()}",
        params={"collection": "nexus"},
        json={"payload": {"e2e_probe": True}},
    )
    assert r.status_code == 404
