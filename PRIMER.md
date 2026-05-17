# Antonio Stack Stage 3 — Project PRIMER (Deep Architectural Authority)

This document is the **definitive deep-context repository** for the Antonio Stack, a local-first, workstation-native AI control plane designed for grey-hat cybersecurity research. You are currently building the **AI Hub Manager**, the project's central high-fidelity orchestrator.

## 🚀 Mission & Grey-Hat Context: AI Hub Manager
The Hub Manager is a FastAPI + Vue 3 application that serves as the "single pane of glass" for model orchestration, tiered memory management, and secure sandbox execution. Unlike a general-purpose chat UI, this system is purpose-built to manage **autonomous exploit-generation swarms**. It handles high-latency inference, generates executable code artifacts (ASTs, scripts), and oversees their execution in network-denied environments.

### 🏗️ Hardware-First Architecture & VRAM Guardrails
- **Target Platform**: WSL2 (Ubuntu 22.04+) on a Windows 11 host with an **RTX 3070 Ti (8GB VRAM)** and 32GB System RAM.
- **Strict Sequential Mandate**: The 8GB VRAM ceiling is a hard physical bottleneck. Concurrent model execution is physically impossible without context thrashing or OOM errors. The system MUST enforce a **strictly sequential baton-passing chain**:
    1. **Stage 1 (Generation)**: Model A (e.g., Qwen-Coder) loads into VRAM -> generates payload/exploit -> unloads fully.
    2. **Stage 2 (Audit)**: Model B (e.g., Llama-Guardian) loads -> audits generated artifacts -> unloads fully.
- **Resource Ceiling**: The Hub Manager container is hard-capped at **512MB RAM** via Docker Compose to preserve the remaining RAM for the inference backend and sandboxes.
- **Dependency Isolation Strategy**: 
    - **No-Torch Policy**: NEVER import `torch`, `transformers`, or the full `memory-stack` library in the Hub Manager backend.
    - **Hybrid Implementation**: High-value pure-Python logic (e.g., `slm_classifier.py` and `slo_optimizer.py`) is **vendored verbatim** into `backend/vendor/`. All heavy infrastructure (Qdrant, Redis, LiteLLM) is reached via direct REST or async clients.

### 📜 Agentic Completion Contract (`AGENTIC_CONTRACT.md`)
Autonomous execution is governed by a rigid bilateral contract:
1. **TDD Atomicity**: Tests are written red-first (checked for correct failure), followed by minimal implementation. No code advances without a green suite using mocks (`fakeredis`, `respx`) for zero-network dependency.
2. **Fact Alignment**: The `.facts` sheet is the source of truth. Every implementation gate requires a `facts check` pass. Facts are promoted `@spec` → `@implemented` only with empirical evidence.
3. **Independent Review**: Major phase completions (8.6, 9, 10) require an independent subagent peer-review.

### 🧠 Mathematical Frameworks (Stage 3 Algebra)
The Antonio Stack is built on 11 agentic-AI research papers. You must maintain the mathematical integrity of these implementations:
- **`elephantbroker` (arXiv 2603.25097)**: Implements 11-dimension competitive scoring (salience, recency, coherence, etc.) and a **9-stage consolidation flywheel** (Cluster → Canonicalize → Strengthen → Decay → Archive → Blacklist → Promote → Refine → Verify).
- **`memory-context` (arXiv 2509.25250)**: Intelligent decay formula `S(Mi)=αRi+βEi+γUi`, splitting memory into Working, Episodic, and Semantic tiers.
- **`hippocampus`**: Uses d-bit sign signatures and **POPCOUNT Hamming-ball recall** for Dynamic Wavelet Matrix binary indexing.
- **`deptex`**: Evaluates Execution Path Dominance via `EPD=W_entry·α^d` to propagate risk across dependency graphs.
- **`vextra`**: Employs the **Adapter Pattern** (`IVextraAdapter`) to translate AST queries into vector-DB native formats, abstracting the storage layer from the agent logic.

### 🎨 Frontend & UX Philosophy
- **Aesthetic**: Brutalist Win95 / Replit CLIUI derived from `datascape-spa.html`.
- **System**: Uses `design-extract-output/antonio-tokens.css` for semantic consistency. All components MUST reference `var(--color-*)` variables rather than hardcoded hex values.

### 🤖 Knowledge Ecosystem
- **NotebookLM Context**: Use `nlm` to query the "LinkedIn" notebook (`2f5df96f-40a8-46ba-8b44-5b540f4456cf`) for deep logic.
- **Inference Hierarchy**: `Fast` (Ministral 3-3B) for routing; `Code-Fast` (Qwen2.5 Coder 3B) for refactoring; `Expert/Heavy` (OpenRouter) for complex reasoning.
