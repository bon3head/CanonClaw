# software-defined-agentic-serving (SDAS) — logic extraction

**Paper:** *Software-Defined Agentic Serving* (arXiv 2601.03197)
**Track:** `logic.md` (architecture pattern, no codegen)
**Drives:** the three-plane split of the Hub Manager + `src/telemetry/metrics_plane.py` design + the agent "knob" interface.

## Core idea (SDN analogy)

Today's agent serving statically encodes parameters (batch vs stream, routing, priorities). Make it **programmable and system-aware** instead: a centralized control plane reads runtime state and reconfigures communication/serving knobs to hit operator intent — exactly how SDN opened up black-box switches.

Three components:

### 1. Control plane
- **System-wide visibility:** has access to *all* telemetry the metrics plane exposes (system load, app-level perf, request metadata).
- **Rich control surface, deep enough for agent-level actions:** e.g. on overload it can reroute a request — and if the request depends on KV-cache state, it can *transfer that state* during handoff instead of recomputing.
- **Rules, not micromanagement.** Controller installs two rule kinds on each node's shim:
  - *Agent-level rules* — default comm mode for a pipeline (batch vs stream; admit only high-priority under load).
  - *Request-level rules* — per-request routing (switch which instance handles a request; block a speculative request until resources free).
- **Agent/tool hooks:** at launch each agent/tool registers the control APIs + params it supports (pause, throttle, transfer-state, reprioritize).
- **Standardized knob interface — just two functions** (Table 1 of the paper): `set(param_name, value)` and `reset(param_name)`. At registration the agent advertises its knobs; the controller calls `set('max_num_seqs', 4)` and the agent's *shim layer* maps that to its internal API (e.g. vLLM's `max_num_seqs`). Separation of concerns: controller scales/evolves freely; each workflow author writes the shim once.
- **Intent-driven control as state management:** controller polls → populates a logical state store → operator-written control logic gets a view of state and drives the data plane until observed state → target state. Example: "p90 latency of interactive requests ≤ SLO" ⇒ poll those latencies ⇒ (a) demote background agents to sync mode, (b) reallocate GPU slots, (c) transfer session context for critical requests, repeat until met.

### 2. Metrics plane
Goals: (1) low-latency, low-overhead access to GPU/CPU util, memory pressure, queue lengths per node; (2) app-aware telemetry incl. per-request latency; (3) flexible aggregation (TTFT measured once/query, TPT every token — needs custom agg functions); (4) *semantic* understanding of metrics (controller must know "high GPU util = good when maximizing throughput, lots of context switching = bad").
Design: **two-tier** —
- **Local collectors** per node gather system-level (hardware/kernel/runtime) + app-level (tool usage, response times) into lightweight shared-memory structures.
- **Centralized polling** by the control plane fetches on demand (no constant streaming; coordinated cross-node collection when needed).
- **Custom aggregation functions** registered per metric.
- Semantics: each metric ships a small JSON/YAML spec (or a natural-language docstring on the collector fn that an LLM turns into a spec).

### 3. Configurable data plane
A shim between high-level agent protocols (A2A, MCP, ACP) and the socket/transport layer. Exposes externally-controllable knobs: message granularity (token-stream vs message-batch), priorities, pacing. Under high load → message-level sends to amortize inference cost; under interactive load → token streaming for latency. Don't reinvent agent protocols — wrap them.

### Strawman result (why it matters)
Prototype on Google A2A + gRPC comm lib + load-tracking metrics plane: dynamic comm-strategy switching converged on the best mechanism; with a vLLM KV-cache transfer hook, *hints* (controller preemptively warns the receiving agent) ran 1.8× faster than no hints, and 2.3× faster than no load balancing.

## Map to our codebase

- **Metrics plane → `memory-stack/src/telemetry/metrics_plane.py`** — `MetricsPlane(redis_url)`: `record(name, value)` into a capped Redis ring buffer; `snapshot() → {name: {latest, count, mean, max}}`. (Our "local collectors" = each service writes to Redis; "centralized polling" = the Hub backend reads.)
- **Control plane → `stack/ai-hub-manager/backend/`** — the WS `/ws/telemetry` loop *is* the polling loop; the Router/Gateway view's SLO sliders are the "operator intent → control logic → reconfigure" path; `routers/swarm.py` intervene = request-level rules; `routers/engine.py` hot-swap = an agent-level knob (`set`-style).
- **Knob interface** — when we later expose pipeline/agent controls, give each a `set(param,value)` / `reset(param)` shim rather than bespoke endpoints.
- We are single-node, so "transfer KV cache across instances" is out of scope; the *batch-vs-stream toggle* and *admit-under-load* rules are in scope and trivially cheap.
