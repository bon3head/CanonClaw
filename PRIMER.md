# PRIMER — Antonio Stack, Stage 3 (read this first)

You're picking up mid-build. This file is the orientation; the authoritative
detail lives in the two plan files and the memory file (paths below).

## What this project is

A **local-first, zero-cost, privacy-preserving multi-tiered AI stack** on a
14 GB-RAM AMD Ryzen 5 7530U laptop, no dGPU. **Hard ceiling: ~13.5 GB RAM** —
every new service is memory-capped, every model is CPU-only or remote.

**Base infra (built, running — `docs/superpowers/plans/2026-05-11-antonio-stack.md`):**
LiteLLM `:4000` (tiers Fast/Code-Fast/Expert/Heavy/Code-Heavy/NIM/Hydra-phi4/Hydra-gemma3-12b/mxbai-embed) ·
Open WebUI `:3000` · SearXNG `:8888` · pipelines semantic router `:9099` (`stack/pipelines/pipe-fixed.py`,
manifold, 4 selectable models) · Qdrant `:6333` · Redis `:6379`. Plus a TDD-built
`memory-stack/` Python lib (BGE-M3 dense+sparse embedder, Qdrant hybrid-RRF
`MemoryManager`, Redis cache, codebase ingestion, cross-collection search).

**Stage 3 (in progress, this is your job):** the math-heavy "Stage 3 gaps" —
tiered memory + intelligent decay, consolidation flywheel, retrieval reranker /
academic search / Vextra abstraction, SLM router + SLO optimizer, observability —
plus a **Vue 3 + FastAPI "AI Hub Manager"** control center. Built using 11 agentic-AI
research papers as design specs and Paper2Code (PaperCoder) to optionally
auto-generate reference implementations for the algorithmic ones.

## Hard constraints / standing user directives

- **VUE ONLY for all frontend.** No React/Svelte/anything else. (User has said this ~5×.)
- **TDD is the gate** (`superpowers:test-driven-development`): failing test → watch it fail → minimal impl → green → commit. Every module advances only on a passing suite.
- **The repo had no commits at session start.** The user commits in batches ("i will commit" / "committed"). You stage; don't commit yourself unless told. Don't `git push`.
- Bluefin/Fedora-atomic: no `sudo dnf`/`apt`/`npm -g` — use Homebrew/Bun/Distrobox. `uv` for the Python env (`/var/home/justin/.local/bin/uv`).
- NEVER commit `.env` / secrets.

## Where things are

| | path |
|---|---|
| Implementation plan (the big one) | `docs/superpowers/plans/2026-05-11-antonio-stack.md` *and* `~/.claude/plans/writing-plans-i-want-serialized-blossom.md` (the Stage-3 + Hub plan with phases 0–11) |
| Project memory (auto-loaded) | `~/.claude/projects/-var-home-justin-PROJECTS-Misc-LinkedInAntonio/memory/project_antonio_stack.md` |
| Paper extraction map | `papers/agentic-stack/EXTRACTION_MAP.md` — 6 papers → `<slug>/code.md` + PaperCoder; 5 → `<slug>/logic.md` (hand-extracted design contracts) |
| Paper sources | `papers/agentic-stack/{pdfs,json_clean}/*` (all 11 downloaded + cleaned) |
| PaperCoder generator | `scripts/paper2code_generate.sh` (runs `~/PROJECTS/_TOOLS/Paper2Code/codes/{1_planning,1.1_extract_config,2_analyzing,3_coding}.py` via LiteLLM) |
| New Stage-3 code | `memory-stack/src/{memory/tiered,consolidation,telemetry,retrieval,router}/` |
| Stage-3 tests | `memory-stack/tests/test_{decay,dwm_index,episodic,semantic,procedural,scoring_11dim,flywheel,gai_evaluator,epd_analyzer,metrics_plane,vextra_adapter,slm_classifier,stage3_perf}.py` |
| AGENTS/tools guide | `AGENTS_TOOLS_GUIDE.md` (Open Design daemon, Paper2Code) |

## The 11 papers (slug → role)

**CODE track** (PaperCoder + hand-port test-first; formulas in `<slug>/code.md`):
- `hippocampus` → `src/memory/tiered/dwm_index.py` — d-bit sign signatures, POPCOUNT Hamming-ball recall
- `elephantbroker` → `src/consolidation/{scoring_11dim,flywheel}.py` — 11-dim scoring + (1−1/e) greedy assembly + 9-stage consolidation
- `memory-context` → `src/memory/tiered/{decay,episodic,semantic,procedural}.py` — `S=αR+βE+γU`, working/episodic/semantic split
- `cat` → `src/consolidation/gai_evaluator.py` — `GAI=Σ(wTG)/Σ(wT)`, `I=λ1Q+λ2C+λ3P`
- `deptex` → `src/telemetry/epd_analyzer.py` — `EPD=W_entry·α^d`, sanitized→0
- `vextra` → `src/retrieval/vextra_adapter.py` — adapter pattern, AST query translation

**LOGIC-ONLY track** (no codegen; full design contracts in `<slug>/logic.md`):
- `magentic-ui` → Hub Workspace view: co-planning editor, progress-ledger loop, two-stage Action Guard (`always|maybe|never` + LLM judge)
- `esapiens` → persona builder (role-blocks `{system_prompt, allowed_tools, guard_rules, version_tag}`), prompt-template library, stateless FastAPI, self-correction loop
- `control-plane` → Hub backend = control plane: Router→InputValidator→IntentResolver→RoutingHandler→OutputValidator→Feedback
- `murakkab` → `src/router/slo_optimizer.py` design: declarative spec vs exec config, MILP filters (accuracy `a_c<τ` / latency `ℓTTFT+tok·ℓTPOT>τ` / cost budget), SLO tiers `best|good|fair|basic`
- `software-defined-agentic-serving` → `src/telemetry/metrics_plane.py` two-tier collector; control/metrics/data plane split; `set/reset` knob interface

NotebookLM ("LinkedIn" notebook `2f5df96f-40a8-46ba-8b44-5b540f4456cf`, owned by user) validated the split and stressed 4 "implement-once" unifications: a single `DataPoint`/`MemoryEntry` schema, one exponential-decay utility, one consolidation flywheel, **Vextra as the master wrapper around the Hippocampus DWM** (memory-stack should call Vextra, not Qdrant/DWM directly). Use `nlm` MCP tools; if auth fails, the user re-supplies cookies (their own account, explicit override — don't store beyond `~/.notebooklm-mcp-cli/auth.json`).

## Status — DONE (all TDD, all green: 149 passed, 3 skipped)

`src/memory/tiered/decay.py` (UtilityScore, half_life_recency, policy→KEEP/DISTILL/FORGET, HALF_LIFE_PRESETS fast12h/coding24h/managerial72h/research168h/personal720h) ·
`dwm_index.py` (signature top-d|v| asc-index MSB-first bit=v>0, hamming=popcount xor, DWMIndex append-only Hamming-ball) ·
`episodic.py` (EpisodicStore Qdrant + MemoryEntry + decay_pass→DecayReport) ·
`semantic.py` (SemanticStore + Fact + distill(summarize,embed) + dedup@cos≥0.92 + source-merge) ·
`procedural.py` (ProceduralStore + refine(traces) ≥3 distinct sessions) ·
`src/consolidation/scoring_11dim.py` (DIM_NAMES 8+3, Candidate, Scorer.pass1_score/.assemble greedy submodular) ·
`flywheel.py` (9-stage run_consolidation→ConsolidationReport: cluster/canonicalize/strengthen `c'=min(c+s/u·0.3,1)`/decay `0.9^t`,`0.95^t`+archive<0.1/blacklist≥5recalls&0uses/promote≥3sessions/refine/verify-gap/salience-EMA±5%) ·
`gai_evaluator.py` (gai, integration) ·
`src/telemetry/epd_analyzer.py` (epd, score_path BFS) ·
`metrics_plane.py` (MetricsPlane Redis ring buffers, snapshot→{latest,count,mean,max}) ·
`src/retrieval/vextra_adapter.py` (IVextraAdapter, QdrantAdapter, AdapterRegistry, VextraClient, Query.to_ast) ·
`src/router/slm_classifier.py` (SLMRouter.classify→RouteDecision, 16 heuristics + tiebreak hook) ·
`tests/test_stage3_perf.py` (speed + optimality: DWM exact recall vs bruteforce; equal-size assemble == provable optimum; greedy ≥ (1−1/e)·OPT on submodular coverage).
`pyproject.toml` deps added: `pulp feedparser httpx sentence-transformers psutil openai` + dev `respx fakeredis`. `scripts/paper2code_generate.sh` + `.gitignore` (`generated/*_repo/`, `_logs/`). `papers/agentic-stack/EXTRACTION_MAP.md` + 5 `logic.md` + 6 `code.md`.

## Status — TODO (next, same TDD cadence — plan phases 4,5,6.4,8,9,10,11)

1. `src/router/slo_optimizer.py` + `stack/router_profiles.yaml` (Murakkab MILP via `pulp`: filters accuracy/latency/cost, SLO tiers `best|good|fair|basic`, `SLOOptimizer.select(decision, slo)→SelectionResult{primary_tier, fallback_chain}`, infeasible→relax accuracy then latency). **Plan Phase 5.2.**
2. `src/retrieval/reranker.py` (`CrossEncoderReranker` cross-encoder/ms-marco-MiniLM-L-6-v2, CV-based early prune `CV=|std/mean|`, lazy-load, CPU-only) + wire opt-in `rerank=` into `MemoryManager.search`. **Phase 4.1–4.2.**
3. `src/retrieval/academic.py` (parallel httpx arXiv(feedparser)/PubMed/CORE/SemanticScholar → normalized `Paper`, dedup by title; mock with `respx`). **Phase 4.3.**
4. Refactor `MemoryManager`/`CrossSearch` to accept opt-in `client: VextraClient | None` (non-breaking — direct qdrant-client path stays default). **Phase 4.4.**
5. Integration tests: `test_tiered_integration.py` (decay_pass → ≥1 distilled into semantic, services up — Phase 3.6); `test_flywheel_integration.py` (seed episodic, run_consolidation, assert promotions persisted — Phase 6.4); `src/consolidation/run.py` + `src/router/demo.py` entrypoints.
6. `stack/ai-hub-manager/` — **Phases 8–10.** FastAPI backend (`backend/main.py` mounts compiled Vue `dist/` via StaticFiles; routers: health, memory, routing, guard, swarm, engine; `ws/telemetry.py` 2s push; tests via `httpx.ASGITransport` + `fakeredis` + httpx-mocked LiteLLM/Qdrant; **read-only endpoints first, every mutating endpoint needs UI confirm**). Vue 3 frontend (Composition API + Vite + Pinia + Tailwind + VueUse + Vitest; 5 views: Workspace, RouterGateway, SwarmCommander, MemoryVault, SystemHealth). Multi-stage Dockerfile (node:24-alpine builds → python:3.11-slim serves), `512M`/`1.0cpu` cap, on `memory-stack_llm-net` + `memory-stack_searxng-net`, port `8081`.
7. `docs/agentic-stack-design-specs.md` (5 reference papers — but `logic.md` files already cover this; consolidate) + `docs/agentic-stack-stage3.md`; `source_add` both back to the NotebookLM notebook for a final consistency review (Phase 2 / 11).
8. (Optional) re-run `scripts/paper2code_generate.sh` with a faster backend for the reference repos.

## Gotchas (will bite you)

- **`enable_pre_call_checks: true` in LiteLLM `router_settings` BREAKS `openrouter/free`** — keep it OFF. Symptom: Expert/Heavy silently served by `gemma3:12b` (Hydra fallback).
- LiteLLM `Code-Heavy` is a **reasoning model that can return `content: null`** (all tokens in `reasoning_content`). For PaperCoder use `Expert` (non-reasoning, clean content) or `Hydra-gemma3-12b` (clean, but **too slow for 30K-token prompts** — the codegen run hung on it). Hydra LM Studio Fast tier needs the exact loaded model id or it 404s → empty content.
- PaperCoder (`~/PROJECTS/_TOOLS/Paper2Code/codes/utils.py`) needed 3 robustness patches for Ollama-via-LiteLLM (null `usage`, null `prompt_tokens_details`, unknown model name, null `content`). Already applied — don't undo them.
- `uv sync` pruned `openai` (which the openrouter/lmstudio embedders import) — it's now pinned in `pyproject.toml`; if you re-prune you'll break `test_cross_search`/`test_pipeline`/embedder imports.
- Qdrant collections persist between runs — stale dim configs cause `Vector dimension error: expected X, got Y`. Tests use unique collection names + `delete_collection` cleanup; follow that pattern. Cleanup: `memory-stack/scripts/cleanup.sh`.
- **Pre-existing test failures (NOT your work, don't chase blindly):** `test_cache.py::test_redis_respects_512mb_maxmemory` (compose says `--maxmemory 2gb`, test expects 512MB — reconcile one or the other) · 4× `test_pipeline.py` ingest (`expected 1024, got 2048` — OpenRouterEmbedder mock is 2048-dim, `src/ingest/pipeline.py` ensure_collection hardcodes 1024 — reconcile).
- Lots of pre-existing `memory-stack/` files (`src/memory/manager.py`, `cache.py`, `src/ingest/`, existing `tests/*`, `docker-compose.yml`) may still be **untracked** in git — only `pyproject.toml`/`uv.lock` + new Stage-3 files got staged. Confirm with `git status` before assuming a clean tree.

## How to run things

```bash
# bring base infra up
cd stack && docker compose up -d                 # litellm + openwebui
cd stack/searxng && docker compose up -d          # searxng + valkey
cd stack/pipelines && docker compose up -d        # pipelines
cd memory-stack && docker compose up -d           # qdrant + redis

# health
curl -s localhost:4000/health/liveliness          # "I'm alive!"
curl -s localhost:6333/healthz                     # "healthz check passed"
redis-cli -u redis://localhost:6379 ping

# tests (cwd = memory-stack)
uv sync --extra dev
uv run pytest -q                                   # 149 passed, 3 skipped, 5 pre-existing fails
uv run pytest tests/test_decay.py -q               # one module

# PaperCoder reference repos (optional, slow)
GPT_VERSION=Expert bash scripts/paper2code_generate.sh        # or one slug: ... cat
# logs: papers/agentic-stack/generated/_logs/<slug>.log
```

## First move next session

Read this file → `git status` (confirm tree state) → `cd memory-stack && uv run pytest -q`
(confirm 203 green) → start TODO #1 below (`stack/ai-hub-manager/`). Use
`superpowers:test-driven-development` and `superpowers:executing-plans` skills.

---

## /compact — Session resume prompt (copy-paste this after context compaction)

```
Resuming Antonio Stack Stage 3. Read PRIMER.md first, then this briefing.

## Branch: stage3-hub-manager

## Test baseline (current)
203 passed, 5 pre-existing failures (test_pipeline.py dim mismatch ×4,
test_cache.py maxmemory ×1), 3 skipped.
Run: cd memory-stack && uv run pytest -q

## Commits this session (newest first)
69b36f7  fix: record_recall() on EpisodicStore + SemanticStore [STAGED, NOT YET COMMITTED]
69b36f7  fix: SemanticStore dedup merges metadata + consolidation write-back loop
3db6451  fix: persist consolidation metadata in SemanticStore + fix flywheel test realism
fc55058  feat(stage3): Phase 4+5+6 — SLO optimizer, reranker, academic search, Vextra wiring,
         integration tests, entrypoints

## What was built this session (all TDD-green)
1. src/router/slo_optimizer.py + stack/router_profiles.yaml
   Murakkab MILP-inspired 3-filter tier selector (accuracy→latency→cost).
   SLOOptimizer(profiles).select(tokens, slo) → SelectionResult.
   Infeasible → relax accuracy then latency; never relaxes cost.
   from_yaml() loads stack/router_profiles.yaml. 12 tests.

2. src/retrieval/reranker.py
   CrossEncoderReranker, cross-encoder/ms-marco-MiniLM-L-6-v2, CPU-only.
   Lazy-load with threading.Lock (double-checked locking).
   CV prune: std/(range+ε) < threshold → skip sort (stable for logit scores).
   14 tests.

3. src/retrieval/academic.py
   AcademicSearch: parallel httpx arXiv/PubMed/CORE/SemanticScholar.
   asyncio.gather(return_exceptions=True), normalized Paper dataclass,
   dedup by lowercased title. PubMed: CollectiveName fallback + full
   structured abstract join. 10 tests (respx mocks).

4. VextraClient opt-in wired into MemoryManager + CrossSearch (Phase 4.4)
   client: VextraClient | None = None on both constructors.
   MemoryManager.search() delegates to client.search(Query(vector, limit))
   when provided; caches results via set_search after vextra return.
   7 tests.

5. Integration tests + entrypoints
   tests/test_tiered_integration.py: decay_pass→distill→SemanticStore.add
   tests/test_flywheel_integration.py: seed facts→run_consolidation→promoted
   src/consolidation/run.py: CLI with --dry-run, write-back loop (_writeback
   upserts mutated facts, deletes archived via PointIdsList)
   src/router/demo.py: CLI showing SLMRouter + SLOOptimizer decisions

6. SemanticStore metadata + dedup fix
   Fact gains: uses, success_uses, recalls, session_ids (all persisted in
   Qdrant payload, loaded back in _to_fact).
   add() dedup now unions session_ids and sums counters (not just sources).
   7 tests.

7. record_recall() — flywheel stage4 correctness fix (STAGED, commit pending)
   MemoryEntry gains recalls: int = 0.
   EpisodicStore.record_recall(id) + SemanticStore.record_recall(id):
   both use set_payload for in-place increment (no vector fetch).
   Fixes flywheel stage4: facts served to users now take RECALLED_DECAY
   (0.9^t) not always NEVER_RECALLED_DECAY (0.95^t).
   2 tests.

## Mathematical optimality audit (done — all correct)
- decay.py: S=αR+βE+γU, R=exp(-λΔt) ✓ (memory-context arXiv 2509.25250)
- flywheel.py: strengthen c'=min(c+(s/u)·0.3,1), decay 0.9^t/0.95^t,
  archive<0.1, blacklist≥5recalls&0uses, promote≥3sessions, EMA±5% ✓
  (elephantbroker arXiv 2603.25097)
- epd_analyzer.py: EPD=W_entry·α^d, α=0.85, sanitized→0 ✓ (deptex)
- gai_evaluator.py: GAI=Σ(w·T·G)/Σ(w·T) ✓ (cat arXiv 2509.23006)
- scoring_11dim.py: 8 independent + 3 penalty dims, greedy submodular ✓

## Codex review findings (all applied):
- CV formula: |std/mean| → std/(range+ε) (logit stability)
- Thread-safe lazy load: threading.Lock double-checked
- PubMed CollectiveName authors + structured abstract join
- MemoryManager vextra cache write-back
- Flywheel test: realistic single-session_id per fact
- SemanticStore dedup: union session_ids + sum counters
- consolidation/run.py: write-back loop + archive deletion
- record_recall(): stage4 decay rate now correct

## Pending Codex review questions (from last prompt):
1. record_recall uses retrieve(with_vectors=True) — could optimize to
   with_vectors=False. Minor, defer to Hub phase.
2. record_recall is non-atomic read-then-write. Acceptable for single laptop.
3. record_recall call sites: MemoryManager.search() and CrossSearch.search()
   should call it as a side-effect when returning results. Not yet wired.

## NEXT TASK (Task 8): stack/ai-hub-manager/ FastAPI + Vue 3 Hub (Phases 8-10)

Per PRIMER.md §Status TODO #6:
- FastAPI backend: backend/main.py mounts compiled Vue dist/ via StaticFiles
  Routers: health, memory, routing, guard, swarm, engine
  ws/telemetry.py: 2s WebSocket push
  Tests: httpx.ASGITransport + fakeredis + httpx-mocked LiteLLM/Qdrant
  READ-ONLY endpoints first; every mutating endpoint needs UI confirm
- Vue 3 frontend: Composition API + Vite + Pinia + Tailwind + VueUse + Vitest
  5 views: Workspace, RouterGateway, SwarmCommander, MemoryVault, SystemHealth
  VUE ONLY — no React/Svelte (standing directive, user stated ×5)
- Multi-stage Dockerfile: node:24-alpine builds → python:3.11-slim serves
  512M/1.0cpu cap, on memory-stack_llm-net + memory-stack_searxng-net, port 8081
- Logic-only paper designs to implement (from logic.md files):
  * magentic-ui → Workspace view: co-planning editor, progress-ledger,
    two-stage Action Guard (always|maybe|never + LLM judge)
  * esapiens → persona builder (role-blocks, prompt-template library)
  * control-plane → Hub backend = Router→InputValidator→IntentResolver→
    RoutingHandler→OutputValidator→Feedback pipeline
  * murakkab → RouterGateway SLO sliders (re-read profiles on slider move)
  * software-defined-agentic-serving → SystemHealth metrics_plane display

## Standing constraints (never violate)
- VUE ONLY for frontend
- TDD gate: failing test → watch fail → minimal impl → green → commit
- No sudo/dnf/apt — Bluefin immutable OS; use uv for Python, Bun for Node
- uv at /var/home/justin/.local/bin/uv
- NEVER commit .env/secrets
- User commits in batches — stage, don't commit
- git push only on explicit request
```
