# deptex — code track

**Paper:** *DEPTEX: Organization-First, Open Source Dependency Risk Monitoring* (arXiv 2605.00179)
**Track:** `code` — Paper2Code reference repo → port test-first.
**Codegen:** `bash scripts/paper2code_generate.sh deptex` → `papers/agentic-stack/generated/deptex_repo/`
**Ports to:** `memory-stack/src/telemetry/epd_analyzer.py` (+ `test_epd_analyzer.py`); feeds the Hub's System Health "EPD alerts".
**Core to extract:** **Execution Path Dominance** `EPD = W_entry · α^d` (W_entry = entry-point weight, α ≈ 0.85, d = path hop count / depth from entry to the affected node); a node flagged `is_sanitized` ⇒ `EPD = 0.0`. **Typed Property Graph** abstraction for the dependency graph + integrity constraints + risk-propagation/governance rules ("Programmable Governance" pillar). Use it as a blast-radius score for observability — given a dependency/call graph, BFS shortest hops from an entry to a sink → EPD. See implementation plan Phase 7 (step 7.1).
