# esapiens — logic extraction

**Paper:** *eSapiens: A Platform for Secure and Auditable Retrieval-Augmented Generation* (arXiv 2507.09588)
**Track:** `logic.md` (modular-agent + RAG-orchestration pattern, no codegen)
**Drives:** the Hub Manager **persona builder** (role-blocks), the **prompt-template library** concept, the **stateless FastAPI orchestration** shape, and the **self-correction loop** pattern (mirrored in our flywheel / guard).

## Sapiens creation — role-based modular agent design (the key pattern)

An agent ("Sapiens") is **assembled from independent role blocks**, each block encapsulating:
- a **system prompt**,
- **allowed tool calls**,
- **guard rules**.

Blocks compose like Lego — one "finance analyst" role can share its tool stack with multiple reporting bots while still inheriting global audit policies. Each block carries a **version tag** → Git-style diff + rollback, so upgrades don't break existing workflows.

No-code deployment: a 3-step wizard captures (1) metadata, (2) data sources, (3) trigger logic → "Publish" → platform provisions vector indexes, signs API keys, rolls out to SaaS / VPC / on-prem k8s with blue-green. CI hooks export latency / cost / citation-coverage to observability tools.

Domain persona templates: 20+ pre-configured personas (customer support, financial analyst, legal reviewer, medical scribe, R&D researcher) ship with tuned prompts + industry lexicons + mini eval sets. Clone & extend with custom entities / forbidden topics. Continuous-eval dashboards flag drift and suggest prompt refinements.

## Prompt Management System

- **Prompt Template Library** — multi-level repo; templates grouped by visibility scope: `public gallery` / `team library` / `personal drafts`; tagged by industry / role / task. Each entry = {prompt text, short abstract, sample output, metadata (owner, last-modified)}. Search/filter by keyword; clone into your workspace; rich-text editor (Markdown + JSON examples).
- **Quick Action Prompts** — lightweight single-purpose snippets for high-frequency tasks (release notes, contract highlights, GTM checklists). Expose only a few params via a short form; insertable into chat panel / workflow builder / Sapiens wizard. At runtime the system injects the user values → returns a ready answer in seconds. All executions inherit the platform permission model + audit trail (usage stats + generated content logged automatically).

## Security & access control (the "auditable" half)

- Transport: HTTPS; storage: encrypted at rest (paper uses S3 + AES-256). *(For us: local-only, so this is "data never leaves the box" — but keep the principle: encrypt anything persisted that's sensitive.)*
- **Fine-grained access control + tenant isolation** — restrict upload/modify/delete to authorized users; multi-level perms (private bots, org-scoped bots); strong isolation, no cross-access.
- **Immutable versioned knowledge base** under tenant-scoped policies; continuous usage monitoring; **all user actions in audit logs**; periodic backups.
- Vector-DB isolation (physical + logical).
- LLM/prompt-level: choose models on security performance; encrypt + log prompt data; periodic model security reviews; **sanitization to mitigate prompt injection / data leakage**.
- System-wide: CAPTCHA on registration, IDS, regular patching, strict internal access, security training, redundancy/failover, **nonce values on all API interactions to defend replay attacks**.
- Governance: 4 default roles (Owner / Admin / Editor / Viewer) + custom fine-grained scopes ("read vector index only", "execute but not edit workflow"); team-based workspaces partitioned by dept/project — assets (Sapiens, prompts, connectors) inherit team ACLs; admin dashboard tracks API calls / token spend / latency / model mix with drill-down per user/agent for cost allocation + anomaly detection.

## API & embed

- RESTful API: `query`, `generate`, `vector-write`, `workflow-trigger`; auth = scoped API keys + optional OAuth2 service accounts.
- Embeddable UI: lightweight JS widget for the chat panel or a single Sapiens; iframe + React hooks. *(Note: for our Hub the UI is Vue — the *concept* of an embeddable single-agent panel is reusable; the implementation is Vue components, not React.)*
- Third-party connectors: Slack / Teams / Notion / Confluence adapters that invoke a Sapiens, return citations, push outputs.

## DEREK — RAG QA engine (reference for our retrieval path)

Preprocessing: LangChain-standard loaders (Doc/Txt/PDF/EPUB) → chunk **1000 tokens, 150-token overlap** → embed → hybrid vector index (paper: Elasticsearch Cloud). *(Our ingest already does 60-line chunks / 10-line overlap for code; for documents, 1000/150-token chunking is the reference.)*
Intelligent recall workflow:
1. **Query refinement** — rewrite the user query with an LLM for tighter semantic alignment.
2. **Hybrid retrieval** — keyword + semantic similarity; return top-50 snippets.
Answer generation + QA:
3. **Prompt optimization** — CO-STAR format (Context, Objective, Style, Tone, Audience Requirements).
4. **Multi-agent validation** — secondary verification of the answer (paper uses LangGraph); insufficient answer ⇒ trigger an online search or re-generation.

## THOR — structured-data (NL→SQL) agent (reference for closed-loop self-correction)

Decoupled design: **orchestration layer** (receive NL input, classify intent/task type, route) + **execution layer** (functional agents: SQL generation, result interpretation, exception handling w/ self-correction). SQL-gen agent = semantic understanding + DB-schema awareness → supports conditions/aggregations/multi-table joins. Result-interpretation agent → structured analysis + NL generation (key values, trends → human-readable). On query failure / unsatisfactory result → **self-correction module** auto-triggers: reconstruct query intent, multi-round generation; retry up to a fixed number of times, guided by LLM feedback + scoring.

## Overall agent-oriented system architecture

Multi-agent coordination: **Supervisor Agent** routes a query → `Data Analyze Agent` (structured/SQL), `Knowledge Base Agent` (RAG over unstructured docs), or `Other Agents` (web search, summarization). Each path terminates in LLM-powered functional agent(s) producing user-facing text.
- *Knowledge Base Agent path:* Supervisor → Retriever (vector search → top-k snippets) → LLM Document Answer Agent (context + question → grounded answer, optional source citations).
- *Data Analyze Agent path (closed loop):* Supervisor classifies as structured → SQL Generation Agent (schema-aware → SQL) → execute against warehouse → **Self-Correction & Rating**: empty result / error / low-quality rating ⇒ LLM analyzes failure, regenerates SQL, retry → Result Interpretation Agent (tabular → KPIs/trends → NL) → Answer Delivery (concise or detailed).

## Map to our codebase

- **Persona builder (Workspace view)** — model an agent as a list of **role-blocks** `{system_prompt, allowed_tools, guard_rules, version_tag}`; drag/compose; store as JSON; version tags give diff/rollback. This is the concrete schema the magentic-ui Workspace view references.
- **Prompt-template library** — a Hub feature: `{prompt_text, abstract, sample_output, owner, modified, scope ∈ {public, team, personal}, tags}`; "Quick Actions" = parameterized one-shot prompts. Persist in Redis or a small SQLite; expose via `routers/` (future).
- **Stateless FastAPI orchestration** — keep Hub backend routers stateless; all state in Redis/Qdrant; the Supervisor→{KB,Data,Other} routing is the same shape as our `src/router/slm_classifier.py` → tier mapping.
- **Self-correction loop** — the THOR retry-up-to-N-with-LLM-feedback pattern is exactly the shape of (a) the Coder agent's 3× regen, (b) our flywheel stage-7 procedure refinement, (c) any "validate output → on fail, regenerate" path in `routers/`. Reuse the shape: `for attempt in range(N): out = gen(); if rate(out) ok: break; feedback = critique(out)`.
- **Audit/governance** — every mutating Hub endpoint logs `{who, what, when, before, after}` to a Redis audit list; nonce on state-changing POSTs; the 4-role model (Owner/Admin/Editor/Viewer) is overkill for single-user but keep the audit log.
