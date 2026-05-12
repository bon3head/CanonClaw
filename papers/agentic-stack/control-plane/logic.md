# control-plane — logic extraction

**Paper:** *Control Plane as a Tool: A Scalable Design Pattern for Agentic AI Systems* (arXiv 2505.06817)
**Track:** `logic.md` (design pattern, no codegen)
**Drives:** the AI Hub Manager FastAPI backend — model it explicitly as a control plane the agents/UI call through.

## The pattern in one line

Expose **one** tool to the agent (`control_plane(intent)`); hide all tool selection, routing, validation, governance, and personalization behind it. The set of registered tools = "Tools Layer"; the agents bound to the control plane = "Agentic Layer".

## Request sequence (the contract to implement)

1. **Request Router** — decode the incoming request (from an API endpoint or CLI), route it inward.
2. **Input Validator** — check inputs against a *validation registry* for data integrity, safety, alignment. Reject on violation.
3. **Intent Resolver** — infer the calling agent's intention → identify the candidate tool(s)/toolset.
4. **Routing Handler** — given the resolved intent, pick the concrete tool(s) (which may themselves be agents) and the *sequence* of invocations.
5. **Invocation Module** — actually call the selected tool/agent; **log the interaction**.
6. **Output Validator** — re-validate the consolidated tool output against the same registry (compliance/regs) before returning.
7. **Return** the validated result to the calling agent.
8. **Feedback Module** (optional but recommended) — fold user feedback back in so tool selection + invocation order get personalized per user/task.

Routing logic in step 3–4 may use: semantic similarity, user context, policy filters, user preference, tool metadata.

## Design goals (acceptance criteria for the Hub backend)

- **Modularity** — add/remove/modify tools without touching agent code or prompts.
- **Dynamic selection** — invocation chosen at runtime from task requirements / metadata / user profile / history.
- **Governance & observability** — every tool call auditable; org/safety policies enforced at input *and* output.
- **Cross-framework portability** — pattern is framework-agnostic.
- **Developer usability** — agent binds to exactly one tool interface.
- **Personalization** — selection policy learns from feedback / task success.

## Implementation note from the paper

Can be realized either as an agentic component (LLM-driven router — more flexible/extensible, more expensive) or as plain microservices (cheaper, simpler, less flexible). For the Hub Manager: microservices style (FastAPI routers = the control-plane modules), with the *option* to drop an LLM into the Intent Resolver / Routing Handler later.

## Map to our codebase

- `stack/ai-hub-manager/backend/main.py` = the control-plane entrypoint (Request Router).
- `routers/*.py` = Invocation Modules (memory, routing, guard, swarm, engine, health).
- `deps.py` settings + a small `validation_registry` = Input/Output Validator rules.
- `routers/routing.py` already embodies "Routing Handler" for model tiers; `src/router/slm_classifier.py` is the Intent Resolver for chat routing.
- `routers/guard.py` = the governance hook (ties to magentic-ui Action Guard).
- Feedback Module = a Redis-backed feedback log the Router/Memory views can write to (future).

## Contrast with MCP (for the design doc)

MCP standardizes *tool invocation for a single LLM context* (schema-centric, typed interfaces). The control plane adds *orchestration, governance, and multi-agent extensibility* on top — it's not a replacement for MCP, it can sit above MCP-exposed tools.
