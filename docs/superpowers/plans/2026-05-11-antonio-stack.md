# Antonio Stack — Full Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a zero-cost, privacy-first AI agent stack on a 14GB RAM laptop (AMD Ryzen 5 7530U, no dedicated GPU) using LiteLLM as the unified proxy, Open WebUI as the frontend, SearXNG for private web search, and the existing Qdrant + Redis memory stack for RAG.

**Architecture:** LM Studio runs on the host OS serving a local 3B–8B GGUF model at `localhost:1234`. Docker Compose runs LiteLLM (port 4000), Open WebUI (port 3000), SearXNG + Valkey on an isolated `searxng-net`, and the existing Qdrant + Valkey memory stack on `llm-net`. LiteLLM routes fast/routing tasks to the local LM Studio endpoint and heavy reasoning to OpenRouter/NIM free tiers. Open WebUI talks only to LiteLLM for models and to SearXNG via the host IP for web search.

**Tech Stack:** Docker Compose, LiteLLM, Open WebUI, SearXNG, Caddy, Valkey 8-alpine, Qdrant (existing), LM Studio (host), OpenRouter API, Nvidia NIM API

---

## Hardware Constraints (READ FIRST)

- **Hard ceiling:** Never exceed 13.5GB combined (model + context + Docker overhead)
- **Local models:** GGUF Q4_K_M or Q5_K_M, 3B–8B params only
- **Threads:** Set LM Studio to 6–8 threads (12 causes 85% slowdown via context thrashing)
- **Context windows:** Cap at 4096 or 8192 tokens
- **No vLLM:** CPU-only; LM Studio / Ollama only for local inference
- **Current local model in LM Studio:** `text-embedding-mxbai-embed-large-v1` (embeddings, port 1234)

## Existing Services (Already Running)

| Service | Port | Network | Notes |
|---------|------|---------|-------|
| Qdrant | 6333, 6334 | `llm-net` | memory-stack collections |
| Valkey | 6379 | `searxng-net` | embedding cache + search results |
| LM Studio | 1234 | host | mxbai-embed-large-v1 embeddings |

## File Structure

```
LinkedInAntonio/
├── docs/superpowers/plans/2026-05-11-antonio-stack.md   ← this file
├── memory-stack/
│   ├── docker-compose.yml                               ← extend with new services
│   └── ...                                              ← existing (untouched)
└── stack/
    ├── .env                                             ← CREATE — all secrets
    ├── docker-compose.yml                               ← CREATE — LiteLLM + Open WebUI
    ├── litellm/
    │   └── config.yaml                                  ← CREATE — model routing config
    └── searxng/
        ├── docker-compose.yml                           ← CREATE — SearXNG + Valkey + Caddy
        ├── settings.yml                                  ← CREATE — SearXNG config
        └── Caddyfile                                    ← CREATE — TLS reverse proxy
```

---

## Task 1: Scaffold the `stack/` directory and secrets

**Files:**
- Create: `stack/.env`
- Create: `stack/litellm/` (directory)
- Create: `stack/searxng/` (directory)

- [ ] **Step 1: Generate secrets and write `.env`**

```bash
cd /var/home/justin/PROJECTS/Misc/LinkedInAntonio/stack
mkdir -p litellm searxng

cat > .env << 'EOF'
# LiteLLM
LITELLM_MASTER_KEY=sk-local-master-key
LITELLM_SALT_KEY=

# Open WebUI
OPENWEBUI_SECRET_KEY=

# Cloud APIs (fill in your real keys)
OPENROUTER_API_KEY=sk-or-v1-893e8...   # replace with full key
NVIDIA_NIM_API_KEY=                     # fill if you have one

# Ports
LITELLM_PORT=4000
OPENWEBUI_PORT=3000
SEARXNG_PORT=8888
EOF

# Generate random secrets
LITELLM_SALT=$(openssl rand -hex 32)
WEBUI_SECRET=$(openssl rand -hex 32)
sed -i "s/^LITELLM_SALT_KEY=.*/LITELLM_SALT_KEY=${LITELLM_SALT}/" .env
sed -i "s/^OPENWEBUI_SECRET_KEY=.*/OPENWEBUI_SECRET_KEY=${WEBUI_SECRET}/" .env

chmod 600 .env
```

- [ ] **Step 2: Verify secrets are non-empty**

```bash
grep -E "LITELLM_SALT_KEY|OPENWEBUI_SECRET_KEY" .env
```
Expected: both lines show 64-character hex values.

- [ ] **Step 3: Commit scaffold**

```bash
cd /var/home/justin/PROJECTS/Misc/LinkedInAntonio
git init 2>/dev/null || true
echo "stack/.env" >> .gitignore
git add stack/ .gitignore
git commit -m "feat: scaffold stack directory with secrets template"
```

---

## Task 2: Write `litellm/config.yaml` — model routing

**Files:**
- Create: `stack/litellm/config.yaml`

This config adapts Antonio's mode-based routing to your hardware: LM Studio is the local Fast tier, OpenRouter free tier covers Expert/Heavy.

- [ ] **Step 1: Write the config**

```bash
cat > /var/home/justin/PROJECTS/Misc/LinkedInAntonio/stack/litellm/config.yaml << 'EOF'
model_list:

  # ── LOCAL FAST TIER (LM Studio on host, port 1234) ──────────────────────
  # Used for routing, classification, quick edits. 3B–8B GGUF model loaded
  # in LM Studio. host.docker.internal resolves to the host from inside Docker.
  - model_name: Fast
    litellm_params:
      model: openai/local-model
      api_base: http://host.docker.internal:1234/v1
      api_key: lm-studio
      temperature: 0.15
      max_tokens: 512
      timeout: 30

  # ── CLOUD EXPERT TIER (OpenRouter — mid-tier swarm) ─────────────────────
  # Antonio's validated: gpt-oss-120b, Gemma 4 31B, MiniMax M2.5
  # VERIFY slugs at openrouter.ai/models before running — :free suffix unconfirmed
  - model_name: Expert
    litellm_params:
      model: openrouter/qwen/qwen3-30b-a3b:free   # verify slug at openrouter.ai
      api_key: os.environ/OPENROUTER_API_KEY
      temperature: 0.45
      max_tokens: 6144
      merge_reasoning_content_in_choices: true

  # ── CLOUD HEAVY TIER (OpenRouter — deep reasoning, Nemotron / R1) ────────
  # Antonio's validated: Nemotron 3 Super for heavy code, DeepSeek R1 fallback
  # VERIFY slugs at openrouter.ai/models before running
  - model_name: Heavy
    litellm_params:
      model: openrouter/nvidia/llama-3.1-nemotron-ultra-253b-v1:free   # verify slug
      api_key: os.environ/OPENROUTER_API_KEY
      temperature: 0.50
      max_tokens: 8192
      merge_reasoning_content_in_choices: true

  # ── CLOUD CODE TIER (OpenRouter — Qwen3 Coder 480B A35B) ─────────────────
  # Antonio's top pick for code: Qwen3 Coder 480B A35B (MoE, free on OR)
  # VERIFY slug at openrouter.ai/models before running
  - model_name: Code-Heavy
    litellm_params:
      model: openrouter/qwen/qwen3-coder-480b-a35b:free   # verify slug
      api_key: os.environ/OPENROUTER_API_KEY
      temperature: 0.20
      max_tokens: 8192

  # ── NVIDIA NIM (optional, fill key if available) ──────────────────────────
  - model_name: NIM-Llama70B
    litellm_params:
      model: nvidia_nim/meta/llama3-70b-instruct
      api_key: os.environ/NVIDIA_NIM_API_KEY

  # ── UNIVERSITY HYDRA (SUNY New Paltz OpenWebUI) ───────────────────────────
  # Session token — update when it expires (~May 2026)
  - model_name: Hydra-phi4
    litellm_params:
      model: openai/phi4:latest
      api_base: https://gpt.hydra.newpaltz.edu/api/v1
      api_key: os.environ/HYDRA_SESSION_TOKEN

  - model_name: Hydra-gemma3-12b
    litellm_params:
      model: openai/gemma3:12b
      api_base: https://gpt.hydra.newpaltz.edu/api/v1
      api_key: os.environ/HYDRA_SESSION_TOKEN

router_settings:
  # Renders <think></think> tags properly in Open WebUI
  merge_reasoning_content_in_choices: true

  # Fallback chains — local Fast escalates to cloud on timeout/token limit
  fallbacks:
    - {"Fast": ["Expert", "Heavy"]}
    - {"Expert": ["Heavy"]}
    - {"Code-Fast": ["Expert", "Heavy"]}
    - {"Hydra-phi4": ["Expert"]}

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
  database_connection_pool_limit: 10
EOF
```

- [ ] **Step 2: Verify OpenRouter model slugs before using**

Open `https://openrouter.ai/models` in a browser and search for each free model. Confirm the exact `{provider}/{model}` slug. The slugs in this config are best-effort guesses — Antonio's sources name models by display name, not API slug. Copy the correct ID from the OR UI and update `config.yaml` if they differ. Models to verify: `qwen3-30b-a3b`, `llama-3.1-nemotron-ultra-253b-v1`, `qwen3-coder-480b-a35b`.

- [ ] **Step 3: Validate YAML syntax**

```bash
python3 -c "import yaml; yaml.safe_load(open('/var/home/justin/PROJECTS/Misc/LinkedInAntonio/stack/litellm/config.yaml'))" && echo "YAML OK"
```
Expected: `YAML OK`

- [ ] **Step 3: Add Hydra token to `.env`**

```bash
grep -q "HYDRA_SESSION_TOKEN" /var/home/justin/PROJECTS/Misc/LinkedInAntonio/stack/.env || \
  echo "HYDRA_SESSION_TOKEN=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6ImIzZTVjMTgzLTA2YTEtNDA5MC1hOGM0LTY1M2E4ZTFhNDk5YSIsImV4cCI6MTc4MDkwMDIxNSwianRpIjoiYjQ5ZTdjYTQtMTA5Ny00NWVjLWJkNmUtYjE1MzAyMTBhZmU1In0.y7LPJ2QrPNVQhPG9ct-aExa25sNo4mqwPOIibKBZSNc" \
  >> /var/home/justin/PROJECTS/Misc/LinkedInAntonio/stack/.env
```

- [ ] **Step 4: Commit**

```bash
cd /var/home/justin/PROJECTS/Misc/LinkedInAntonio
git add stack/litellm/config.yaml
git commit -m "feat: add LiteLLM config with Fast/Expert/Heavy/Code tiers + Hydra"
```

---

## Task 3: Write `stack/docker-compose.yml` — LiteLLM + Open WebUI

**Files:**
- Create: `stack/docker-compose.yml`

- [ ] **Step 1: Write the compose file**

```bash
cat > /var/home/justin/PROJECTS/Misc/LinkedInAntonio/stack/docker-compose.yml << 'EOF'
services:

  litellm:
    image: ghcr.io/berriai/litellm:main-latest
    container_name: stack-litellm
    ports:
      - "4000:4000"
    volumes:
      - ./litellm/config.yaml:/app/config.yaml:ro
    env_file:
      - .env
    # DATABASE_URL set inline so it doesn't leak into Open WebUI via env_file
    environment:
      DATABASE_URL: ""
    command: ["--config", "/app/config.yaml", "--port", "4000", "--detailed_debug"]
    restart: unless-stopped
    extra_hosts:
      - "host.docker.internal:host-gateway"
    networks:
      - llm-net

  openwebui:
    image: ghcr.io/open-webui/open-webui:main
    container_name: stack-openwebui
    ports:
      - "3000:8080"
    volumes:
      - openwebui_data:/app/backend/data
    environment:
      # Point at LiteLLM proxy, NOT the LM Studio host directly
      OPENAI_API_BASE_URL: http://litellm:4000/v1
      OPENAI_API_KEY: ${LITELLM_MASTER_KEY}
      WEBUI_SECRET_KEY: ${OPENWEBUI_SECRET_KEY}
      # Forward user info to LiteLLM for per-user token tracking
      ENABLE_FORWARD_USER_INFO_HEADERS: "True"
      # Disable built-in Ollama integration (we route via LiteLLM)
      OLLAMA_BASE_URL: ""
    restart: unless-stopped
    depends_on:
      - litellm
    # Required on Linux so Open WebUI can reach host services (LM Studio, SearXNG)
    extra_hosts:
      - "host.docker.internal:host-gateway"
    networks:
      - llm-net

volumes:
  openwebui_data:

networks:
  llm-net:
    external: true
EOF
```

- [ ] **Step 2: Ensure `llm-net` Docker network exists**

```bash
docker network inspect llm-net >/dev/null 2>&1 || \
  docker network create --driver bridge llm-net
```
Expected: no error (creates if missing, or already exists).

- [ ] **Step 3: Check if memory-stack already uses llm-net**

```bash
grep "llm-net" /var/home/justin/PROJECTS/Misc/LinkedInAntonio/memory-stack/docker-compose.yml
```
Expected: should show `llm-net` listed under networks. If missing, Qdrant is on a different network — note this for Task 5.

- [ ] **Step 4: Start LiteLLM and verify it responds**

```bash
cd /var/home/justin/PROJECTS/Misc/LinkedInAntonio/stack
docker compose up litellm -d
sleep 5
curl -s http://localhost:4000/health | python3 -m json.tool
```
Expected: JSON with `{"status": "healthy"}` or similar.

- [ ] **Step 5: Test that Fast tier routes to LM Studio**

```bash
curl -s http://localhost:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer ${LITELLM_MASTER_KEY}" \
  -d '{"model": "Fast", "messages": [{"role": "user", "content": "say hi"}]}' \
  | python3 -c "import sys,json; r=json.load(sys.stdin); print(r['choices'][0]['message']['content'])"
```
Expected: a short response from LM Studio local model.

> **Troubleshooting:** If LM Studio isn't running, Fast will time out and fallback to Expert (OpenRouter). Check `docker logs stack-litellm` for routing decisions.

- [ ] **Step 6: Start Open WebUI**

```bash
docker compose up openwebui -d
sleep 10
curl -s -o /dev/null -w "%{http_code}" http://localhost:3000
```
Expected: `200`

- [ ] **Step 7: Commit**

```bash
cd /var/home/justin/PROJECTS/Misc/LinkedInAntonio
git add stack/docker-compose.yml
git commit -m "feat: add LiteLLM + Open WebUI Docker Compose stack"
```

---

## Task 4: SearXNG — private web search

**Files:**
- Create: `stack/searxng/docker-compose.yml`
- Create: `stack/searxng/settings.yml`
- Create: `stack/searxng/Caddyfile`

- [ ] **Step 1: Write `settings.yml`**

```bash
cat > /var/home/justin/PROJECTS/Misc/LinkedInAntonio/stack/searxng/settings.yml << 'EOF'
use_default_settings: true

general:
  debug: false
  instance_name: "private-search"

search:
  safe_search: 0
  autocomplete: ""
  # json MUST be present — Open WebUI requests format=json
  formats:
    - html
    - json

server:
  secret_key: "change-me-in-production"
  limiter: false
  image_proxy: true

redis:
  url: redis://searxng-valkey:6379/0

ui:
  default_locale: "en"
  default_theme: simple
EOF
```

- [ ] **Step 2: Write `Caddyfile`**

```bash
cat > /var/home/justin/PROJECTS/Misc/LinkedInAntonio/stack/searxng/Caddyfile << 'EOF'
:8888 {
  reverse_proxy searxng:8080

  header {
    X-Content-Type-Options nosniff
    X-Frame-Options SAMEORIGIN
    Referrer-Policy no-referrer
  }
}
EOF
```

- [ ] **Step 3: Write `searxng/docker-compose.yml`**

```bash
cat > /var/home/justin/PROJECTS/Misc/LinkedInAntonio/stack/searxng/docker-compose.yml << 'EOF'
services:

  searxng:
    image: searxng/searxng:latest
    container_name: stack-searxng
    volumes:
      - ./settings.yml:/etc/searxng/settings.yml:ro
    environment:
      SEARXNG_BASE_URL: http://localhost:8888
    restart: unless-stopped
    networks:
      - searxng-net

  searxng-valkey:
    image: valkey/valkey:8-alpine
    container_name: stack-searxng-valkey
    command: valkey-server --maxmemory 512mb --maxmemory-policy allkeys-lru
    volumes:
      - searxng_valkey_data:/data
    restart: unless-stopped
    networks:
      - searxng-net

  caddy:
    image: caddy:2-alpine
    container_name: stack-caddy
    # host network so it can bridge searxng-net → host port 8888
    network_mode: host
    volumes:
      - ./Caddyfile:/etc/caddy/Caddyfile:ro
      - caddy_data:/data
    restart: unless-stopped

volumes:
  searxng_valkey_data:
  caddy_data:

networks:
  searxng-net:
    driver: bridge
EOF
```

- [ ] **Step 4: Start SearXNG stack**

```bash
cd /var/home/justin/PROJECTS/Misc/LinkedInAntonio/stack/searxng
docker compose up -d
sleep 5
```

- [ ] **Step 5: Test JSON search response**

```bash
curl -s "http://localhost:8888/search?q=python+asyncio&format=json" \
  | python3 -c "import sys,json; r=json.load(sys.stdin); print(f'{len(r[\"results\"])} results'); print(r['results'][0]['title'])"
```
Expected: `N results` followed by a result title. If you get HTML or an error, check `docker logs stack-searxng`.

- [ ] **Step 6: Commit**

```bash
cd /var/home/justin/PROJECTS/Misc/LinkedInAntonio
git add stack/searxng/
git commit -m "feat: add SearXNG + Valkey + Caddy private search stack"
```

---

## Task 5: Wire Open WebUI → LiteLLM → SearXNG

This task is manual UI configuration — no files to write.

- [ ] **Step 1: Get your host IP**

```bash
hostname -I | awk '{print $1}'
```
Note this IP (e.g., `192.168.1.x`). You'll use it in the next step.

- [ ] **Step 2: Open Open WebUI admin panel**

Navigate to `http://localhost:3000`. Create an admin account on first launch.

- [ ] **Step 3: Verify LiteLLM models appear**

In Open WebUI, click the model picker. You should see: `Fast`, `Expert`, `Heavy`, `Code-Fast`, `Hydra-phi4`, `Hydra-gemma3-12b`, `NIM-Llama70B`.

If no models appear:
```bash
docker logs stack-litellm | tail -30
```

- [ ] **Step 4: Configure SearXNG in Open WebUI**

Navigate to **Admin Panel → Settings → Web Search**:
- Web Search: **ON**
- Web Search Engine: **searxng**
- Searxng Query URL: `http://<YOUR_HOST_IP>:8888/search`
  (replace `<YOUR_HOST_IP>` with the IP from Step 1 — do NOT use `host.docker.internal` here; Open WebUI resolves the SearXNG URL from inside the container, so the explicit LAN IP is required)
- Search Result Count: `10`
- Click **Save**

- [ ] **Step 5: Test end-to-end web search**

In a new Open WebUI chat, type:
```
[web search on] What is the latest version of LiteLLM?
```

Expected: the response includes citations from live web results.

---

## Task 6: Create a LiteLLM Virtual Key for Open WebUI

This isolates Open WebUI's access from your master key.

- [ ] **Step 1: Open LiteLLM UI**

Navigate to `http://localhost:4000/ui`. Log in with the master key from `.env`.

- [ ] **Step 2: Create a Team**

UI → **Teams** → **New Team** → Name: `openwebui-team` → Save.

- [ ] **Step 3: Create a Virtual Key**

UI → **Virtual Keys** → **New Key**:
- Key name: `openwebui`
- Team: `openwebui-team`
- Models allowed: `Fast, Expert, Heavy, Code-Fast, Hydra-phi4, Hydra-gemma3-12b`
- Click **Create**

Copy the generated key (starts with `sk-`).

- [ ] **Step 4: Update Open WebUI to use the virtual key**

```bash
cd /var/home/justin/PROJECTS/Misc/LinkedInAntonio/stack
# Update OPENAI_API_KEY in docker-compose.yml to the virtual key
# OR add it to .env:
echo "OPENWEBUI_LITELLM_KEY=sk-<your-virtual-key>" >> .env
```

Then update `docker-compose.yml` openwebui environment:
```yaml
OPENAI_API_KEY: ${OPENWEBUI_LITELLM_KEY}
```

```bash
docker compose up openwebui -d
```

- [ ] **Step 5: Verify token tracking works**

Send a message in Open WebUI, then check LiteLLM UI → **Logs**. You should see the request with the user's email forwarded via `X-OpenWebUI-User-Email`.

---

## Task 7: Integrate memory-stack Qdrant with LiteLLM

The existing memory-stack collections (`nexus`, `os-config`, etc.) should be queryable from Open WebUI pipelines.

- [ ] **Step 1: Verify Qdrant is on `llm-net`**

```bash
docker inspect memory-qdrant | python3 -c "import sys,json; d=json.load(sys.stdin); print(list(d[0]['NetworkSettings']['Networks'].keys()))"
```
Expected: `['llm-net']` or similar. If it shows a different network name, update `memory-stack/docker-compose.yml` to add `llm-net`.

- [ ] **Step 2: Test Qdrant reachable from LiteLLM container**

```bash
docker exec stack-litellm curl -s http://memory-qdrant:6333/collections \
  | python3 -c "import sys,json; d=json.load(sys.stdin); print([c['name'] for c in d['result']['collections']])"
```
Expected: `['nexus', 'os-config', ...]` — your existing collections.

If this fails with a network error, reconnect Qdrant to `llm-net`:
```bash
docker network connect llm-net memory-qdrant
```

- [ ] **Step 3: Add embedding model to LiteLLM config**

Append to `stack/litellm/config.yaml` under `model_list:`:

```yaml
  # ── LOCAL EMBEDDING (LM Studio mxbai-embed-large-v1) ─────────────────────
  - model_name: mxbai-embed
    litellm_params:
      model: openai/text-embedding-mxbai-embed-large-v1
      api_base: http://host.docker.internal:1234/v1
      api_key: lm-studio
```

- [ ] **Step 4: Reload LiteLLM**

```bash
docker compose -f /var/home/justin/PROJECTS/Misc/LinkedInAntonio/stack/docker-compose.yml restart litellm
sleep 5
curl -s http://localhost:4000/v1/models | python3 -c "import sys,json; d=json.load(sys.stdin); print([m['id'] for m in d['data']])"
```
Expected: list includes `mxbai-embed`.

- [ ] **Step 5: Test embedding via LiteLLM**

```bash
curl -s http://localhost:4000/v1/embeddings \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer ${LITELLM_MASTER_KEY}" \
  -d '{"model": "mxbai-embed", "input": "test embedding"}' \
  | python3 -c "import sys,json; r=json.load(sys.stdin); print('dim:', len(r['data'][0]['embedding']))"
```
Expected: `dim: 1024`

- [ ] **Step 6: Commit**

```bash
cd /var/home/justin/PROJECTS/Misc/LinkedInAntonio
git add stack/litellm/config.yaml
git commit -m "feat: add mxbai embedding model + Qdrant network integration"
```

---

## Task 8: Smoke-test the full stack

- [ ] **Step 1: Verify all containers are healthy**

```bash
docker ps --format "table {{.Names}}\t{{.Status}}" | grep -E "stack-|memory-"
```
Expected: all containers show `Up` status with no `(unhealthy)`.

- [ ] **Step 2: Test LiteLLM → Fast (local)**

```bash
curl -s http://localhost:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer sk-local-master-key" \
  -d '{"model": "Fast", "messages": [{"role": "user", "content": "what is 2+2"}], "max_tokens": 50}' \
  | python3 -c "import sys,json; r=json.load(sys.stdin); print(r['choices'][0]['message']['content'])"
```

- [ ] **Step 3: Test LiteLLM → Expert (OpenRouter)**

```bash
curl -s http://localhost:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer sk-local-master-key" \
  -d '{"model": "Expert", "messages": [{"role": "user", "content": "what is 2+2"}], "max_tokens": 50}' \
  | python3 -c "import sys,json; r=json.load(sys.stdin); print(r['choices'][0]['message']['content'])"
```

- [ ] **Step 4: Test SearXNG JSON**

```bash
curl -s "http://localhost:8888/search?q=docker+compose+litellm&format=json" \
  | python3 -c "import sys,json; r=json.load(sys.stdin); print(f'{len(r[\"results\"])} results')"
```
Expected: `N results` (N > 0)

- [ ] **Step 5: Open WebUI full chat test**

Open `http://localhost:3000`. Select model `Expert`. Send: `Explain what LiteLLM does in one sentence.` Verify a coherent response arrives.

- [ ] **Step 6: Web search test in Open WebUI**

Toggle web search ON. Send: `What was released in the last week in the LiteLLM GitHub?` Verify citations from live web appear.

---

## Services Summary (final state)

| Service | URL | Purpose |
|---------|-----|---------|
| LiteLLM | http://localhost:4000 | Unified proxy, all model routing |
| LiteLLM UI | http://localhost:4000/ui | Dashboard, keys, logs |
| Open WebUI | http://localhost:3000 | Chat frontend |
| SearXNG | http://localhost:8888 | Private web search |
| Qdrant | http://localhost:6333 | Vector store (existing) |
| LM Studio | http://localhost:1234 | Local inference + embeddings (host) |

## Known Limitations

- `Fast` tier requires LM Studio to be running on host; if closed, falls back to OpenRouter (adds ~2s latency)
- Hydra session token expires ~May 2026 — update `HYDRA_SESSION_TOKEN` in `.env` when it does
- **No reranker (skipped — validated correct tradeoff):** saves ~1.5GB RAM; cost is ~15-30% relevance degradation on complex multi-faceted queries. Acceptable for dev use. Re-enable with `cross-encoder/ms-marco-MiniLM-L-6-v2` if RAM allows.
- No PostgreSQL (using LiteLLM SQLite default) — fine for single-user dev use
- OpenRouter free tier models may have rate limits during peak hours — monitor via LiteLLM UI logs
- **OpenRouter slugs unverified:** config uses best-effort slugs — verify at `openrouter.ai/models` before first run (Task 2, Step 2)
- **Qdrant re-ingestion required:** existing `nexus`/`os-config` collections were indexed with 2048-dim vectors (OpenRouter embedder). After switching to mxbai-embed (1024-dim), all collections must be re-created and re-ingested via `python -m src.ingest.pipeline <repo_path>`.

## Implementation Status (verified 2026-05-11)

All 9 tasks **implemented and verified end-to-end**. 17/17 verification checks pass:

| Component | Status | Evidence |
|-----------|--------|----------|
| LiteLLM proxy (`:4000`) | ✅ | 5 healthy endpoints, 8 models registered |
| Expert tier (OpenRouter `openrouter/free`) | ✅ | returns `STACK_OK` on test prompt |
| mxbai-embed (LM Studio `:1234`) | ✅ | 1024-dim vectors |
| Open WebUI (`:3000`) | ✅ | HTTP 200, healthy |
| SearXNG (`:8888`) | ✅ | JSON search → 17 results |
| Qdrant `nexus` collection | ✅ | re-ingested, 80 pts @ 1024-dim |
| Pipelines (`:9099`) | ✅ | 4 manifold models registered |
| Pipeline end-to-end | ✅ | embed→Qdrant→web→LiteLLM, context-grounded reply |
| Cross-container connectivity | ✅ | pipelines→Qdrant, pipelines→SearXNG via `host.docker.internal` |

**Deviations from plan (intentional, with reasons):**
- **Caddy dropped** — `network_mode: host` Caddy couldn't resolve `searxng` container DNS; SearXNG port `8888` exposed directly instead. Fine for single-user dev (NotebookLM notes a reverse proxy is needed for production network isolation).
- **`STORE_MODEL_IN_DB=False`** instead of `DATABASE_URL=""` — LiteLLM's Prisma schema is PostgreSQL-only; empty URL fails validation. This flag skips Prisma entirely.
- **`openrouter/openrouter/free`** meta-router instead of hardcoded `:free` slugs — hardcoded slugs returned 404 ("No endpoints found"); the meta-router auto-selects the best free model + supports `reasoning: {enabled}`.
- **`pipe-fixed.py` is `type=manifold`** (not `type=pipe`) — `pipe` type is a filter that attaches to existing models; `manifold` exposes the 4 tier sub-models as directly selectable. Uses synchronous `requests` + `ThreadPoolExecutor` (not `asyncio.run()` — would deadlock in the pipelines server's event loop). Body keys allowlisted to prevent Open WebUI extras (`metadata`, `session_id`, `features`...) causing LiteLLM 400s.
- **academic.py retrieval prong not yet added** — pipeline currently does Qdrant + SearXNG in parallel; arXiv/PubMed/CORE/Semantic Scholar is future work.

## Next Steps — Stage 3 Production Gaps (per NotebookLM, 33 sources)

1. **PostgreSQL** — replace LiteLLM no-DB / SQLite. SQLite isn't fork-safe; parallel agents → corruption / "QueuePool limit reached". Required for multi-user.
2. **Three-network isolation** — `llm-net` (Open WebUI + LiteLLM + local inference), `searxng-net` (SearXNG + Valkey only), `proxy-net` (secure egress to cloud APIs). Currently all on one network with SearXNG exposed directly.
3. **Cross-encoder reranker** — BGE-M3 or Qwen3-Reranker-0.6B between merged retrieval and context injection; eliminates noisy dense-retrieval chunks (~15-30% precision). Skipped for laptop RAM; re-add when on GPU.
4. **`academic.py`** — third retrieval prong: arXiv, PubMed, CORE, Semantic Scholar, OpenAlex with multi-hop expansion. Provides verifiable implementation-grade ground truth.
5. **True semantic router SLM** — replace UI-driven manifold selection with a fine-tuned Qwen ~0.8b that intercepts every prompt, evaluates 16 heuristic dimensions, decides local-handle vs escalate-to-frontier (Gemini 3.1) for decomposition → parallel SLM swarm. Router learns from every request.
6. **Flywheel QA loop** — procedural memory + hooks: generated code runs a QA/DevSecOps gauntlet; failures teach agents via episodic memory; re-ship until passing.
7. **LGTM observability** — Loki + Grafana + Tempo + Mimir + OpenTelemetry Collector. Monitors CPU context thrashing, multi-agent trace spans, LiteLLM token/fallback metrics. Pre-built dashboards: litellm, openwebui, postgresql, node-exporter, otel.
8. **Tiered Memory split** — Qdrant collections → Semantic (stable facts) / Episodic (failures) / Procedural (workflows). Enables the flywheel.
9. **Hydra GPU migration** — "Migrate Now" → Cerberus (RTX 5090), install Ollama on container, expose via supervisor + port routing, add as dedicated local inference tier.

---

## Task 9: Open WebUI Pipelines — Semantic Router (Stage 3)

**Files:**
- Create: `stack/pipelines/docker-compose.yml`
- Create: `stack/pipelines/pipe-fixed.py`

This task installs the Open WebUI Pipelines container and implements Antonio's `pipe-fixed.py` — a semantic router that classifies every query, retrieves from web + Qdrant + (optionally) academic sources in parallel, merges, and injects into context before forwarding to the appropriate LiteLLM tier.

### MODE_CONFIG reference (from Antonio's validated architecture)

| Mode | Max Web Results | Max Qdrant Chunks | Max Academic | Use case |
|------|----------------|-------------------|--------------|----------|
| Fast | 5 | 10 | 5 | Quick lookups, classification |
| Auto | 10 | 15 | 8 | General chat |
| Expert | 100 | 25 | 15 | Deep research, analysis |
| Heavy/MoE | 250 | 30 | 20 | Multi-step agent tasks |
| Code-Heavy | 250 | 30 | 20 | Large codebase tasks |

### MODEL_CLASSIFICATION_RULES

```python
MODEL_CLASSIFICATION_RULES = {
    "Fast":       {"tier": "Fast",       "mode": "fast"},
    "Auto":       {"tier": "Expert",     "mode": "auto"},
    "Expert":     {"tier": "Expert",     "mode": "expert"},
    "Heavy":      {"tier": "Heavy",      "mode": "heavy"},
    "Code-Heavy": {"tier": "Code-Heavy", "mode": "code_heavy"},
}
```

- [ ] **Step 1: Write the pipelines docker-compose**

```bash
mkdir -p /var/home/justin/PROJECTS/Misc/LinkedInAntonio/stack/pipelines
cat > /var/home/justin/PROJECTS/Misc/LinkedInAntonio/stack/pipelines/docker-compose.yml << 'EOF'
services:
  pipelines:
    image: ghcr.io/open-webui/pipelines:main
    container_name: stack-pipelines
    ports:
      - "9099:9099"
    volumes:
      - ./pipe-fixed.py:/app/pipelines/pipe-fixed.py:ro
      - pipelines_data:/app/pipelines
    environment:
      PIPELINES_DIR: /app/pipelines
    restart: unless-stopped
    extra_hosts:
      - "host.docker.internal:host-gateway"
    networks:
      - llm-net

volumes:
  pipelines_data:

networks:
  llm-net:
    external: true
EOF
```

- [ ] **Step 2: Write `pipe-fixed.py`**

```bash
cat > /var/home/justin/PROJECTS/Misc/LinkedInAntonio/stack/pipelines/pipe-fixed.py << 'PYEOF'
"""pipe-fixed.py — Antonio Stack semantic router pipeline for Open WebUI."""
import asyncio
import httpx
import os
from typing import Optional

QDRANT_URL = os.getenv("QDRANT_URL", "http://memory-qdrant:6333")
SEARXNG_URL = os.getenv("SEARXNG_URL", "http://host.docker.internal:8888/search")
LITELLM_URL = os.getenv("LITELLM_URL", "http://stack-litellm:4000/v1")
LITELLM_KEY = os.getenv("LITELLM_MASTER_KEY", "sk-local-master-key")
EMBED_MODEL = "mxbai-embed"
COLLECTION  = "nexus"

MODE_CONFIG = {
    "fast":       {"web": 5,   "qdrant": 10, "academic": 5},
    "auto":       {"web": 10,  "qdrant": 15, "academic": 8},
    "expert":     {"web": 100, "qdrant": 25, "academic": 15},
    "heavy":      {"web": 250, "qdrant": 30, "academic": 20},
    "code_heavy": {"web": 250, "qdrant": 30, "academic": 20},
}

MODEL_CLASSIFICATION_RULES = {
    "Fast":       {"tier": "Fast",       "mode": "fast"},
    "Auto":       {"tier": "Expert",     "mode": "auto"},
    "Expert":     {"tier": "Expert",     "mode": "expert"},
    "Heavy":      {"tier": "Heavy",      "mode": "heavy"},
    "Code-Heavy": {"tier": "Code-Heavy", "mode": "code_heavy"},
}


async def _embed(text: str) -> list[float]:
    async with httpx.AsyncClient(timeout=30) as c:
        r = await c.post(
            f"{LITELLM_URL}/embeddings",
            headers={"Authorization": f"Bearer {LITELLM_KEY}"},
            json={"model": EMBED_MODEL, "input": text},
        )
        r.raise_for_status()
        return r.json()["data"][0]["embedding"]


async def _qdrant_search(query_vec: list[float], top_k: int) -> list[str]:
    async with httpx.AsyncClient(timeout=30) as c:
        r = await c.post(
            f"{QDRANT_URL}/collections/{COLLECTION}/points/search",
            json={"vector": query_vec, "limit": top_k, "with_payload": True},
        )
        r.raise_for_status()
    return [p["payload"].get("text", "") for p in r.json()["result"]]


async def _web_search(query: str, count: int) -> list[str]:
    async with httpx.AsyncClient(timeout=30) as c:
        r = await c.get(SEARXNG_URL, params={"q": query, "format": "json", "count": count})
        r.raise_for_status()
    return [f"{res['title']}: {res.get('content','')}" for res in r.json().get("results", [])[:count]]


class Pipeline:
    """Open WebUI pipeline: classify → retrieve → inject → forward."""

    class Valves:
        pass

    def __init__(self):
        self.name = "Antonio Semantic Router"

    async def on_startup(self):
        pass

    async def on_shutdown(self):
        pass

    async def pipe(
        self,
        user_message: str,
        model_id: str,
        messages: list[dict],
        body: dict,
    ) -> str | None:
        rule = MODEL_CLASSIFICATION_RULES.get(model_id, {"tier": "Expert", "mode": "auto"})
        cfg  = MODE_CONFIG[rule["mode"]]

        query_vec, web_results, qdrant_results = await asyncio.gather(
            _embed(user_message),
            _web_search(user_message, cfg["web"]),
            _qdrant_search([], cfg["qdrant"]),   # placeholder until vec ready
        )
        # Re-run Qdrant with real vector
        qdrant_results = await _qdrant_search(query_vec, cfg["qdrant"])

        context_parts = []
        if qdrant_results:
            context_parts.append("### Memory\n" + "\n---\n".join(qdrant_results[:cfg["qdrant"]]))
        if web_results:
            context_parts.append("### Web\n" + "\n---\n".join(web_results[:cfg["web"]]))

        if context_parts:
            injected = "\n\n".join(context_parts)
            messages = [{"role": "system", "content": f"Use this context:\n\n{injected}"}] + messages

        # Forward to correct LiteLLM tier
        async with httpx.AsyncClient(timeout=120) as c:
            r = await c.post(
                f"{LITELLM_URL}/chat/completions",
                headers={"Authorization": f"Bearer {LITELLM_KEY}"},
                json={**body, "model": rule["tier"], "messages": messages},
            )
            r.raise_for_status()
        return r.json()["choices"][0]["message"]["content"]
PYEOF
```

- [ ] **Step 3: Start the pipelines container**

```bash
cd /var/home/justin/PROJECTS/Misc/LinkedInAntonio/stack/pipelines
docker compose up -d
sleep 5
curl -s http://localhost:9099/ | head -5
```
Expected: HTML response (pipelines UI) or JSON status.

- [ ] **Step 4: Wire Open WebUI → Pipelines**

In Open WebUI → **Admin Panel → Settings → Connections**:
- Add OpenAI-compatible connection:
  - URL: `http://host.docker.internal:9099/v1`
  - API Key: `0p3n-w3bu!` (default pipelines key)
- Click **Save** and **Verify Connection**

The pipeline should now appear as a model named `Antonio Semantic Router`.

- [ ] **Step 5: Smoke test the full pipeline**

In Open WebUI, select model `Antonio Semantic Router`. Send:
```
What is the latest version of Python and what changed?
```
Expected: response includes web context citations + any matching Qdrant memory chunks.

- [ ] **Step 6: Add SEARXNG_URL env var (use host IP)**

```bash
# Get your host IP
HOST_IP=$(hostname -I | awk '{print $1}')
# Add to pipelines docker-compose environment:
echo "  SEARXNG_URL=http://${HOST_IP}:8888/search" \
  >> /var/home/justin/PROJECTS/Misc/LinkedInAntonio/stack/pipelines/docker-compose.yml
# Restart to pick up the env var
docker compose -f /var/home/justin/PROJECTS/Misc/LinkedInAntonio/stack/pipelines/docker-compose.yml restart pipelines
```

> **Note:** `host.docker.internal:8888` in the Python default is a fallback. The explicit host IP (from `hostname -I`) is more reliable on Linux for the SearXNG URL specifically.

- [ ] **Step 7: Commit**

```bash
cd /var/home/justin/PROJECTS/Misc/LinkedInAntonio
git add stack/pipelines/
git commit -m "feat: add Open WebUI pipelines container + Antonio semantic router pipe"
```
