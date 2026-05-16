---
project: LeafLink
type: reference
status: active
date: 2026-05-12
tags: [litellm, routing, inference, agents, models]
---

# LiteLLM: Complete Architecture & Operational Guide

## Overview

**LiteLLM** is a unified API router that abstracts away cloud provider differences and intelligently routes inference requests to the best available model based on task requirements and fallback chains.

In the Antonio stack, LiteLLM is the **single point of inference** for:
- **Agents** (Claude Code, memory consolidation, agentic reasoning)
- **Humans** (Open WebUI chat interface)

It runs in a Docker container on port `4000` and presents an **OpenAI-compatible `/v1` API**, so any OpenAI SDK client can use it with a one-line config change.

```python
# Agents do this once at startup:
client = OpenAI(
    api_key="your-master-key",
    base_url="http://litellm:4000/v1"  # Container → container
)

# Or from host machine:
client = OpenAI(
    api_key="your-master-key",
    base_url="http://localhost:4000/v1"  # Host → Docker
)

# Then use it like normal OpenAI:
response = client.chat.completions.create(
    model="Fast",  # Route to Fast tier
    messages=[{"role": "user", "content": "..."}]
)
```

---

## Architecture: 6 Tiers + Fallback Chains

LiteLLM routes requests through a **6-tier hierarchy** based on latency, cost, and reasoning needs. Each tier routes to different models; if a tier fails, it cascades through a fallback chain.

### Tier Breakdown

| Tier | Provider | Model | Best For | Latency | Cost | Reasoning |
|------|----------|-------|----------|---------|------|-----------|
| **Fast** | LM Studio (local) | Ministral 3-3B | Quick facts, simple queries | <1s | Free | None |
| **Code-Fast** | LM Studio (local) | Qwen2.5 Coder 3B | Fast code generation | <2s | Free | None |
| **Expert** | OpenRouter Free | Auto-selected | Hard reasoning, explanations | 3-10s | Free | Optional |
| **Heavy** | OpenRouter Free | Auto-selected + reasoning | Deep analysis, complex logic | 10-30s | Free | Required |
| **Code-Heavy** | OpenRouter Free | Auto-selected + reasoning | Complex algorithms, edge cases | 10-30s | Free | Required |
| **Hydra** (phi4, gemma3) | SUNY New Paltz | Various | Fallback reasoning, hosted backup | 2-8s | Free* | None |
| **NIM** (Llama 70B) | NVIDIA NIM | Llama 3 70B | Enterprise fallback | 3-5s | Paid | None |

---

## Configuration Structure

### Model List (docker-compose / config.yaml)

Each model in the list has:
1. **model_name** — how agents refer to it (`"Fast"`, `"Expert"`, etc.)
2. **litellm_params** — routing details (provider, auth, inference settings)

```yaml
- model_name: Fast
  litellm_params:
    model: openai/mistralai/ministral-3-3b  # Provider/full_model_id
    api_base: http://host.docker.internal:1234/v1  # LM Studio endpoint
    api_key: lm-studio  # Static key for local dev
    temperature: 0.2  # Low = deterministic (facts, code)
    max_tokens: 2048  # Enough for most responses
    timeout: 120  # 120s for cold LM Studio loads
    drop_params: true  # Silently drop unsupported params
```

### Key Parameters Explained

| Parameter | Purpose | Example |
|-----------|---------|---------|
| `model` | Full model identifier for the provider | `openai/mistral-7b` or `openrouter/openrouter/free` |
| `api_base` | Provider endpoint (overrides default) | `http://host.docker.internal:1234/v1` |
| `api_key` | Auth token; can be literal or `os.environ/VAR_NAME` | `os.environ/OPENROUTER_API_KEY` |
| `temperature` | Randomness; 0=deterministic, 1=creative | `0.2` (code), `0.5` (analysis) |
| `max_tokens` | Output length limit | `2048` (default), `8192` (reasoning) |
| `timeout` | Request deadline in seconds | `120` (slow), `10` (fast) |
| `drop_params` | Silently drop params the provider doesn't support | `true` |
| `merge_reasoning_content_in_choices` | Fold `<think>` from reasoning models into choices | `true` |
| `extra_body.reasoning.enabled` | Enable extended thinking on OpenRouter | `true` |

---

## Router Settings: Fallback Chains & Resilience

### Fallback Chains

When a model fails, LiteLLM routes to the next in the chain. This happens **per-request**, not globally:

```yaml
fallbacks:
  - {"Fast": ["Hydra-phi4", "Expert"]}  # Fast → phi4 → Expert
  - {"Code-Fast": ["Code-Heavy", "Expert"]}  # Code-Fast → Code-Heavy → Expert
  - {"Expert": ["Heavy", "Hydra-gemma3-12b"]}  # Expert → Heavy → Hydra
  - {"Heavy": ["Expert"]}  # Heavy → Expert
  - {"Code-Heavy": ["Code-Fast", "Expert"]}  # Code-Heavy → Code-Fast → Expert
  - {"Hydra-phi4": ["Hydra-gemma3-12b", "Expert"]}  # phi4 → gemma → Expert
```

**Example: Agent requests `Fast` tier**
1. LM Studio is up → **returns in <1s** ✓
2. LM Studio dies → **try Hydra-phi4** (3-5s) ✓
3. Hydra down → **try Expert** (OpenRouter, 5-10s) ✓
4. All fail → **error returned to agent**

### Resilience Settings

```yaml
router_settings:
  num_retries: 2  # Retry each model twice before fallback
  timeout: 600  # Hard 10-minute ceiling per request
  allowed_fails: 2  # 2 consecutive fails → cooldown
  cooldown_time: 30  # Seconds to exclude failed model
  retry_after: true  # Respect provider Retry-After headers
```

**Retry logic:**
- Request fails → retry same model (up to `num_retries`)
- After `num_retries` failures → cascade to fallback
- Model gets `allowed_fails` consecutive failures → exclude for `cooldown_time`
- Cooldown expires → re-enable and try again

---

## Tier Selection Guide: When to Use Which

### Use **Fast** (Ministral 3-3B, local, <1s)
- Fact lookups ("What is X?")
- Simple routing decisions
- Non-critical chat
- Testing (instant feedback loop)

### Use **Code-Fast** (Qwen Coder 3B, local, <2s)
- Generate small functions (<200 lines)
- Refactoring suggestions
- Bug identification
- Testing code changes rapidly

### Use **Expert** (OpenRouter Free, 5-10s)
- Multi-step reasoning ("how do I...?")
- Explanation generation
- Edge case analysis
- Deciding between approaches

### Use **Heavy** (OpenRouter + reasoning, 10-30s)
- Complex algorithm design
- Security analysis
- Math proof / derivation
- When Expert ran out of context

### Use **Code-Heavy** (OpenRouter + reasoning, 10-30s)
- Algorithm correctness proof
- Complex refactoring across files
- Performance optimization analysis
- Deciding on major architecture

### Use **Hydra** (SUNY New Paltz, 3-8s)
- Hosted backup when local is down
- Fallback for reasoning when cloud fails
- No reasoning needed, just more capable than Fast

### Use **NIM** (NVIDIA Llama 70B, 3-5s)
- Enterprise fallback (paid)
- Very high quality needed
- Capacity planning (load balancing across tiers)

---

## How Agents Use LiteLLM

### Claude Code / Memory Consolidation Flow

**Initialization:**
```python
from openai import OpenAI

client = OpenAI(
    api_key=os.environ["LITELLM_MASTER_KEY"],
    base_url="http://litellm:4000/v1"
)
```

**Make a request:**
```python
response = client.chat.completions.create(
    model="Fast",  # Route request to Fast tier
    messages=[
        {"role": "user", "content": "Summarize this code"},
    ],
    max_tokens=1024,
    temperature=0.2,
)
print(response.choices[0].message.content)
```

**What happens inside LiteLLM:**
1. Request arrives at `POST /v1/chat/completions`
2. LiteLLM looks up `"Fast"` in model_list → finds Ministral 3-3B
3. Forwards to LM Studio at `http://host.docker.internal:1234/v1`
4. LM Studio responds with completions
5. LiteLLM returns to client (no transformation)

**Error handling:**
```python
from openai import APIError, APIConnectionError

try:
    response = client.chat.completions.create(
        model="Fast",
        messages=[...],
    )
except APIConnectionError:
    # LiteLLM couldn't reach any model in Fast → fallbacks
    # Log and retry with explicit tier escalation
    response = client.chat.completions.create(
        model="Expert",  # Jump directly to reasoning
        messages=[...],
    )
except APIError as e:
    # All tiers exhausted; request failed
    raise
```

---

## How Humans Use LiteLLM

### Open WebUI Integration

Open WebUI is a **web chat interface** that talks to LiteLLM:

```yaml
# docker-compose.yml
openwebui:
  environment:
    OPENAI_API_BASE_URL: http://litellm:4000/v1
    OPENAI_API_KEY: ${LITELLM_MASTER_KEY}
```

**Human workflow:**
1. Open http://localhost:3000 (Open WebUI)
2. Select a model from the dropdown (Fast, Expert, Code-Fast, etc.)
3. Type a message → Open WebUI sends to LiteLLM at `http://litellm:4000/v1/chat/completions`
4. LiteLLM routes to the selected tier → response streams back
5. Rendered in the UI with markdown, code syntax highlighting, reasoning blocks

**Reasoning models are special:**
- When Heavy or Code-Heavy is selected, OpenRouter returns a `<think>` block
- LiteLLM's `merge_reasoning_content_in_choices: true` converts it into a displayable format
- Open WebUI renders it as a collapsible "thinking" section

---

## API Endpoints & Usage Patterns

LiteLLM exposes **OpenAI-compatible** endpoints:

### Chat Completions

```http
POST /v1/chat/completions
Content-Type: application/json
Authorization: Bearer {LITELLM_MASTER_KEY}

{
  "model": "Fast",
  "messages": [
    {"role": "user", "content": "Hello"}
  ],
  "max_tokens": 1024,
  "temperature": 0.7,
  "stream": false
}
```

**Response:**
```json
{
  "id": "chatcmpl-...",
  "object": "chat.completion",
  "created": 1234567890,
  "model": "Fast",
  "choices": [
    {
      "index": 0,
      "message": {
        "role": "assistant",
        "content": "Hello! How can I help?"
      },
      "finish_reason": "stop"
    }
  ],
  "usage": {
    "prompt_tokens": 10,
    "completion_tokens": 15,
    "total_tokens": 25
  }
}
```

### Streaming Completions

```http
POST /v1/chat/completions
{
  "model": "Expert",
  "messages": [...],
  "stream": true
}
```

**Response:** Server-sent events (SSE), one JSON object per line:
```
data: {"choices":[{"delta":{"content":"Hello"},...}]}
data: {"choices":[{"delta":{"content":" there"},...}]}
...
data: [DONE]
```

### List Models

```http
GET /v1/models
Authorization: Bearer {LITELLM_MASTER_KEY}
```

**Response:**
```json
{
  "object": "list",
  "data": [
    {"id": "Fast", "object": "model", "owned_by": "litellm"},
    {"id": "Code-Fast", "object": "model", "owned_by": "litellm"},
    ...
  ]
}
```

---

## Configuration Details: The Fine Print

### LM Studio Local Setup

LiteLLM expects LM Studio running on the **host machine** at `http://localhost:1234/v1`.

**Inside the Docker container**, this is reachable as `http://host.docker.internal:1234/v1` (thanks to `extra_hosts` in docker-compose).

**Critical:** The model name in `config.yaml` must **exactly** match what LM Studio reports:

```bash
# On host, check what's loaded:
curl http://127.0.0.1:1234/v1/models | jq '.data[].id'

# Output:
# mistralai/ministral-3-3b
# qwen2.5-coder-3b-instruct-...
```

If the name in `config.yaml` doesn't match (e.g., `openai/mistral-7b` when LM Studio has `mistralai/ministral-3-3b`), LM Studio returns 404 and silently falls back to cloud models.

### OpenRouter Free Tier

OpenRouter's `openrouter/free` is a **meta-model** that auto-selects the best available free model from OpenRouter's catalog. As of May 2026, this rotates between:
- Claude 3.5 Sonnet
- Mistral Large
- Qwen QwQ-32B (reasoning)

**Limitations:**
- No pre-call checks (context window validation disabled in router_settings)
- Reasoning models return `<think>` blocks that must be merged
- Rate limits are shared; burst usage gets throttled

### Environment Variables

Required in `.env` file (gitignored):

```bash
LITELLM_MASTER_KEY=sk-....  # Any string; auth all requests
OPENROUTER_API_KEY=sk-or-...  # OpenRouter API key for Expert/Heavy
OPENWEBUI_SECRET_KEY=...  # Open WebUI session key
HYDRA_SESSION_TOKEN=...  # SUNY Hydra auth (if using)
NVIDIA_NIM_API_KEY=...  # NVIDIA NIM auth (if using)
```

---

## Debugging & Common Issues

### Issue: "Fast is buggy" (returns empty/nonsense)

**Symptom:** Fast tier requests return short, incoherent responses.

**Root cause:** LM Studio model name mismatch → falls back silently to Expert (reasoning model) → Expert's reasoning is incomplete → returned half-finished.

**Fix:**
```bash
# 1. Check LM Studio's actual model name
curl http://127.0.0.1:1234/v1/models

# 2. Update config.yaml to match exactly:
- model_name: Fast
  litellm_params:
    model: openai/[EXACT_NAME_FROM_STEP_1]

# 3. Restart LiteLLM container
docker restart stack-litellm
```

### Issue: Request hangs for 120+ seconds

**Symptom:** Requests timeout even though models are running.

**Root cause:** Cold model load in LM Studio (first request loads 3GB model into VRAM), or network timeout between Docker and host.

**Fix:**
1. Warm up LM Studio: `curl http://127.0.0.1:1234/v1/models`
2. Increase timeout in config.yaml: `timeout: 180` (3 minutes)
3. Check Docker host networking: `docker exec stack-litellm curl http://host.docker.internal:1234/v1/models`

### Issue: All tiers fail, Expert returns "rate limited"

**Symptom:** Fallbacks cascade all the way to Expert, which returns 429 (rate limit).

**Root cause:** OpenRouter free tier has strict rate limits; high-frequency requests exhaust quota.

**Fix:**
1. Reduce request frequency or batch requests
2. Use **local tiers first** (Fast, Code-Fast) for non-critical requests
3. Set up NIM tier if available (paid, no rate limits)
4. Add cooldown between Expert requests

### Issue: Reasoning models don't show `<think>` in Open WebUI

**Symptom:** Heavy/Code-Heavy selected, but no reasoning block appears.

**Root cause:** Either `merge_reasoning_content_in_choices` is false, or Open WebUI version doesn't render it.

**Fix:**
```yaml
# In config.yaml, ensure both are set:
general_settings:
  merge_reasoning_content_in_choices: true

router_settings:
  merge_reasoning_content_in_choices: true
```

---

## Performance Tuning

### Latency vs Quality Trade-offs

| Goal | Strategy |
|------|----------|
| **Fastest feedback (testing)** | Always use Fast; temp=0.1 |
| **Best code quality** | Use Code-Heavy; temp=0.2 |
| **Best reasoning** | Use Heavy; temp=0.45 |
| **Cost optimal** | Use Free tiers only; set cooldown=60 |
| **Production (human-facing)** | Expert primary; Heavy fallback |

### Token Budget Tuning

```yaml
# Conservative (< 2K output):
max_tokens: 2048

# Verbose (4K output):
max_tokens: 4096

# Very thorough (8K with reasoning):
max_tokens: 8192
```

Larger budgets allow longer outputs but increase latency and cost.

### Temperature Tuning

```yaml
# Deterministic (code, facts):
temperature: 0.1 - 0.2

# Neutral (general chat):
temperature: 0.5 - 0.7

# Creative (brainstorming):
temperature: 0.8 - 1.0
```

---

## Integration with Memory Stack

### Consolidation Flywheel

Memory consolidation uses LiteLLM for the 5% of facts that require LLM judgment:

```python
from openai import OpenAI

embedder = OpenAI(base_url="http://litellm:4000/v1")

# Stage 2: canonicalize ambiguous cluster (requires judgment)
def canonicalize_with_llm(cluster_texts):
    response = embedder.chat.completions.create(
        model="Expert",  # Use reasoning tier
        messages=[{
            "role": "user",
            "content": f"Pick the clearest version:\n" + "\n".join(cluster_texts)
        }],
        max_tokens=100,
    )
    return response.choices[0].message.content
```

### SLO Routing Decision

Router classsifies incoming queries:

```python
# Use Fast for quick routing
response = client.chat.completions.create(
    model="Fast",
    messages=[{
        "role": "user",
        "content": f"Classify intent: {query}"
    }],
    max_tokens=50,
    temperature=0.1,
)
intent = response.choices[0].message.content
```

---

## Deployment & Operations

### Checking Container Health

```bash
# Is LiteLLM running?
docker ps | grep litellm

# Check logs:
docker logs stack-litellm

# Test API:
curl -H "Authorization: Bearer {key}" \
  http://localhost:4000/v1/models

# Verify model availability:
curl http://localhost:4000/v1/models | jq '.data[].id'
```

### Docker Networking

LiteLLM runs on the external network `memory-stack_llm-net`:

```bash
# Create network if missing:
docker network create memory-stack_llm-net

# Check connectivity:
docker network inspect memory-stack_llm-net
```

### Resource Limits

From docker-compose (Phase 8 Hub Manager):
```yaml
resources:
  limits:
    cpus: "1.0"
    memory: "512M"
```

LiteLLM itself uses ~50-100M; the rest buffers for request processing.

---

## Future: Phase 8 Hub Manager Integration

Task 8 will add a **FastAPI Hub** that:
1. Exposes LiteLLM as part of the `routing` router
2. Logs all LLM calls (cost, latency, token usage)
3. Implements request queuing for rate-limited tiers
4. Provides metrics via `/metrics` endpoint for SystemHealth view
5. Allows tier selection via Vue UI sliders (interact with Murakkab SLO logic)

The Hub will sit between agents and LiteLLM:

```
Agent → Hub (/routing/complete) → LiteLLM → Model
         └─ logs, rates, queuing
```

---

## Summary: Request Flow Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│ AGENT (Claude Code)  or  HUMAN (Open WebUI)                     │
│ Creates request: model="Fast", messages=[...]                   │
└──────────────┬──────────────────────────────────────────────────┘
               │ POST /v1/chat/completions
               │ api_key={LITELLM_MASTER_KEY}
               ▼
┌──────────────────────────────────────────────────────────────────┐
│ LITELLM (port 4000)                                              │
│ 1. Look up "Fast" in model_list                                 │
│ 2. Found: openai/mistralai/ministral-3-3b                       │
│ 3. Forward to http://host.docker.internal:1234/v1              │
└──────────────┬──────────────────────────────────────────────────┘
               │ Timeout? Failure? → Try fallback (Hydra-phi4)
               ▼
┌──────────────────────────────────────────────────────────────────┐
│ LM STUDIO (port 1234, host machine)                              │
│ Runs: Ministral 3-3B, Qwen Coder 3B                             │
│ Returns: chat completion                                         │
└──────────────┬──────────────────────────────────────────────────┘
               │ Response
               ▼
┌──────────────────────────────────────────────────────────────────┐
│ LITELLM                                                          │
│ Merge reasoning (if applicable), format as OpenAI response      │
└──────────────┬──────────────────────────────────────────────────┘
               │ {choices: [{message: {content: "..."}}]}
               ▼
┌──────────────────────────────────────────────────────────────────┐
│ CLIENT (Agent or Open WebUI)                                     │
│ Receives response, continues processing                          │
└──────────────────────────────────────────────────────────────────┘
```

---

## References

- **LiteLLM Docs:** https://docs.litellm.ai
- **Config Format:** https://docs.litellm.ai/docs/routing_strategies
- **OpenAI SDK:** https://platform.openai.com/docs/libraries
- **Docker Compose Setup:** `stack/docker-compose.yml` (this repo)
- **Model Config:** `stack/litellm/config.yaml` (this repo)
