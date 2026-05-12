# memory-context — code track

**Paper:** *Memory Management and Contextual Consistency for Long-Running Low-Code Agents* (arXiv 2509.25250)
**Track:** `code` — Paper2Code reference repo → port test-first.
**Codegen:** `bash scripts/paper2code_generate.sh memory-context` → `papers/agentic-stack/generated/memory-context_repo/`
**Ports to:** `memory-stack/src/memory/tiered/decay.py`, `episodic.py`, `semantic.py`, `procedural.py` (+ matching tests).
**Core to extract:** **Intelligent Decay** — utility/salience `S(M_i) = α·R_i + β·E_i + γ·U_i`; recency `R_i = e^(−λ(t_now − t_i))` (half-life variant `r(t) = exp(−ln2/t½ · Δt)`); relevance `E_i = cos(v_i, v_task)`; user signal `U_i ∈ {0..N}` (0=forget, 1=neutral, N=retain). Low S → forget or distill→semantic; high S → keep. Working / Episodic (EM, time-indexed) / Semantic (distilled facts) memory split + smart summarization & consolidation; a user-centric visual memory-management interface (→ the Hub's Memory Vault view). The paper's §"Algorithm and Pseudo-Code" is the direct spec. See implementation plan Phase 3 (steps 3.1, 3.3–3.6).
