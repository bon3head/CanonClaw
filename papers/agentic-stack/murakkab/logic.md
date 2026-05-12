# murakkab — logic extraction

**Paper:** *Murakkab: Resource-Efficient Agentic Workflow Orchestration in Cloud Platforms* (arXiv 2508.18298)
**Track:** `logic.md` (declarative-orchestration + MILP design; we hand-build a small optimizer, no codegen of the full system)
**Drives:** `src/router/slo_optimizer.py` (the SLO-constrained tier selector) and the Router/Gateway view's SLO sliders.

## Core idea

Stop expressing workflows as opaque imperative sequences that hard-couple agent logic ↔ model ↔ hardware. Use a **declarative spec** that decouples *what* (tasks + dependencies) from *how* (model/hardware/params). A profile-guided optimizer + adaptive runtime then jointly configure execution to meet user SLOs at minimum resource cost. Reported wins: up to 2.8× less GPU, 3.7× less energy, 4.3× less cost, SLOs held.

## Three-phase workflow life-cycle

1. **Development** — developer writes a declarative spec: sub-tasks (NL descriptions) + optional data-flow edges; **no** config (no model choice, no resource allocation). Optionally pin preferences (specific LLM, hardware constraint) — those become *constraints* later. An LLM orchestrator with tool-calling maps each sub-task → an **executor** from a finite library, builds a **logical workflow** = a DAG (nodes = executors, edges = data flow), request-agnostic (no query text/payloads/SLOs). Orchestrator type-checks the DAG (source output types ↔ dest input types); on mismatch, regenerate with error feedback to the LLM; persistent errors → ask developer to revise.
   - **Executor** = one of: (1) an LLM config (fine-tune / few-shot / domain prompt); (2) a structured composition (self-reflection, LLM-debate built from multiple LLMs); (3) a tool (OpenCV frame extractor, web/file/computer-use, MCP tools — and classic ML models count as tools).
   - Each library entry exposes: a textual description, an interface spec, and a key-value list of configurable params (the "knobs", e.g. frame-extractor: `F` frames, `cores` CPU cores; LLM-debate: `D` debaters, `R` rounds, `model`).
2. **Optimization & deployment** — Profile-Guided: build offline **profiles**, two layers:
   - *Workflow profiles* — run representative workflows under combos of workflow-level knobs (e.g. STT on/off) and executor-level knobs (e.g. #frames); record **response quality, end-to-end latency, resource usage** (incl. prompt/completion tokens as a load proxy). Quality from open benchmarks (VideoMME, HumanEval, MATH...) or developer-curated eval sets or collected request/response pairs + user ratings; refreshed periodically.
   - *Model profiles* — per model, across software configs (tensor parallelism, prefill/decode separation) and hardware (GPU type, clock): latency (**TTFT** + **TPOT** for LLMs), energy, cost, across load levels. Profiled once per config, reused across workflows; new model/accelerator → profile on integration. Decoupling workflow ⊥ model profiles ⇒ workflows benefit from model updates immediately.
   - **Optimizer** turns logical workflow → executable workflow by choosing (1) workflow params, (2) model/tool per executor, (3) hardware + parallelism. For a request with SLOs on accuracy/latency/cost: **(a) filter out configs that fail the quality SLO → (b) use token distributions + model profiles to estimate latency & cost → (c) pick a config satisfying all SLOs, else return an infeasibility error.** Beyond single requests it does *system-wide* allocation: aligns configs across workflows for colocation/multiplexing.
3. **Execution** — request payload = {workflow id, input query/data, SLOs}; look up registry → submit executable workflow. Or send a NL query with no workflow → orchestrator decomposes into sub-tasks, maps each to an executor or existing workflow → composes on the fly. Background optimizer re-runs every **optimization epoch** (paper: 60 min) using prior-epoch state to project next-epoch load → reconfigures + updates the registry. An **auto-scaler** watches per-model-instance load over short windows (seconds–minutes) and scales out fast — prioritizing *avoiding SLO violations* over allocation optimality; keeps spare capacity for spikes; big workload/resource deviations trigger early re-optimization.

## SLO tiers (use these names verbatim)

Four tiers each for **quality** and **end-to-end latency**: `best`, `good`, `fair`, `basic` — corresponding to the **best, 95th, 80th, 50th percentile** values of accuracy / latency across all (workflow, model, hardware) configs.

## MILP formulation (what `slo_optimizer.py` implements, scaled down)

- **Inputs:** (1) workflow profiles → accuracy, token needs, SLO targets (latency, cost, accuracy); (2) model profiles → throughput, latency, energy, GPU requirement; (3) arrival patterns → request distribution per (workflow, SLO) pair; (4) resource constraints incl. cost limits.
- **Logic:** match each workflow to *feasible* model profiles (filters: drop configs with accuracy `a_c < τ_accuracy`; drop if `ℓTTFT_m + tokens_c · ℓTPOT_m > τ_latency`; enforce `Σ cost ≤ Cost_budget` and per-resource caps), then choose instance counts `n*_m` and workload distribution across instances. Key trick: **separate peak provisioning from average utilization** — provision GPUs for peak demand, but use average load to guide cost-efficient packing.
- **Objectives (selectable):** minimize energy, OR minimize cost, OR maximize accuracy given a cost budget.
- **Output:** a deployment plan — GPU instance counts per model profile + workflow→instance assignments, SLO-compliant. Paper solves it with Gurobi, 300 s time limit.

### Our scaled-down version (single laptop, no GPU)

- "Resources" = `{lmstudio_local, hosted_free}` (LM Studio CPU models vs. OpenRouter free meta-router / Hydra). Profiles in a new small `stack/router_profiles.yaml` (latency_ms TTFT/TPOT estimates, cost=0 for both but rate-limit budget for hosted, accuracy tier per tier name).
- `SLOOptimizer(profiles).select(decision, slo={'accuracy':τa,'latency_ms':τl,'cost':τc}) → SelectionResult{primary_tier, fallback_chain}` — build a tiny `pulp` LP applying the three Murakkab filters; infeasible ⇒ relax accuracy, then latency, log a warning. Re-optimization "epoch" maps to: re-read profiles when the user moves the SLO sliders in the Router/Gateway view (no 60-min cron needed).
