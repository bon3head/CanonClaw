# Antonio Stack: Agentic Research & Specification Mandates

This document serves as the primary governing instruction set for the Gemini CLI agent during the research and specification of the Antonio Stack agent harness.

## Core Mandates (Derived from RESEARCH_AGENTIC_CONTRACT.md)

1. **Architectural Specification Only**: NEVER output implementation code. Focus exclusively on file paths, JSON structures, Mermaid.js diagrams, and architectural pseudo-code.
2. **Local-First Sovereignty**: The architecture MUST be 100% local-first. No cloud telemetry, no forced alignment, and no third-party content filters.
3. **Bun Runtime Enforcement**: All UI/web stack components MUST specify `bun` as the package manager and runtime.
4. **AI Footprint Obscuration**: Every repository spec MUST include a `.gitignore` that hides AI-related prompts, materials, and memory files.
5. **Hardware Constraint (8GB VRAM)**: Designs must operate within an 8GB VRAM limit using WSL2 isolation and MoE token optimization.
6. **Red-Green Architectural Validation**: Every proposal must pass a conceptual TDD check (defining the failure mode, the architectural fix, and the verification method).

## Operational Workflow: The Master Contract Loop

The agent follows the 7-stage loop defined in `RESEARCH_AGENTIC_CONTRACT.md`:
- **Stage 1**: Competitive Ingestion & Pain Point Research (NotebookLM).
- **Stage 2**: Architectural Deconstruction of competitors.
- **Stage 3**: Superior Harness Synthesis.
- **Stage 4**: Specification Append.
- **Stage 5**: Adversarial Security & UX Review.
- **Stage 6**: Gap Identification & Patching.
- **Stage 7**: Final Validation & Commit.

## 16 Categorical Superiority Conditions (Mandates)
1. **Cryptographic Identity Anchor**: JWE dual-token validation preventing header spoofing.
2. **Normalized Boundary Guard**: Atomic FS Locking to mitigate TOCTOU race conditions.
3. **9-Stage Memory Flywheel**: TOP_K_LIMIT=4 to ensure cognitive stability without noise.
4. **SHA-256 Payload Binding**: Heredoc Sanitization preventing parameter tampering.
5. **Out-of-Band (OOB) HITL Routing**: Redis-backed approval queue preventing TUI deadlocks.
6. **Diagnostics Watchdog**: Proactive tracing and state-hang recovery over 120s.
7. **Hierarchical Memory Isolation**: Ephemeral worker agents guaranteeing 0.78% ASR.
8. **Exclusive Resource Claims**: Octopus pattern with time-bounded leases.
9. **Schema-Consistent KO Compiler**: Deterministic predicate extraction avoiding schema drift.
10. **DWM Semantic Hashing**: 31x faster bitwise context retrieval via POPCOUNT.
11. **Soft-Landing State Machine**: Monotonic counters preventing hard exception crashes.
12. **Pure Network-Namespace Isolation**: `network: "none"` enforcing Air-Gapped execution.
13. **Volatile Memory Decryption**: `Zeroizing<String>` protocols stopping disk side-channel leaks.
14. **Merkle Hash-Chain Audit Trails**: OpenFang ledgers making session tampering mathematically impossible.
15. **Provable Execution & Semantic Replay**: Signed execution proofs for transaction replay.
16. **Causal Dependency Mapping**: Orchestration DAGs exposing decision provenance.

- **NotebookLM MCP Authority**: The NotebookLM MCP ("Notebook Beta") is the primary cognitive engine for all codebase tracing, state-handoff analysis, and architectural deconstruction. It is tuned for deep, extensive code traces and is the definitive source of truth for competitive deconstruction.
- **Aggressive Querying**: Future agents must utilize the cross-notebook querying feature to extract AST patterns and execution paths across multiple notebooks simultaneously. Claims lacking direct code links (filenames, classes, AST patterns) are considered hallucinations and will fail validation.
- **Strictly Additive Memory**: The Knowledge Base (`CLAUDE_CODE_KNOWLEDGE_BASE.md`) must be treated as an append-only Write-Ahead Log (WAL). Summarization, compression, or deletion of existing architectural context is strictly forbidden and must be blocked by TDD invariants.

[STATE_CHECK COMPLETE: NOTEBOOKLM_AUTHORITY_CODIFIED]

