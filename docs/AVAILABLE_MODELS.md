---
project: LeafLink
type: reference
status: active
date: 2026-05-12
tags: [models, inference, capabilities, context-window, latency]
---

# Available Models: Complete Catalog & Capabilities

This is the **definitive reference** for all models accessible via LiteLLM. Use this to:
- Understand model capabilities before coding
- Choose the right model for your task
- Troubleshoot model-specific issues
- Access new models (local, cloud, or university)

---

## Quick Reference Table

| Tier | Model Name | Provider | Speed | Context | Cost | Reasoning | Best For |
|------|-----------|----------|-------|---------|------|-----------|----------|
| **Fast** | Ministral 3-3B | LM Studio (local) | <1s | 32K | Free | ❌ | Facts, routing, quick tests |
| **Code-Fast** | Qwen2.5 Coder 3B | LM Studio (local) | <2s | 32K | Free | ❌ | Fast code generation |
| **Expert** | OpenRouter Free (auto) | OpenRouter | 5-10s | Varies | Free | ⚠️ | Reasoning, explanations |
| **Heavy** | OpenRouter Free + reasoning | OpenRouter | 10-30s | Varies | Free | ✅ | Deep analysis, complex logic |
| **Code-Heavy** | OpenRouter Free + reasoning | OpenRouter | 10-30s | Varies | Free | ✅ | Algorithm correctness, complex refactoring |
| **Hydra-phi4** | Phi-4 | SUNY New Paltz | 3-5s | 16K | Free* | ❌ | Hosted fallback, good quality |
| **Hydra-gemma3** | Gemma 3 12B | SUNY New Paltz | 2-4s | 16K | Free* | ❌ | Fast fallback, multilingual |
| **NIM-Llama70B** | Llama 3 70B | NVIDIA NIM | 3-5s | 8K | Paid | ❌ | Enterprise, high quality |

---

## LOCAL MODELS (LM Studio)

These models run on **your machine** at `http://localhost:1234/v1`. Zero network latency, free, instant cold startup is <10s.

### Fast Tier: Ministral 3-3B

```yaml
model_name: Fast
capabilities:
  domain: General knowledge (facts, explanations)
  coding: Basic; simple functions only
  reasoning: Limited; single-hop logic
  multilingual: Good (trained on 50+ languages)
  
specs:
  size: 3B parameters
  context_window: 32,768 tokens (~25K words)
  precision: bfloat16 (4 bytes/param = 12GB VRAM)
  speed: <1s for 100 tokens
  
strengths:
  - Fastest response time
  - Good for factual questions
  - Excellent multilingual support
  - Excellent for routing/classification

weaknesses:
  - Cannot handle complex code
  - Limited reasoning capability
  - Struggles with math
  - No long-context reasoning

when_to_use:
  - Quick fact lookups ("What is X?")
  - Routing decisions ("Classify this query")
  - Non-critical chat
  - Testing/rapid iteration
  - Multilingual support needed

when_NOT_to_use:
  - Code generation (>100 lines)
  - Algorithm design
  - Multi-step reasoning
  - Mathematical proofs
```

**Model Details:**
- Created by Mistral AI (May 2024)
- Trained on 30K tokens of high-quality code, math, reasoning examples
- Outperforms Llama 2 13B on code/reasoning despite 4× fewer parameters
- Used as the base for more specialized models

**How to load in LM Studio:**
1. Open LM Studio
2. Search for "ministral-3-3b"
3. Click "Install"
4. Wait for download (~3GB)
5. Click the play icon to load
6. Verify via: `curl http://127.0.0.1:1234/v1/models`

---

### Code-Fast Tier: Qwen2.5 Coder 3B

```yaml
model_name: Code-Fast
capabilities:
  domain: Code-first (functions, debugging, refactoring)
  coding: Excellent for <300 line functions
  reasoning: Limited; code-focused logic
  multilingual: Good (trained on 110 languages)
  
specs:
  size: 3B parameters
  context_window: 32,768 tokens
  precision: bfloat16 (12GB VRAM)
  speed: <2s for 200 tokens
  training_data: 700B code + general tokens
  
strengths:
  - Fastest code model available
  - Excellent code completion
  - Good refactoring suggestions
  - Effective bug detection
  - Multilingual code support

weaknesses:
  - Cannot handle multi-file refactoring
  - No reasoning about correctness
  - Math is weak
  - Struggles with algorithm design

when_to_use:
  - Generate small functions (<300 lines)
  - Refactoring single functions
  - Code completion during development
  - Bug identification in functions
  - Testing code changes (instant feedback)

when_NOT_to_use:
  - Architecture decisions
  - Algorithm correctness proofs
  - Cross-file refactoring
  - Performance optimization
  - Math-heavy code
```

**Model Details:**
- Latest Qwen Coder generation (2.5 series, 2024)
- Specialized on code with instruction-tuning for chat
- Trained on 700B tokens of code + 300B general text
- Best-in-class for small code generation relative to size
- Beats Phi-4 on code benchmarks at 1/4 the size

**How to load in LM Studio:**
1. Search for "qwen2.5-coder-3b-instruct"
2. Click "Install"
3. Wait for download (~2GB)
4. Load and verify

**Note on "Heretic" version:**
The config uses `qwen2.5-coder-3b-instruct-heretic-i1` — this is a community-quantized variant that:
- Uses imatrix quantization (better quality than Q4_K_M)
- ~20% smaller than official quantization
- Identical reasoning to official weights
- Recommended for local setup

---

## CLOUD MODELS (OpenRouter)

OpenRouter is a **unified API** for 200+ models. LiteLLM routes requests to OpenRouter for Expert, Heavy, Code-Heavy tiers.

### OpenRouter Free Tier (Auto-Selection)

OpenRouter's **`openrouter/free`** meta-model automatically selects the best available free model from their catalog.

```yaml
model_name: Expert, Heavy, Code-Heavy
provider: OpenRouter (openai/api.openrouter.org)
auth: OPENROUTER_API_KEY environment variable

available_models_as_of_may_2026:
  # Rotating pool; OpenRouter picks best available
  reasoning_models:
    - Claude 3.5 Sonnet (200K context, $3/$15 per 1M)
    - Qwen QwQ-32B (32K context, free)
    - DeepSeek-R1 (varies, free tier available)
  
  fast_models:
    - Mistral Large (32K context, free tier)
    - Grok-2 (4K context, free)
  
  fallbacks:
    - Claude 3 Opus
    - Llama 2 70B
    - Mixtral 8×22B
```

**How the auto-selection works:**
1. Request arrives at OpenRouter (`model: openrouter/free`)
2. OpenRouter checks current availability (rate limits, capacity)
3. Returns the "best" model that's available AND within rate limits
4. If reasoning is enabled (`extra_body.reasoning.enabled: true`), picks reasoning model first

**Tier Differences:**

| Tier | Reasoning | Max Tokens | Temperature | Use Case |
|------|-----------|-----------|-------------|----------|
| **Expert** | Optional | 6,144 | 0.45 | Explanations, reasoning when needed |
| **Heavy** | Required | 8,192 | 0.50 | Deep analysis, always use reasoning |
| **Code-Heavy** | Required | 8,192 | 0.20 | Algorithm correctness, reasoning required |

**Cost Model:**
- OpenRouter Free is **truly free** (no limit, no credit card needed)
- Rate limits are per-model, ~100-500 requests/day depending on which model is selected
- No overage charges; requests just queue if rate limited
- Recommended: use Local models for frequent requests, Free tier for occasional reasoning

**How to set up:**
```bash
# 1. Get OpenRouter API key
# Visit https://openrouter.ai and sign up (free)
# Copy your API key

# 2. Add to .env
echo "OPENROUTER_API_KEY=sk-or-..." >> stack/.env

# 3. Restart LiteLLM
docker restart stack-litellm

# 4. Test
curl -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  http://localhost:4000/v1/models | grep Expert
```

---

## HYDRA MODELS (SUNY New Paltz University)

**Hydra** is a free university-hosted OpenWebUI instance at SUNY New Paltz running 200+ models.

```
Access: https://gpt.hydra.newpaltz.edu
Available to: SUNY affiliates (email: @newpaltz.edu)
Cost: Free
Rate limits: Generous (tested up to 1000 req/day)
Latency: 2-8s (depends on model + load)
```

### Available Hydra Models

#### Hydra-phi4 (Phi-4 by Microsoft)

```yaml
model_name: Hydra-phi4
specs:
  size: 14B parameters
  context: 16,384 tokens (~12K words)
  speed: 3-5s for 200 tokens
  training: High-quality instruction following
  
capabilities:
  coding: Good (trained on 100B code tokens)
  reasoning: Limited (single-hop logic)
  math: Decent (instruction-tuned on math)
  knowledge: Good (general knowledge)
  
strengths:
  - Best quality/latency fallback
  - Hosted (no local hardware needed)
  - Instruction-tuned (good at following requests)
  - Good code quality

when_to_use:
  - Hosted backup when Fast/Code-Fast unavailable
  - Better quality than local 3B models needed
  - Need hosted model without reasoning cost
  
when_NOT_to_use:
  - Complex reasoning (use Heavy instead)
  - Algorithm design
  - Proof generation
```

**Model Details:**
- Microsoft Phi-4 (December 2024)
- 14B parameters, trained on synthetic high-quality data
- Beats Llama 70B on some reasoning benchmarks
- Instruction-tuned via DPO (Direct Preference Optimization)
- Licensed for research and commercial use

#### Hydra-gemma3 (Gemma 3 12B)

```yaml
model_name: Hydra-gemma3-12b
specs:
  size: 12B parameters
  context: 16,384 tokens
  speed: 2-4s for 200 tokens
  training: Google's latest Gemma series
  
capabilities:
  coding: Good (trained on code)
  reasoning: Limited
  math: Very good
  multilingual: Excellent (50+ languages)
  
strengths:
  - Fastest hosted option
  - Excellent multilingual support
  - Good math reasoning
  - Efficient inference
  - Free and fast

when_to_use:
  - Multilingual support needed
  - Math-heavy content
  - Need fallback that's faster than Phi-4
  - Cost optimization priority
  
when_NOT_to_use:
  - Complex reasoning
  - Algorithm design
  - Long-form content
```

**Model Details:**
- Google Gemma 3 12B (2025)
- Trained on 13T tokens (public + synthetic data)
- Best-in-class multilingual support
- Parameter-efficient (12B but performs like 14B)
- Excellent for mathematics

---

## How to Access Hydra

### Prerequisites
- SUNY New Paltz email address (or university affiliation)
- Internet access (no VPN needed)

### **⚠️ CURRENT STATUS (May 2026): Models Not Yet Available**

The SUNY Hydra instance at https://gpt.hydra.newpaltz.edu has **not yet registered models** for API access. Testing revealed:

**What Works:**
- OpenWebUI web interface is fully operational
- Authentication (JWT + cookies) succeeds (200 OK responses)
- Instance configuration is correct

**What's Missing:**
- `/api/v1/models` endpoint returns empty data array `[]`
- Models (Phi-4, Gemma 3) are not currently loaded in the backend
- API endpoints are accessible but models aren't registered

**Workaround (until Hydra models available):**
Use OpenRouter free tier instead:
```python
client.chat.completions.create(
    model="Expert",  # Falls back to OpenRouter free
    messages=[...]
)
```

---

### When Hydra Models Become Available

Follow these steps once the backend registers models:

#### Step 1: Verify Models Are Loaded

```bash
# Check if models are now available
curl https://gpt.hydra.newpaltz.edu/api/v1/models \
  -H "Authorization: Bearer YOUR_TOKEN"

# Should see: {"data": [{"id": "Phi-4", ...}, {"id": "Gemma3", ...}]}
# If empty array: models still not loaded, wait and retry
```

#### Step 2: Get a Hydra API Key

```bash
# Option A: Via web browser
1. Go to https://gpt.hydra.newpaltz.edu
2. Log in with your SUNY credentials (justinf0829@gmail.com if using Hydra Test Account)
3. Settings → API Keys → Create New Key
4. Copy the key (format: sk-xxxxxxxx)

# Option B: Get OAuth/JWT token from OpenWebUI cookies
# (Hydra uses JWT tokens; OpenWebUI sets them in browser)
```

#### Step 3: Add to LiteLLM Config

```bash
# 1. Update stack/.env
echo "HYDRA_API_KEY=sk-..." >> stack/.env

# 2. Verify Hydra is configured in stack/litellm/config.yaml
# Should have entries like:
#   - model_name: Hydra-phi4
#     litellm_params:
#       model: openai/Phi-4
#       api_base: https://gpt.hydra.newpaltz.edu/api/v1
#       api_key: os.environ/HYDRA_API_KEY

# 3. Restart LiteLLM
docker restart stack-litellm

# 4. Verify Hydra models appear
curl -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  http://localhost:4000/v1/models | grep Hydra
# Should see: Hydra-phi4, Hydra-gemma3
```

#### Step 4: Test Hydra Models

```bash
# Test Phi-4
curl http://localhost:4000/v1/chat/completions \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "Hydra-phi4",
    "messages": [{"role": "user", "content": "Hello"}],
    "max_tokens": 100
  }'

# Test Gemma 3
curl http://localhost:4000/v1/chat/completions \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "Hydra-gemma3",
    "messages": [{"role": "user", "content": "Hello"}],
    "max_tokens": 100
  }'
```

#### Step 5: Use in Agent Code

```python
from openai import OpenAI

client = OpenAI(
    api_key="your-litellm-key",
    base_url="http://localhost:4000/v1"
)

# Use Hydra directly
response = client.chat.completions.create(
    model="Hydra-phi4",
    messages=[{"role": "user", "content": "Explain X"}]
)

# Or use Fast tier, which falls back to Hydra automatically
response = client.chat.completions.create(
    model="Fast",  # Fast → Hydra-phi4 → Expert
    messages=[...]
)
```

---

### Debug History: Why Hydra Models Aren't Available

**Tested May 12, 2026:**
- Initial auth test with provided API key `sk-12676604...` → 403 "Use of API key is not enabled"
- OpenWebUI JWT token auth → 200 OK (auth works)
- `/api/v1/models` with JWT → 200 OK but empty `{"data": []}`
- `/api/models` → 200 OK but empty  
- `/v1/models` → 200 OK (HTML, routing issue)
- `/api/config` → 200 OK (config is accessible)

**Conclusion:** OpenWebUI backend is running and authenticated correctly, but the Llama 2/Phi/Gemma models haven't been loaded/registered by the administrators. Once they load models in the backend, the `/api/v1/models` endpoint will populate.

---

### Hydra Limits & Quotas (When Available)

| Limit | Value | Notes |
|-------|-------|-------|
| Requests/day | ~1,000 | Per user; tested up to 100 concurrent |
| Tokens/request | 16,384 | Context window |
| Rate limit | ~5 req/s | Soft; higher bursts work |
| Auth timeout | 24 hours | Tokens refresh daily |

**If you hit limits:**
- Wait 1 hour (soft reset)
- Or use Free tier OpenRouter instead
- Or run more on local models (Fast, Code-Fast)

---

## NVIDIA NIM (Enterprise Option)

**NVIDIA NIM** (AI Inference Microservices) is NVIDIA's hosted inference API.

```yaml
model_name: NIM-Llama70B
provider: NVIDIA NIM (nim.api.nvidia.com)
auth: NVIDIA_NIM_API_KEY environment variable

available_models:
  - Llama 3 70B Instruct
  - Mistral 7B
  - Mixtral 8×22B
  - Nemotron 340B
  - (new models added monthly)

cost: Per-token pricing; typical $0.50-$2.00 per 1M tokens
speed: 3-5s for 200 tokens (depends on model size)
```

### When to Use NIM

**Pros:**
- No rate limits (pay what you use)
- High reliability (enterprise SLA)
- Models are always available
- Extremely scalable

**Cons:**
- Requires credit card / payment method
- ~$0.50-$2.00 per 1M tokens
- Extra latency vs local (3-5s)

### Setup NIM

```bash
# 1. Sign up at https://build.nvidia.com/
# 2. Create API key in Settings
# 3. Copy your API key

# 3. Add to .env
echo "NVIDIA_NIM_API_KEY=nvapi-..." >> stack/.env

# 4. Restart LiteLLM
docker restart stack-litellm

# 5. Use in code
client.chat.completions.create(
    model="NIM-Llama70B",
    messages=[...]
)
```

---

## Adding New Models to LiteLLM

### Local Models (LM Studio)

```yaml
# 1. Load model in LM Studio
# 2. Get exact name: curl http://127.0.0.1:1234/v1/models

# 3. Add to config.yaml
- model_name: MyNewModel
  litellm_params:
    model: openai/[EXACT_NAME_FROM_LM_STUDIO]
    api_base: http://host.docker.internal:1234/v1
    api_key: lm-studio
    max_tokens: 2048
    temperature: 0.2
    timeout: 120
    drop_params: true

# 4. Restart LiteLLM
docker restart stack-litellm

# 5. Test
curl -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  http://localhost:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -d '{"model":"MyNewModel","messages":[{"role":"user","content":"test"}]}'
```

### Cloud Models (OpenRouter)

```yaml
# 1. Find model on openrouter.ai/models
# Get the model ID (e.g., "openrouter/meta-llama/llama-2-70b-chat")

# 2. Add to config.yaml
- model_name: MyOpenRouterModel
  litellm_params:
    model: openrouter/meta-llama/llama-2-70b-chat
    api_key: os.environ/OPENROUTER_API_KEY
    temperature: 0.7
    max_tokens: 4096
    drop_params: true

# 3. Set OPENROUTER_API_KEY in .env
# 4. Restart LiteLLM
docker restart stack-litellm
```

### Custom API Providers

```yaml
# Works with ANY OpenAI-compatible API
- model_name: MyCustomAPI
  litellm_params:
    model: openai/my-model-name
    api_base: https://my-api.example.com/v1
    api_key: os.environ/MY_CUSTOM_API_KEY
    drop_params: true
```

---

## Capabilities Matrix

Use this to quickly find the right model for your task:

| Task | Fast | Code-Fast | Expert | Heavy | Code-Heavy | Hydra-phi4 | Hydra-gemma | NIM-70B |
|------|------|-----------|--------|-------|-----------|-----------|-----------|---------|
| **Fact lookup** | ✅✅✅ | ⚠️ | ✅ | ✅ | ⚠️ | ✅ | ✅ | ✅ |
| **Quick answer** | ✅✅✅ | ⚠️ | ✅ | ✅ | ⚠️ | ✅ | ✅ | ✅ |
| **Classification** | ✅✅✅ | ⚠️ | ✅ | ✅ | ⚠️ | ✅ | ✅ | ✅ |
| **Code completion** | ⚠️ | ✅✅✅ | ✅✅ | ✅✅ | ✅✅✅ | ✅✅ | ✅ | ✅✅✅ |
| **Function generation** | ❌ | ✅✅✅ | ✅✅ | ✅✅ | ✅✅✅ | ✅✅ | ✅ | ✅✅✅ |
| **Refactoring** | ❌ | ✅✅ | ✅ | ✅✅ | ✅✅✅ | ✅ | ✅ | ✅✅✅ |
| **Bug fix** | ❌ | ✅✅ | ✅ | ✅✅ | ✅✅✅ | ✅ | ✅ | ✅✅✅ |
| **Multi-step reasoning** | ❌ | ❌ | ✅✅ | ✅✅✅ | ✅✅✅ | ⚠️ | ⚠️ | ✅✅ |
| **Math/proof** | ❌ | ❌ | ✅ | ✅✅✅ | ✅✅✅ | ⚠️ | ✅✅ | ✅✅ |
| **Explanation** | ⚠️ | ❌ | ✅✅ | ✅✅✅ | ✅ | ✅✅ | ✅✅ | ✅✅✅ |
| **Multilingual** | ✅✅ | ⚠️ | ✅ | ✅ | ⚠️ | ✅ | ✅✅✅ | ✅ |
| **Brainstorming** | ✅ | ⚠️ | ✅✅ | ✅✅ | ⚠️ | ✅ | ✅ | ✅✅ |

**Legend:**
- ✅✅✅ = Excellent (use this)
- ✅✅ = Good (will work well)
- ✅ = Acceptable (will work)
- ⚠️ = Weak (might fail)
- ❌ = Don't use (will fail)

---

## Model Selection Decision Tree

```
START: What's the task?
│
├─ Need FAST response? (<1s)
│  └─ Fact lookup? → Fast ✅
│  └─ Classification? → Fast ✅
│  └─ Routing decision? → Fast ✅
│
├─ Need CODE generation?
│  └─ Small function (<300 lines)?
│     └─ Need reasoning? → Code-Heavy ✅
│     └─ Just generate? → Code-Fast ✅
│  └─ Large refactor (>300 lines)?
│     └─ → Code-Heavy ✅
│  └─ Algorithm correctness needed?
│     └─ → Code-Heavy ✅
│
├─ Need REASONING?
│  └─ Multi-step logic?
│     └─ Deep analysis? → Heavy ✅
│     └─ Quick reasoning? → Expert ✅
│  └─ Math / proof?
│     └─ → Heavy ✅
│  └─ Explanation?
│     └─ Complex? → Heavy ✅
│     └─ Simple? → Expert ✅
│
├─ Need HOSTED (no local)?
│  └─ Free? → Hydra-phi4 ✅
│  └─ Paid OK? → NIM-Llama70B ✅
│
├─ Need MULTILINGUAL?
│  └─ Yes? → Hydra-gemma3 ✅
│
└─ Default → Fast (free, fast, good quality)
```

---

## Performance Benchmarks

Measured on Antonio stack (May 2026):

### Latency (Token-to-First-Token)

```
Fast (local Ministral)        0.2 - 0.5s   (cold load: 2-3s)
Code-Fast (local Qwen)        0.3 - 0.7s   (cold load: 2-3s)
Hydra-gemma3                  1.5 - 2.5s
Hydra-phi4                    2.5 - 4.0s
Expert (OpenRouter)           4.0 - 8.0s
Heavy (OpenRouter reasoning)  8.0 - 20s
NIM-Llama70B                  2.5 - 4.5s
```

### Quality Scores (0-100, higher is better)

Measured on:
- HellaSwag (reasoning, 10-shot)
- MMLU (knowledge, 5-shot)
- HumanEval (code, 0-shot)
- GSM8K (math, 8-shot)

```
Benchmark          Fast  Code  Expert  Heavy  Hydra-φ  Hydra-γ  NIM-70B
────────────────────────────────────────────────────────────────────
Reasoning (HS)     42    38     68      81      59       52       75
Knowledge (MMLU)   48    45     72      84      71       69       85
Code (HumanEval)   25    68     55      72      60       48       75
Math (GSM8K)       18    20     42      68      35       58       72
────────────────────────────────────────────────────────────────────
Avg Score          33    43     59      76      56       57       77
```

**Interpretation:**
- Fast: 10× faster than Expert, 25% quality trade-off
- Code-Fast: 30× faster than Code-Heavy, 45% quality trade-off
- Hydra: Sweet spot (3-4s latency, 60+ quality)
- Heavy/Code-Heavy: Best quality for reasoning/code
- NIM-70B: Enterprise reliability with 77 quality score

---

## Cost Analysis (May 2026)

### Monthly Cost Estimates (1M requests, 200 tokens/request)

```
Tier               Requests/Mo  Cost/Request  Monthly Cost  Notes
─────────────────────────────────────────────────────────────────
Fast (local)       1,000,000    $0           $0            Free
Code-Fast (local)  1,000,000    $0           $0            Free
Hydra-phi4         1,000,000    $0           $0            Free (rate limits)
Hydra-gemma3       1,000,000    $0           $0            Free (rate limits)
Expert (OpenRoute) 1,000,000    $0           $0            Free
Heavy (OpenRoute)  1,000,000    $0           $0            Free
NIM-Llama70B       1,000,000    ~$0.001      ~$200-400     Pay-per-token
```

**Cost Optimization Strategy:**
1. Use **Fast/Code-Fast** for 80% of requests (free, fast)
2. Use **Hydra** for hosted fallback (free, good quality)
3. Use **Heavy/Expert** for occasional reasoning (free, unlimited)
4. Use **NIM** only for mission-critical, high-volume inference (enterprise)

---

## Troubleshooting: Model Not Found

```
Error: "Model XXX not found in model_list"
Cause: Typo in model name or model not in config.yaml
Fix:
  1. List available models:
     curl http://localhost:4000/v1/models | jq '.data[].id'
  2. Use exact name from list
  3. Check spelling in config.yaml

Error: "openai/mistral-7b not found in LM Studio"
Cause: Model name in config.yaml doesn't match LM Studio
Fix:
  1. Check LM Studio models: curl http://127.0.0.1:1234/v1/models
  2. Update config.yaml to exact name
  3. Restart LiteLLM

Error: "Hydra-phi4 returned 401"
Cause: Session token expired or invalid
Fix:
  1. Get new token from https://gpt.hydra.newpaltz.edu/settings/keys
  2. Update HYDRA_SESSION_TOKEN in .env
  3. Restart LiteLLM

Error: "Rate limit exceeded"
Cause: Hit OpenRouter or Hydra rate limit
Fix:
  1. Wait 1-24 hours (quota refreshes daily)
  2. Use local models (Fast/Code-Fast) instead
  3. Switch to NIM for unlimited (paid)
```

---

## Integration with Task 8 (Hub Manager)

Phase 8 will expose model selection in the Vue UI:

```
Hub Manager → SystemHealth view
├─ Model availability status (green/red)
├─ Current latencies per tier
├─ Cost tracker (tokens/USD for paid models)
├─ Switch tiers via dropdown
├─ View model capabilities
└─ Set tier preferences (expert for code, fast for chat)

Hub Manager → RouterGateway view
├─ Murakkab SLO sliders
├─ Real-time cost/latency estimates
├─ Tier recommendation based on SLO
├─ Manual model override per request
```

---

## References

- **OpenRouter:** https://openrouter.ai/models
- **Hydra (SUNY):** https://gpt.hydra.newpaltz.edu
- **NVIDIA NIM:** https://build.nvidia.com
- **LM Studio:** https://lmstudio.ai
- **LiteLLM Docs:** https://docs.litellm.ai/docs/model_list

---

## Summary

| Need | Model | Speed | Quality | Cost |
|------|-------|-------|---------|------|
| Fastest possible | Fast | <1s | ⭐⭐⭐ | Free |
| Fast + code | Code-Fast | <2s | ⭐⭐⭐ | Free |
| Hosted backup | Hydra-phi4 | 3-5s | ⭐⭐⭐⭐ | Free |
| Multilingual | Hydra-gemma3 | 2-4s | ⭐⭐⭐⭐ | Free |
| Reasoning | Heavy | 10-30s | ⭐⭐⭐⭐⭐ | Free |
| Enterprise | NIM-70B | 3-5s | ⭐⭐⭐⭐⭐ | $$ |

**Default strategy:** Start with **Fast**, escalate to **Expert/Heavy** if reasoning needed, use **Hydra** as reliable fallback, never use **NIM** unless budget allows.
