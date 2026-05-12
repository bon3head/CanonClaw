# vextra — code track

**Paper:** *Vextra: A Unified Middleware Abstraction for Heterogeneous Vector Database Systems* (arXiv 2601.06727)
**Track:** `code` — Paper2Code reference repo → port test-first.
**Codegen:** `bash scripts/paper2code_generate.sh vextra` → `papers/agentic-stack/generated/vextra_repo/`
**Ports to:** `memory-stack/src/retrieval/vextra_adapter.py` (+ `test_vextra_adapter.py`); then opt-in `client: VextraClient | None` in `MemoryManager`/`CrossSearch` (non-breaking — direct qdrant-client path stays default).
**Core to extract:** **Adapter pattern** middleware — `IVextraAdapter` ABC (`create_collection / upsert / search / delete`); concrete `QdrantAdapter` wrapping `qdrant-client`; `AdapterRegistry.register('qdrant', QdrantAdapter)`; `VextraClient.connect({provider, url})` injects the adapter. **Common vector data model** + standardized API contract (connection & collection management). **Query AST translation** — a `Query` dataclass → `to_ast() → dict` → `QdrantAdapter.translate(ast) → qdrant filter` (handle heterogeneous/advanced features gracefully — e.g. dim-mismatch, unsupported filter ops degrade rather than crash). Error unification across backends. See implementation plan Phase 4 (step 4.4).
