"""
pipe-fixed.py — Antonio Stack semantic router for Open WebUI pipelines.

Classifies the selected manifold sub-model into a retrieval mode, fetches context
from Qdrant + SearXNG in parallel, injects into messages, then forwards to the
correct LiteLLM tier.

pipe() is synchronous. The pipelines server already runs it in a worker thread, so
ThreadPoolExecutor here gives real parallelism for the retrieval stage without
blocking the main async loop.
"""
import os
from concurrent.futures import ThreadPoolExecutor
from typing import Generator, Iterator, List, Union

import requests
from pydantic import BaseModel

# ── Service endpoint defaults (overridable via container env or Valves UI) ──
_QDRANT_URL   = os.getenv("QDRANT_URL",         "http://memory-qdrant:6333")
_LITELLM_URL  = os.getenv("LITELLM_URL",        "http://stack-litellm:4000/v1")
_LITELLM_KEY  = os.getenv("LITELLM_MASTER_KEY", "sk-local-master-key")
_SEARXNG_URL  = os.getenv("SEARXNG_URL",        "http://host.docker.internal:8888/search")
_EMBED_MODEL  = os.getenv("EMBED_MODEL",        "mxbai-embed")
_COLLECTION   = os.getenv("QDRANT_COLLECTION",  "nexus")

# ── Allowlist of fields LiteLLM's /chat/completions accepts ─────────────────
# Using an allowlist instead of a blocklist prevents Open WebUI-specific keys
# (metadata, session_id, features, tool_ids, variables, id, etc.) from reaching
# LiteLLM and causing 400 errors that bubble up as pipeline 500s.
_LITELLM_ALLOWED_KEYS = {
    "messages", "model", "stream", "temperature", "max_tokens", "top_p",
    "frequency_penalty", "presence_penalty", "stop", "n", "logit_bias",
    "user", "tools", "tool_choice", "response_format", "seed",
    "max_completion_tokens",
}

# ── MODE_CONFIG: retrieval limits per tier ───────────────────────────────────
MODE_CONFIG = {
    "fast":       {"web": 5,   "qdrant": 10},
    "auto":       {"web": 10,  "qdrant": 15},
    "expert":     {"web": 100, "qdrant": 25},
    "heavy":      {"web": 250, "qdrant": 30},
    "code_heavy": {"web": 250, "qdrant": 30},
}

# ── Manifold sub-id → LiteLLM tier + retrieval mode ─────────────────────────
# The pipelines server strips the pipeline prefix before calling pipe(), so
# model_id here is the raw sub-id e.g. "expert", "fast", not "pipe-fixed.expert".
_MANIFOLD_MAP = {
    "fast":       {"tier": "Fast",       "mode": "fast"},
    "expert":     {"tier": "Expert",     "mode": "expert"},
    "heavy":      {"tier": "Heavy",      "mode": "heavy"},
    "code-heavy": {"tier": "Code-Heavy", "mode": "code_heavy"},
}


def _embed(text: str, valves) -> list | None:
    """Returns 1024-dim vector or None if the embedding service is unreachable."""
    try:
        r = requests.post(
            f"{valves.litellm_url}/embeddings",
            headers={"Authorization": f"Bearer {valves.litellm_master_key}"},
            json={"model": valves.embed_model, "input": text},
            timeout=15,
        )
        r.raise_for_status()
        return r.json()["data"][0]["embedding"]
    except Exception as exc:
        print(f"[pipe-fixed] embed failed (skipping Qdrant): {exc}", flush=True)
        return None


def _qdrant_search(query_vec: list | None, top_k: int, valves) -> list:
    if query_vec is None:
        return []
    try:
        r = requests.post(
            f"{valves.qdrant_url}/collections/{valves.qdrant_collection}/points/search",
            json={"vector": query_vec, "limit": top_k, "with_payload": True},
            timeout=30,
        )
        r.raise_for_status()
        return [p["payload"].get("text", "") for p in r.json()["result"]]
    except Exception as exc:
        print(f"[pipe-fixed] Qdrant search failed: {exc}", flush=True)
        return []


def _web_search(query: str, count: int, valves) -> list:
    try:
        r = requests.get(
            valves.searxng_url,
            params={"q": query, "format": "json", "count": count},
            timeout=30,
        )
        r.raise_for_status()
        return [
            f"{res['title']}: {res.get('content', '')}"
            for res in r.json().get("results", [])[:count]
        ]
    except Exception as exc:
        print(f"[pipe-fixed] web search failed (non-fatal): {exc}", flush=True)
        return []


class Pipeline:
    """Semantic router — retrieve → inject → forward to LiteLLM tier.

    type=manifold exposes four selectable models in Open WebUI's model picker:
    'Router: Fast', 'Router: Expert', 'Router: Heavy', 'Router: Code-Heavy'.
    """

    class Valves(BaseModel):
        qdrant_url:          str = _QDRANT_URL
        qdrant_collection:   str = _COLLECTION
        litellm_url:         str = _LITELLM_URL
        litellm_master_key:  str = _LITELLM_KEY
        searxng_url:         str = _SEARXNG_URL
        embed_model:         str = _EMBED_MODEL

    def __init__(self):
        self.name        = "Router: "
        self.type        = "manifold"
        self.id          = "semantic_router"
        self.description = "Parallel Qdrant + web retrieval with mode-aware LiteLLM tier routing"
        self.valves      = self.Valves()
        self.pipelines   = [
            {"id": "fast",       "name": "Fast"},
            {"id": "expert",     "name": "Expert"},
            {"id": "heavy",      "name": "Heavy"},
            {"id": "code-heavy", "name": "Code-Heavy"},
        ]

    async def on_startup(self):
        print(f"[pipe-fixed] started — Qdrant: {self.valves.qdrant_url}", flush=True)

    async def on_shutdown(self):
        pass

    def pipe(
        self,
        user_message: str,
        model_id: str,
        messages: List[dict],
        body: dict,
    ) -> Union[str, Generator, Iterator]:

        # model_id is the raw sub-id e.g. "expert" (prefix already stripped)
        rule = _MANIFOLD_MAP.get(model_id, {"tier": "Expert", "mode": "expert"})
        cfg  = MODE_CONFIG[rule["mode"]]
        v    = self.valves

        # ── 1. Embed + web search in parallel; Qdrant needs the vector first ─
        with ThreadPoolExecutor(max_workers=2) as pool:
            embed_fut = pool.submit(_embed, user_message, v)
            web_fut   = pool.submit(_web_search, user_message, cfg["web"], v)
            query_vec  = embed_fut.result()
            web_results = web_fut.result()

        qdrant_results = _qdrant_search(query_vec, cfg["qdrant"], v)

        # ── 2. Build context injection ────────────────────────────────────────
        context_parts = []
        if qdrant_results:
            context_parts.append(
                "### Memory (Qdrant)\n" + "\n---\n".join(r for r in qdrant_results if r)
            )
        if web_results:
            context_parts.append("### Web\n" + "\n---\n".join(web_results))

        # Preserve original system messages; prepend retrieval context
        original_system = [m for m in messages if m.get("role") == "system"]
        non_system      = [m for m in messages if m.get("role") != "system"]
        augmented       = original_system[:]
        if context_parts:
            augmented.append({
                "role": "system",
                "content": "Use this retrieved context:\n\n" + "\n\n".join(context_parts),
            })
        augmented.extend(non_system)

        # ── 3. Allowlist body keys, forward to correct LiteLLM tier ──────────
        forward = {k: v for k, v in body.items() if k in _LITELLM_ALLOWED_KEYS}
        forward["model"]    = rule["tier"]
        forward["messages"] = augmented
        forward["stream"]   = False

        try:
            r = requests.post(
                f"{v.litellm_url}/chat/completions",
                headers={
                    "Authorization": f"Bearer {v.litellm_master_key}",
                    "Content-Type": "application/json",
                },
                json=forward,
                timeout=180,
            )
            r.raise_for_status()
            return r.json()["choices"][0]["message"]["content"] or ""
        except requests.HTTPError as exc:
            err = f"[pipe-fixed] LiteLLM {exc.response.status_code}: {exc.response.text[:200]}"
            print(err, flush=True)
            return f"Error forwarding to LiteLLM: {exc.response.status_code}"
        except Exception as exc:
            print(f"[pipe-fixed] forward error: {exc}", flush=True)
            return f"Pipeline error: {exc}"
