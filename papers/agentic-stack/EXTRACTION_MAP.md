# Agentic-Stack Paper Extraction Map

For each of the 11 papers we pick **one** extraction track:

- **`code`** — the paper contributes a concrete algorithm / data structure / formula
  that we want a *reference implementation* for. These go through Paper2Code
  (PaperCoder) → `papers/agentic-stack/generated/<slug>_repo/`, then are ported
  test-first into `memory-stack/`. Source for codegen is `json_clean/<slug>_cleaned.json`.
- **`logic.md`** — the paper contributes an architecture pattern / UX flow / declarative
  spec, not runnable math. We hand-extract the design contract into
  `papers/agentic-stack/<slug>/logic.md` and use it as a written reference only
  (no codegen). These also become sections in `docs/agentic-stack-design-specs.md`.

| slug | title (short) | track | drives in the stack |
|---|---|---|---|
| hippocampus | Hippocampus memory module | **code** | `src/memory/tiered/dwm_index.py` — Dynamic Wavelet Matrix binary signatures + POPCOUNT Hamming-ball recall |
| elephantbroker | ElephantBroker cognitive runtime | **code** | `src/consolidation/scoring_11dim.py` + `flywheel.py` — 11-dim competitive scoring, (1−1/e) greedy assembly, 9-stage consolidation |
| memory-context | Memory mgmt for long-running agents | **code** | `src/memory/tiered/decay.py`, `episodic.py`, `semantic.py` — intelligent decay `S(Mi)=αRi+βEi+γUi`, working/episodic/semantic split |
| cat | Creative Adversarial Testing | **code** | `src/consolidation/gai_evaluator.py` — Goal Achievement Index, integration metric `I=λ1Q+λ2C+λ3P` |
| deptex | DEPTEX dependency risk | **code** | `src/telemetry/epd_analyzer.py` — Execution Path Dominance `EPD=W_entry·α^d`, typed-property-graph risk propagation |
| vextra | Vextra vector-DB middleware | **code** | `src/retrieval/vextra_adapter.py` — adapter-pattern abstraction, AST query translation, adapter registry |
| magentic-ui | Magentic-UI HITL agents | **logic.md** | Hub Manager Workspace view: co-planning editor, progress-ledger execution loop, two-stage Action Guard |
| esapiens | eSapiens secure RAG | **logic.md** | Hub Manager persona builder (role-blocks), prompt-template library, stateless FastAPI orchestration, DEREK/THOR self-correction loop |
| control-plane | Control Plane as a Tool | **logic.md** | Hub Manager backend = control plane: request router → input validator → intent resolver → routing handler → output validator → feedback module |
| murakkab | Murakkab workflow orchestration | **logic.md** | `src/router/slo_optimizer.py` design: declarative spec vs. exec config, MILP filters (accuracy/latency/cost), SLO tiers (best/good/fair/basic) |
| software-defined-agentic-serving | SDAS | **logic.md** | control / metrics / data plane split; `src/telemetry/metrics_plane.py` two-tier collector; `set/reset` knob interface |

**Count:** 6 `code`, 5 `logic.md`.

The 6 `code` papers are run by `scripts/paper2code_generate.sh` (Phase 1 of the
implementation plan). The 5 `logic.md` files are written now (this commit) and are
the authoritative spec for Phases 5, 7, 8 of the plan.
