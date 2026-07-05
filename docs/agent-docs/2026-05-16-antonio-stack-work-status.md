# Antonio Stack — Work Status
> Generated: 2026-05-16 | Branch: `stage3-hub-manager` | For agent handoff use.

---

## Stack Overview

**Hardware:** AMD Ryzen 5 7530U, 14GB RAM, no GPU. Immutable Fedora (Bluefin OS).
**Goal:** Zero-cost, privacy-first AI agent stack. LiteLLM as unified proxy. Local inference via LM Studio.
**Commit policy:** User commits in batches — agent stages only (`git add`), never commits.

---

## Stage 1–2: Core Stack (COMPLETE ✅)

**Tasks 1–9 of `docs/superpowers/plans/2026-05-11-antonio-stack.md` — all 17/17 verification checks passed.**

| Component | Port | Status |
|-----------|------|--------|
| LiteLLM | 4000 | ✅ Running — `stack/litellm/config.yaml` |
| Open WebUI | 3000 | ✅ Running |
| SearXNG | 8888 | ✅ Running — JSON format ON, Caddy dropped (DNS issue) |
| Pipelines | 9099 | ✅ Running — `pipe-fixed.py`, type=manifold, 4 models |
| Qdrant | 6333 | ✅ Running — `nexus` collection, 1024-dim (mxbai) |
| Redis/Valkey | 6379 | ✅ Running |
| LM Studio | 1234 | ✅ Host OS — mxbai-embed-large-v1 (embeddings only) |

**Model tiers (LiteLLM):** Fast (LM Studio local), Expert/Heavy/Code-Heavy (openrouter/openrouter/free meta-router), NIM, Hydra-phi4, Hydra-gemma3-12b, mxbai-embed.

**Key deviations from plan (intentional):**
- Caddy dropped — `host.docker.internal:8888` direct instead
- `STORE_MODEL_IN_DB=False` — LiteLLM Prisma is PostgreSQL-only, empty URL breaks validation
- `openrouter/openrouter/free` meta-router — hardcoded `:free` slugs returned 404
- `pipe-fixed.py` is `type=manifold` not `type=pipe` — manifold = standalone selectable models
- Sync `requests` + ThreadPoolExecutor in pipeline — `asyncio.run()` deadlocks in pipelines event loop

---

## Stage 3: Memory Stack (COMPLETE ✅)

**Branch:** `stage3-hub-manager` | **42 tests, all green.**

### TDD modules built (all in `memory-stack/src/`):

| Module | Tests | Implementation |
|--------|-------|----------------|
| `memory/tiered/decay.py` | `test_decay.py` ✅ | `UtilityScore αe^(−λdt)+βsim+γu`, half_life_recency, KEEP/DISTILL/FORGET policy, 5 HALF_LIFE_PRESETS |
| `memory/tiered/dwm_index.py` | `test_dwm_index.py` ✅ | Signature top-d|v| MSB-first bit, Hamming-ball search, append-only linear scan |
| `consolidation/scoring_11dim.py` | `test_scoring_11dim.py` ✅ | 8 independent dims + redundancy/contradiction/token_cost, greedy submodular assembly |
| `consolidation/gai_evaluator.py` | `test_gai_evaluator.py` ✅ | gai=ΣwTG/ΣwT, integration Σλ=1 |
| `telemetry/epd_analyzer.py` | `test_epd_analyzer.py` ✅ | epd=w_entry·α^d, BFS shortest hops |
| `telemetry/metrics_plane.py` | `test_metrics_plane.py` ✅ | Redis ring buffers, snapshot→{latest,count,mean,max}, fakeredis-tested |
| `test_stage3_perf.py` | — ✅ | Speed + optimality: DWM exact recall vs bruteforce, greedy ≥ (1-1/e)·OPT |

**Adversarial review:** 6 production-blocking issues fixed (commit `f9ce365`).
**SemanticStore:** dedup merges metadata + consolidation write-back loop (commits `69b36f7`, `3db6451`).
**Flywheel:** `record_recall()` on EpisodicStore + SemanticStore (task #9 complete).

### Pre-existing test failures (NOT Stage 3 — known, do not fix without user direction):
- `test_cache.py::test_redis_respects_512mb_maxmemory` — compose says 2GB, test wants 512MB
- 4× `test_pipeline.py` ingest — `Vector dimension error: expected 1024, got 2048` (OpenRouterEmbedder mock dimension mismatch)

### NOT YET BUILT (Stage 3 gaps):
- `src/memory/tiered/{episodic,semantic,procedural}.py` — needs Qdrant
- `src/retrieval/{reranker,academic,vextra_adapter}.py`
- `src/router/{slm_classifier,slo_optimizer}.py` + `stack/router_profiles.yaml`
- `src/consolidation/flywheel.py`

---

## Stage 3 — Task 8: Hub Manager (IN PROGRESS ⚠️)

**Plan:** `stack/ai-hub-manager/` — FastAPI backend + Vue 3 frontend + Docker.

### Phase 8.1: FastAPI Scaffold (INCOMPLETE — mid-session interrupt)

| File | Status |
|------|--------|
| `stack/ai-hub-manager/pyproject.toml` | ✅ Created |
| `stack/ai-hub-manager/backend/__init__.py` | ✅ Created |
| `stack/ai-hub-manager/backend/main.py` | ⚠️ Created — health router NOT wired in |
| `stack/ai-hub-manager/backend/deps.py` | ✅ Created — `BaseSettings`, env config |
| `stack/ai-hub-manager/backend/routers/health.py` | ✅ Created — router exists |
| `stack/ai-hub-manager/backend/routers/__init__.py` | ❌ Missing |
| `stack/ai-hub-manager/tests/backend/test_app.py` | ✅ Written — NOT YET RUN |

**TDD state:** Test written, never executed. Router exists but not registered with FastAPI app. `uv pip install` not run.

**Next action to unblock Phase 8.1:**
1. Create `backend/routers/__init__.py`
2. Add `from backend.routers.health import router` + `app.include_router(router)` to `main.py`
3. `cd stack/ai-hub-manager && uv pip install -e ".[dev]"`
4. Run test → confirm fail (404) → add wiring → confirm pass (200)
5. Stage files

### Phases 8.2–8.6: NOT STARTED
- 8.2: WebSocket telemetry (`ws/telemetry.py`) — push health + metrics + spend every 2s
- 8.3: Memory router — `GET /api/v1/memory/nodes`, `PATCH /api/v1/memory/nodes/{id}`
- 8.4: Routing router — `GET/PUT /api/v1/routing/config`
- 8.5: Guard router — Redis approval queue, two-stage Action Guard
- 8.6: Swarm + engine routers

### Phase 9: Vue 3 Frontend — NOT STARTED
Views: Workspace, RouterGateway, SwarmCommander, MemoryVault, SystemHealth.
Vue only (not Nuxt). Dev via Vite.

### Phase 10: Docker — NOT STARTED
Multi-stage Dockerfile, docker-compose wiring at port 8081, 512MB memory cap.

---

## Staged Files (User Must Commit)
```
docs/AVAILABLE_MODELS.md    — Hydra setup guide + May 12 debug findings
docs/LITELLM_ARCHITECTURE.md — system architecture docs
```
Note: `docs/` is gitignored — staged with `git add -f`. Include `-f` on any future `git add docs/`.

---

## Infrastructure References

### Hydra (SUNY New Paltz GPU Cluster)
- **SSH:** `ssh hydra` (expands: `ssh -i ~/.ssh/polij1_hydra_key polij1@hydra.newpaltz.edu -p 2222`)
- **API:** `https://gpt.hydra.newpaltz.edu/api/v1` — auth: `Authorization: Bearer <JWT>`
- **Models (12 total):** 4 currently live (phi4, gemma3:4b, gemma3:12b, llama3.2:1b); 8 null (not loaded)
- **Debug (May 12):** `GET /api/v1/models` returns `{"data": []}` — auth works, models not registered in backend
- **GPU:** Cerberus (2× RTX 5090) available via Dashboard → Migrate Now. Not yet migrated.
- **Scripts:** `newpaltz-models/query_openwebui.py`, `newpaltz-models/compare_models.py`

### LiteLLM gotchas
- `enable_pre_call_checks: true` BREAKS `openrouter/free` — keep OFF
- Fast tier model name must EXACTLY match LM Studio loaded model ID
- Hydra session JWT expires ~May 2026 — update `HYDRA_SESSION_TOKEN` in `stack/.env`

### Restart commands
```bash
cd stack && docker compose up -d              # litellm + openwebui
cd stack/searxng && docker compose up -d      # searxng + valkey
cd stack/pipelines && docker compose up -d    # pipelines
```

---

## Production Gaps (NotebookLM-validated, 33 sources)
1. PostgreSQL — SQLite not fork-safe, breaks multi-agent parallel writes
2. Three-network isolation (llm-net / searxng-net / proxy-net)
3. Cross-encoder reranker — BGE-M3 or Qwen3-Reranker-0.6B (skipped for RAM; re-add on GPU)
4. `academic.py` — arXiv, PubMed, CORE, Semantic Scholar retrieval prong
5. True SLM router — Qwen ~0.8b intercepts every prompt, 16 heuristic dimensions
6. Flywheel QA loop — procedural memory + DevSecOps gauntlet hooks
7. LGTM observability — Loki + Grafana + Tempo + Mimir + OTel
8. Tiered memory split — Semantic / Episodic / Procedural Qdrant collections
9. Hydra GPU migration → Cerberus → Ollama → BGE-M3 local embeddings
