# **FUTURE CONTEXT: AI Hub Manager (Antonio Stack)**

**Target Environment:** WSL2 (Ubuntu) / Windows 11 Host  
**Hardware Constraint:** RTX 3070 Ti (8GB VRAM) / 32GB System RAM

## **Intended Role**

The Hub Manager serves as the single-pane-of-glass control plane for a private, workstation-native grey-hat cybersecurity framework. Its ultimate purpose is to orchestrate the sequential, VRAM-constrained hot-swapping of local LLMs (e.g., Qwen2.5-Coder, WizardLM-Uncensored), manage LiteLLM routing fallback chains, and oversee the execution of AI-generated exploit and fuzzing payloads. Because the system operates under an absolute 8GB VRAM ceiling, models cannot run concurrently. The Hub Manager bridges Human-In-The-Loop (HITL) oversight with autonomous agentic execution pipelines, ensuring untrusted code is executed strictly within isolated, network-denied Docker sandboxes without locking up host resources.

## **Actor Map**

* **Human Operator (via Vue 3 UI):** Manages routing logic, approves/rejects HITL execution gates (e.g., "SYSTEM PAUSED: HUMAN OVERRIDE REQUIRED"), and reviews structured vulnerability/execution reports.  
* **Orchestrator (Hub Manager FastAPI backend itself):** The backend IS the orchestrator. It handles orchestration logic directly via standard REST polling + background tasks. (OpenClaw is deprecated — accidental fragment, do not implement.)  
* **Inference Gateway (LiteLLM / Ollama):** Receives state commands from the Hub Manager to flush VRAM or load specific GGUF models sequentially.  
* **Sealed Execution Sandbox (WSL2 Docker Daemon):** Receives code artifacts from the Hub Manager to execute in a zero-network, read-only environment, returning stdout/stderr logs and exit codes.

## **Resolved Architecture** (confirmed 2026-05-16)

* **VRAM hot-swap contract:** Backend sends a bare model tag (e.g. `qwen2.5-coder:7b`). Model inventory is a STATIC YAML/Markdown config (maps to `AVAILABLE_MODELS.md`) — no live Ollama querying for inventory.
* **5 Vue views (brutalist Win95/Replit CLIUI aesthetic, per Open Design system instructions):**
  * `Workspace` — main dashboard: Vuln Reports + sandbox test execution
  * `RouterGateway` — LiteLLM fallback chains + API routing rules
  * `SequenceCommander` (was SwarmCommander) — visualizer for HITL gates + sequential execution pipeline
  * `MemoryVault` — storage for generated payloads, ASTs, exploit scripts
  * `SystemHealth` — real-time VRAM allocation, latency, Ollama status
* **Sandbox run lifecycle (strictly linear):** `queued → generating_payload → pending_approval → executing_sandbox → done/failed`. HITL gate ALWAYS fires on `generating_payload → executing_sandbox` — a human must explicitly approve every generated exploit before the Docker daemon receives it.
* **Concurrency = strictly sequential.** NO parallelism. 8GB VRAM ceiling forces a sequential state machine — one model fully unloads before the next loads. The "swarm" is a baton-passing chain, time-sliced through one GPU. API + UI model a sequential queue, not a concurrent mesh.
* **Fuzzing logs:** Redis ring buffer hard-capped at **50MB per run**. UI streams live tail + retains final crash dump (exit code + stderr). Older in-run logs aggressively dropped. Critical: an unbounded WebSocket on an infinite-loop fuzzer would consume 32GB host RAM and crash the workstation.

## **Structural Constraints**

1. **Asynchronous Execution Hooks:** Sandbox execution and VRAM model swapping are high-latency operations (seconds to minutes). API endpoints managing agent actions MUST support async polling or WebSocket streaming. Do not use blocking synchronous requests.  
2. **HITL Gate Design:** API routes for agent execution must natively support pause/resume states (e.g., status: "pending\_approval") to accommodate future brutalist Human-In-The-Loop UI modals.  
3. **Stateful Hardware Tracking:** API contracts must account for system state payloads (e.g., VRAM allocation status, currently active model ID) to support sequential loading logic.  
4. **Agnostic Model Identifiers:** Field shapes for model routing must accept arbitrary string tags (e.g., local/qwen2.5-coder:7b-q5\_K\_M) rather than rigid enums, as the local model inventory will mutate frequently.  
5. **Strict Serialization:** Routing configurations and fallback rules must be strictly YAML/JSON serializable. Application-layer hardcoding of routing logic is prohibited.  
6. **Granular Error Contracts:** The backend must return structured error types distinguishing between "Inference Timeout," "VRAM Exceeded," and "Sandbox Execution Failure" so the UI can render accurate alert modalities.  
7. **UUID-based Run Tracking:** All execution sequences, approval queues, and sandbox runs must be keyed by UUIDs to prevent ID guessing and ensure cryptographic auditability.

## **Out of Scope for Current Build (Phase 8.1)**

* **DO NOT** implement actual Docker container sandboxing or OS-level process management.  
* **DO NOT** write logic to interact directly with the Ollama/vLLM daemon or attempt to flush host VRAM.  
* **DO NOT** build the OpenClaw integration layer, Neo4j/Qdrant memory persistence, or semantic document retrieval (RAG) pipelines.  
* **DO NOT** implement PostgreSQL schemas or migrations (the current stack relies on SQLite per work\_status.md; database migration is a Phase 9 concern).  
* **DO NOT** implement complex cross-encoder reranking or multi-network proxy isolation.

## **Resolved Decisions** (confirmed 2026-05-16)

* **Target environment = WSL2 / RTX 3070 Ti box.** `work_status.md` reflects a legacy bootstrapping phase on a CPU-only Fedora laptop. The Hub Manager is built FOR the GPU workstation. Scaffold the complete VRAM-state tracking, hot-swap hooks, and hardware-polling contracts.
* **Auth = single god-mode operator.** No RBAC. Scaffold a nullable `operator_id` field on approval/run records for future-proofing, but enforce single-admin architecture — no roles, no permission checks.
* **Payloads = cap body + stream logs.** Hard-cap API request body for structured data (ASTs, code artifacts) at **10MB**. Route all volatile execution logs (stdout/stderr from fuzzing) through WebSocket streaming — never the REST body.
* **WebSocket = ephemeral + buffered replay.** Connections are ephemeral and may die on container bounce. On reconnect, the frontend pulls the last N lines from a Valkey/Redis ring buffer (reuse the `metrics_plane` pattern already in the stack). No sticky sessions, no stateful reconnection handshakes.

### **INTEGRATION NOTE FOR CLAUDE HAIKU 4.5**

Read the Structural Constraints above and immediately apply them to your database schemas, API route parameters, and Vue component props for stack/ai-hub-manager/. Treat the "Out of Scope" section as an absolute boundary limit—do not write placeholder logic for Docker, VRAM management, or PostgreSQL. Build a lean, async-ready, extensible CRUD and routing interface that satisfies your current Phase 8.1 TDD requirements without over-engineering the actual execution mechanics. Acknowledge these boundaries and Continue Work.