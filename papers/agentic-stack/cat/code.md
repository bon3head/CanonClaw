# cat — code track

**Paper:** *Creative Adversarial Testing (CAT): A Novel Framework for Evaluating Goal-Oriented Agentic AI Systems* (arXiv 2509.23006)
**Track:** `code` — Paper2Code reference repo → port test-first.
**Codegen:** `bash scripts/paper2code_generate.sh cat` → `papers/agentic-stack/generated/cat_repo/`
**Ports to:** `memory-stack/src/consolidation/gai_evaluator.py` (+ `test_gai_evaluator.py`); used by the flywheel QA loop.
**Core to extract:** **Goal Achievement Index** `GAI = Σ(w_i·T_i·G_i) / Σ(w_i·T_i)`, with `T_i, G_i ∈ [0,1]`, `Σ w_i = 1` (T = task completion, G = goal alignment, w = task weight). **Integration metric** `I(c,f) = λ1·Q + λ2·C + λ3·P`, `Σ λ_i = 1` (Q quality, C cost/coverage, P performance). Plus: Goal-Task Alignment Mechanism, Pattern Recognition System, the 4-phase methodology (Strategic Decomposition → Baseline Assessment → … → Adaptive Optimization). Match the worked numbers in the paper's results tables in the unit tests. See implementation plan Phase 6 (step 6.3).
