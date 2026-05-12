# hippocampus — code track

**Paper:** *Hippocampus: An Efficient and Scalable Memory Module for Agentic AI* (arXiv 2602.13594)
**Track:** `code` — Paper2Code generates a reference repo; we port test-first into `memory-stack`.
**Codegen:** `bash scripts/paper2code_generate.sh hippocampus` → `papers/agentic-stack/generated/hippocampus_repo/`
**Ports to:** `memory-stack/src/memory/tiered/dwm_index.py` (+ `test_dwm_index.py`)
**Core algorithm to extract:** per-token d-bit random-indexing **signature** `s_i[k] = 1 if e_i[I_i[k]] > 0 else 0`; query keyword → d-bit `s_q`; keep candidate iff `HammingDist(s_q, s_i) = POPCOUNT(s_q XOR s_i) ≤ r`. **Dynamic Wavelet Matrix** = wavelet-matrix index over the signatures supporting *append* (dynamic construction) + Hamming-ball recall. See implementation plan Phase 3 (steps 3.2) for the target API. See also paper §"Dynamic Wavelet Matrix", §"Memory Recall with Dynamic Wavelet Matrix", §"Random Indexing and Hamming Ball", appendix F (time/space complexity).
