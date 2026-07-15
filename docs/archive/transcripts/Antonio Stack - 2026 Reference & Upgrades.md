# Antonio Reid — Multi-Agent AI Stack: 2024 Reference & 2026 Upgrades

> **Sources:** Antonio's LinkedIn post (Jul 2024), Perplexity report "Top Multi-Agent Frameworks" (Jul 2024), DGX Spark forum posts (via NotebookLM LinkedIn notebook), Bluefin OS hardware profile research.
> **Purpose:** Canonical reference for implementing Antonio's stack on a Bluefin DX machine (AMD Ryzen 5 7530U, 14GB usable RAM). Drop-in replacements preserve function while upgrading quality.

---

## Antonio's Philosophy (Verbatim)

> *"apply a knowledge graph as a map of the code base + a swarm of SLMs + tiered memory + orchestration, router and gates... tbh i have yet to ever pay money for inference in the few years ive been going 7 days a week, at this point running 24/7/365 shipping code when im asleep that produces no downstream errors."*

> *"coding manually is finished... i do design system architecture, software, multi agent systems... able to try far fetched things and actually build them."*

> *"multi tiered memory (that moves unused data outward to cold storage eventually) / semantic router (every cloud LLM + a collection of fine tuned SLMs on edge) / Intelligent selector model + heuristics integrated into semantic router / Security is an entire book"*

**Key loop:** quality gates → hooks write tests before code → run tests until passing → blind peer review agent-to-agent → LLM-as-judge → if fail → agents learn from failure → reship until pass.

---

## Original 2024 Stack

### Orchestration Frameworks

| Framework | Role | Notes |
|-----------|------|-------|
| **AutoGen** (Microsoft) | Complex multi-agent, dynamic conversation | Customizable agents, flexible patterns; steep learning curve |
| **CrewAI** | Production task delegation | Structured, clean code; collects anonymized usage data |
| **LangGraph** | Graph-based task interdependency | Part of LangChain; complex setup, powerful for DAGs |
| **PraisonAI** | Groq integration layer | Lighter wrapper for quick Groq-based agents |

### Inference Layer

| Tier | Model (2024) | Provider | Speed |
|------|-------------|----------|-------|
| Heavy reasoning | Llama 2 70B | Groq | 300 tok/s |
| Mid-tier / MoE | Mixtral 8x7B SMoE | Groq | 480 tok/s, 32K ctx |
| Function calling | Llama 3 70B Tool Use | Groq | Highest Berkeley fn-call rank |
| Local fast | 7B–8B GGUF Q4_K_M | LM Studio / llama.cpp | ~10–12 tok/s on Ryzen 5 |

### Infrastructure

| Component | Tool | Purpose |
|-----------|------|---------|
| **API Gateway** | LiteLLM | Unified OpenAI-compat proxy; routes local ↔ cloud |
| **Frontend** | Open WebUI | Chat UI; wired to LiteLLM |
| **Private search** | SearXNG + Redis | JSON output for agents; Redis caching |
| **Vector DB / "KG"** | Qdrant | Stores codebase embeddings; agents query in real-time |
| **Embeddings** | sentence-transformers | Local embedding generation |
| **Model hot-swap** | llama-swap | Loads/unloads local models to preserve RAM |
| **Containers** | Docker Compose | Isolated networks: `llm-net`, `searxng-net`, `proxy-net` |

### Distributed / Scaling (2024 Perplexity Report)

| Tool | Role |
|------|------|
| **Turborepo** | Build caching, incremental builds for monorepos |
| **Docker** | Agent isolation and replication |
| **Dask** | Python parallel computing (NumPy/Pandas scale-out) |
| **Ray** | General distributed ML workloads, actor model |
| **Open MPI** | High-perf inter-agent message passing (HPC clusters) |
| **MLX** | Apple Silicon ML optimization (not applicable on AMD) |

### Memory Architecture

- **Hot tier:** Active context in RAM — LLM working memory
- **Warm tier:** Qdrant vector store — semantic search over codebase/docs
- **Cold tier:** File-based storage — moved there by bash cleanup scripts
- **Cache:** Redis — frequently accessed search results + SearXNG responses

---

## 2026 Drop-In Replacements

> **Rule:** Only swap when the replacement retains all existing function AND adds meaningful quality gain. No architectural changes — pure upgrades.

### Inference Models

| 2024 Model | 2026 Drop-in | Why |
|-----------|-------------|-----|
| Llama 2 70B (Groq) | **Llama 3.3 70B** (Groq, free tier) | ~40% better benchmarks, same API, same provider |
| Mixtral 8x7B SMoE | **Qwen3 30B-A3B** (OpenRouter free) | Better reasoning, MoE efficiency, thinking mode |
| Llama 3 70B Tool Use | **Qwen3-Coder 480B** (OpenRouter free) | Best-in-class agentic coding, free tier |
| Local 7B–8B generic | **Qwen3 8B** Q4_K_M (~5GB) | Native thinking mode, better instruction following |
| Local embedding | **Nomic Embed Text v2 MoE** Q4 (1.5B) | Better than 2024 sentence-transformers defaults; sparse+dense |
| Local router/fast | **Llama 3.2 3B Instruct** Q4_K_M (~2GB) | Unchanged — still best tiny router |

**New free cloud providers (2026):**
- **Google AI Studio** — Gemini 2.5 Pro free tier (1M ctx, strong reasoning)
- **DeepSeek** — R1/V3 via API (free tier, best open-source reasoning)
- **Groq** — still fastest; now has Llama 3.3 70B, Qwen3 32B
- **NVIDIA NIM** — Nemotron 3 Super 120B free (already in your stack)

### Orchestration Frameworks

| 2024 | 2026 Drop-in | Change |
|------|-------------|--------|
| AutoGen (original) | **AutoGen 0.4 / AG2** | Complete rewrite; async-first, Actor model, no breaking API for simple use |
| CrewAI | **CrewAI 0.80+** | Better Flows API, human-in-loop, built-in memory; same YAML config |
| LangGraph | **LangGraph 0.2+** | Better checkpointing, persistence, streaming; same graph API |

**New lightweight options (didn't exist in 2024):**
- **smolagents** (HuggingFace, 2025) — code-first, minimal dependencies; drop-in for simple agent chains
- **PydanticAI** (late 2024) — type-safe agents with structured output; replaces manual tool-result parsing
- **Open WebUI Pipelines** — replaces LangChain for many linear agent flows; zero extra deps if already using Open WebUI

### Infrastructure

| Component | 2024 | 2026 Drop-in | Gain |
|-----------|------|-------------|------|
| Qdrant | 2024 version | **Qdrant 1.9+** | Native sparse vectors (BM42), hybrid dense+sparse in one collection — eliminates separate BM25 layer |
| Embeddings | sentence-transformers defaults | **BGE-M3** (BAAI) | Sparse + dense + colbert in one model; true hybrid search |
| Open WebUI | 2024 version | **Open WebUI 0.5+** | Native tool use, artifacts UI, canvas, MCP integration |
| LiteLLM | 2024 version | **LiteLLM v1.56+** | Claude Code proxy support (`/v1/messages` passthrough), better cost tracking |
| llama-swap | standalone | llama-swap + **Ollama** | Ollama 0.6+ handles model lifecycle; use llama-swap only for non-Ollama models |
| Turborepo | JS/TS monorepos | **Moon** (Rust) or Turborepo | Moon is language-agnostic, faster; use Turborepo if already on JS |
| Redis | Redis 6 | **Redis 7+ / Valkey** | Valkey is Redis 7 fork, fully open-source, same API |
| Ray | 2024 version | **Ray 2.x** | Better actor model, improved Dashboard, LLM serving support |

**New infrastructure (didn't exist in 2024):**
- **free-claude-code proxy** — routes Claude Code requests to free models via LiteLLM; already installed at `~/.config/free-claude-code/`
- **Claude Code + LiteLLM bridge** — model aliasing lets any `claude-*` call hit local Qwen/Llama instead
- **Open WebUI MCP support** — Open WebUI 0.5+ natively loads MCP servers; consolidates tooling

### Memory Architecture Upgrades

| Layer | 2024 | 2026 Upgrade |
|-------|------|-------------|
| Warm vector store | Qdrant (dense only) | **Qdrant 1.9+ with hybrid** (dense + BM42 sparse in one collection) |
| Embedding pipeline | sentence-transformers → Qdrant | **BGE-M3 → Qdrant** (sparse+dense simultaneously) |
| **New: Temporal KG** | Not in stack | **Graphiti** (Zep open-source) — episode-based temporal memory for agents; optional layer on top of Qdrant |
| Cold storage | Bash file dumps | Bash file dumps + **optional SQLite** via Datasette for queryable cold tier |
| Context rot prevention | Bash cleanup scripts + systemctl | Same (Bash + ujust) — already well-designed |

---

## Antonio's Model Selection Logic (2026)

Based on his stated philosophy of never paying for inference and running 24/7:

```
Incoming task
    │
    ▼
Llama 3.2 3B (local router) — classifies complexity
    │
    ├─ Simple / fast → Qwen3 8B local (Q4_K_M, ~5GB)
    │
    ├─ Code / complex → Route to cloud free tier:
    │     Priority: Qwen3-Coder 480B (OpenRouter) → Nemotron 120B (NIM) → Gemini 2.5 Pro (AI Studio)
    │
    ├─ Agent swarm task → MiniMax M2.5 (OpenRouter free) + Gemma 4 31B
    │
    └─ Reasoning / research → DeepSeek R1 (free API) → Qwen3 30B-A3B
```

**Fallback chain (zero-cost):** Local → OpenRouter free → NVIDIA NIM → Google AI Studio → Groq

---

## Hardware Constraints (Bluefin DX, Ryzen 5 7530U)

| Constraint | Value | Impact |
|-----------|-------|--------|
| Usable RAM | 14GB | Hard ceiling: 13.5GB active |
| zram swap | 8GB | DO NOT use for active inference |
| CPU threads for inference | 6–8 | More causes context thrashing |
| Max local model size | 7B–9B Q4_K_M | ~4.5–5GB — leaves room for OS + MCPs |
| Memory bandwidth | ~50 GB/s (DDR4 3200) | ~10–12 tok/s theoretical max |
| GPU | AMD Vega 8 iGPU | No ROCm support — CPU inference only |

---

## What NOT to Run Locally (route to cloud)

- Any model >9B parameters
- Qwen3-Coder 480B, Nemotron 3 Super 120B, Gemini 2.5 Pro
- vLLM (requires GPU for meaningful performance)
- PyTorch training/fine-tuning
- Open MPI workloads (designed for HPC clusters, not laptops)

---

## Stack Summary: What Antonio Would Run in 2026

```
HOST OS (Bluefin DX — immutable)
├── LM Studio (Flatpak) — model GUI, API on :1234
├── Obsidian (Flatpak) — notes + MCP tools
└── Claude Code (Homebrew) — primary dev interface

DISTROBOX llm-workspace (Fedora, mutable)
├── Docker Compose
│   ├── LiteLLM :4000 (gateway, llm-net + proxy-net)
│   ├── Open WebUI :3000 (frontend, llm-net)
│   ├── Qdrant :6333 (vector DB, llm-net) [v1.9+ hybrid]
│   ├── SearXNG :8080 (search, searxng-net)
│   └── Redis :6379 (cache, searxng-net)
├── llama-swap (model lifecycle for non-Ollama)
├── Ollama :11434 (model lifecycle, llm-net)
├── sentence-transformers / BGE-M3 (embedding pipeline)
└── free-claude-code proxy :8082 (Claude Code → free models)

CLOUD ZERO-COST TIER (via LiteLLM proxy-net)
├── OpenRouter — Qwen3-Coder 480B, MiniMax M2.5, Gemma 4 31B
├── NVIDIA NIM — Nemotron 3 Super 120B, Hermes 3 405B
├── Groq — Llama 3.3 70B (300+ tok/s), Qwen3 32B
└── Google AI Studio — Gemini 2.5 Pro (1M ctx)
```

---

## Key Insight: The "KG" Is Qdrant, Not Neo4j

Antonio's "knowledge graph as a map of the codebase" is implemented as:
1. **Codebase → chunks → BGE-M3 embeddings → Qdrant** (semantic code search)
2. **Agents query Qdrant** before any refactor to find all related functions/docs
3. **Redis** caches frequent queries so repeat agent calls are instant
4. **Cold storage** = files on disk, managed by bash scripts on a cleanup schedule

This is deliberately NOT a graph database. The "graph" is the conceptual relationship map — the implementation is a vector index optimized for fast similarity search.

**Optional upgrade:** Add **Graphiti** on top for temporal/episodic memory (remembers WHEN code changed and WHY), but this is not required for the base Antonio stack.

---

*Last updated: 2026-05-11. Sources: LinkedIn post Jul 2024, Perplexity "Top Multi-Agent Frameworks" Jul 2024, DGX Spark forum (NotebookLM), Bluefin OS hardware profile.*
