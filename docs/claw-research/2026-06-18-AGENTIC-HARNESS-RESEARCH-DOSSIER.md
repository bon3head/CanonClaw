# Agentic Harness + Agentic Fact Sheet — Research Dossier (2026-06-18)

> **Purpose.** Durable checkpoint of the deep-research pass that reframed CanonClaw from
> "make A0+KAME work" into "build the Agentic Fact Sheet (crown jewel) + a free-inference
> orchestration harness, with the inference layer demoted to a swappable port." Captures
> **13 Perplexity web-grounded passes**, the **Gentleman Programming book** (Clean
> Architecture + AI-Orchestration chapters), and **4 grounded repo READMEs** (av/facts,
> OpenSpec opsx, TDD Guard, KAME engine). Companion to
> [`docs/CANONCLAW_MASTER_TIMELINE.md`](../CANONCLAW_MASTER_TIMELINE.md) (the build checklist).
>
> Every claim here is sourced. Where a source hedged on live values (rate limits, versions),
> that is flagged — verify before pinning. Nothing in this file is a `.facts` claim; it is
> research evidence that *feeds* the spec.

---

## 0. The decision this research drove

**Old framing (rejected):** A0 is the harness; KAME is the rotor; build a bespoke
capacity-probe + `/recommend` stack around them.

**New framing (adopted):** Clean Architecture. The inference provider is *infrastructure
behind a port*, never the core. The **Agentic Fact Sheet** (spec→code→test provenance +
un-fakeable merge gate + multi-layer anti-hallucination) is the **domain** and the product.
Free inference is a hard-required *utility* served through a swappable adapter (LiteLLM
gateway). The executor harness (Codex / OpenCode / A0 / a future custom Go-TUI) is a *choice*.

**Why the pivot is sound (4 load-bearing facts):**
1. **KAME ≡ a subset of LiteLLM's native Router.** You already run LiteLLM.
2. **Free coding models work only inside a tight planner/executor box** (≈32k effective ctx wall).
3. **Your IP — the cryptographically-linked spec→code→test "fact sheet" — has no off-the-shelf product.**
4. **The Gentleman book's Clean-Architecture verdict matches your unease with A0 verbatim.**

---

## 1. Inference layer — KAME vs LiteLLM (commodity, not IP)

**KAME engine (grounded from `github.com/Kame696/kame-api-engine` README):**
- API-**key** rotation plugin for Agent Zero. Rotates keys only — **does NOT select models**.
- Monkey-patches `LiteLLMChatWrapper.unified_call`, `Topic.summarize_messages`, `Bulk.summarize`.
- Per-key health scoped to `{provider}:{model}`: 60s sliding window of request timestamps,
  `sick_until` recovery time, consecutive-429 backoff, last-used tie-break.
- Picks the key with **most remaining capacity** (not round-robin); sleeps until soonest
  recovery if all exhausted. Daily-quota/out-of-credit → long cooldown (default 1h).
- Replaces `asyncio.Lock` with `threading.Lock` to fix a concurrency deadlock.
- Keys entered comma-separated in A0 settings; KAME never stores keys. Logs anonymize keys
  (`k0a770`), three log levels (silent/normal/verbose). **No external query surface.**

**LiteLLM Router (Perplexity #1 + LiteLLM docs):** natively supports multi-deployment
load-balancing, where **each API key is a deployment** under one `model_name`. Built-ins:
`cooldown_time`, `allowed_fails` (cool a deployment after N fails/min), `num_retries`,
cross-provider `fallbacks`, `enable_pre_call_checks`. Has a `/ui` dashboard.
- Source confirms `Router(model_list=..., allowed_fails=1)` cooldown semantics and
  fallback config. (litellm.vercel.app/docs/routing; docs.litellm.ai/docs/proxy/reliability)
- **Verdict:** LiteLLM does KAME's job natively, with a dashboard, without A0. KAME's one
  nicety (capacity-aware pick vs round-robin) is replicable or droppable. **Commodity.**

---

## 2. Free-tier inference reality (2026)

**Quality ceiling (Perplexity #2):** free/open coding models (gpt-oss-120b:free,
qwen3-coder, DeepSeek, codestral, GLM-4.5-Air) are solid for **bounded, well-scoped**
generation; they lag frontier models on multi-file state, long-horizon reasoning, and
**hallucinate APIs**. The hard wall is **effective context (~32k)** — matches our own
capacity-probe finding (groq 413 "Request too large" at 30k). Context-length degradation is
real even below the cap: ≥7.9% perf drop at 30k distraction tokens (arXiv:2510.05381).
→ "Free implementer + paid reviewer" is **viable only with small task chunks + strong tests + review.**

**Rate limits (Perplexity #4 — values approximate, VERIFY before pinning):** TokenMix/induwara
roundups cite Google AI Studio ~1500 req/day, Groq 30 RPM / ~14.4K rpd, OpenRouter free
~20 RPM / 50/day (→1000/day with ≥$10 credit), Cerebras ~1M tokens/day. Gotchas: per-request
TOKEN caps (TPM), per-**model** vs per-**key** quotas, daily reset timing, concurrency caps.
Aggregate throughput across 20+ keys is bounded by the most restrictive per-minute cap + retry
overhead (est. 20–40% extra token burn on retries), **well below** the arithmetic sum.

**Routing heuristic (Perplexity #6, four-tier):**
- (a) **Local LM Studio (3070 Ti, 8GB)** → util/mechanical only (syntax, boilerplate, classify).
- (b) **Free cloud key-pool via proxy** → bounded implementation / code-gen, first external fallback.
- (c) **Free Codex tier** → bounded agentic micro-tasks where frontier quality matters.
- (d) **Paid Claude Code** → orchestration, planning, review, the quality gate.
- Confidence-based escalation a → b/c → d; budget-aware rotation within (b).

---

## 3. Orchestration patterns (Gentleman book — load-bearing architecture)

From the book's **AI Orchestration Patterns** chapter:
- **Four base patterns:** Supervisor (hub-and-spoke), Hierarchical (≤2–3 levels), ReAct
  (iterative, accumulates context), **Plan-and-Execute** (separate capable Planner from cheap
  Executors). The book's favorite for complex tasks, with a **security bonus**: once the plan
  is fixed, tool/executor output *cannot inject new actions into it* → prompt-injection-resistant.
- **The Sacred Principle:** *"LLMs interpret and orchestrate. The domain validates and executes."*
- **Clean Architecture for AI:** *"LLMs are external infrastructure. Your domain must be pure,
  your application layer orchestrates, and AI adapters live in infrastructure. Never let the
  model make business decisions without domain validation."*
- Folder shape: `domain/` (pure, no AI deps, `ports/`) · `application/` (`agents/`,
  `orchestration/`, `use-cases/`) · `infrastructure/` (`llm/`, `mcp/`, adapters).
- Production reality: 3 error classes (execution / **semantic** / planning); retry+circuit-
  breaker+fallback-LLM; observability is non-optional (Langfuse/Phoenix); testing is layered
  (deterministic domain tests + agent component tests + LLM-as-judge + regression datasets).
- **Code Execution pattern (Anthropic):** agent writes a script that calls MCP servers vs many
  direct tool calls → up to **98.7% token reduction** (150k→2k in one case). Relevant to offload.

This is the architectural backbone of the whole reframe. The "Fact Sheet = domain" mapping is
a direct application of the Sacred Principle: the ledger is the deterministic validator that
the stochastic agents must satisfy.

---

## 4. Free-offload by Claude — proven mechanisms (Perplexity #7 round-1, #1+#7 round-2)

- **Claude Code headless:** `claude -p "<prompt>" --output-format json --max-turns N
  --allowedTools … --model …` (code.claude.com/docs/headless). Designed for automation/CI.
- **Claude can spawn external CLI agents as subprocesses** (Codex, OpenCode, Gemini, Qwen,
  Droid) headlessly and parse output. A community skill ("headless-cli-agents") codifies this.
- **The real token win is context hygiene, not magic:** delegating to a *fresh-context*
  executor avoids piling work onto one large context (HN #46744614, Inngest sub-agent-delegation).
  Claude-Code subagents (Task tool) get fresh context too — but **still run on paid Claude**.
  For *free* offload the executor must run on free models (free Codex, or OpenCode→free-key proxy).
- **Known limits:** nested Task spawning is restricted (anthropics/claude-code#4182); external
  orchestration needs your own glue + structured (JSON/diff) I/O + error handling.

**Codex free plan, agentically driven (Perplexity #7 round-2):**
- `codex exec` = non-interactive/headless mode, scriptable from a parent agent (stdout/stderr,
  exit codes). Good for **bounded** edits/transforms; struggles on large multi-file/long-running.
- Free tier (ChatGPT Free incl. Codex per developers.openai.com/codex/pricing): low TPM
  (community report: 10k TPM cap → `rate_limit_exceeded` on ~11k-token requests), shorter
  timeouts, lower queue priority, "limited to simpler operations." Third-party (CostBench) cites
  ~10,000 requests/month — **UNOFFICIAL, verify.** Exhausts fast under automated dispatch.
- **Trade-off the user named, confirmed:** Codex+Claude = frontier-quality (low hallucination)
  but **burns major rate limits fast, lasts less**. Free open-weight (OpenCode→OpenRouter/Groq)
  = truly free + scalable across 20+ keys but **higher hallucination risk** → must be gated hard.
  → Pattern: route **agentic/bounded** tasks to free Codex sparingly; **pure code-gen** to the
  proxy pool; everything passes the Fact-Sheet gate regardless.

---

## 5. Harness internals + build language (Perplexity #3 round-2)

- **Core agentic loop (universal):** perceive (read workspace) → plan → tool-use (fs/git/test/
  edit) → observe → repeat, with context compaction, a permission/guardrail layer, and streaming.
- **TUI frameworks:** Ink/React (Node — Claude Code's stack, fastest dev velocity) · **Bubbletea
  (Go — perf, static binary, smooth update loop)** · Ratatui (Rust — best runtime perf, steepest
  curve). dev.to Bubbletea-vs-Ratatui deep-dive confirms the trade matrix.
- **Recommendation for THIS user:** **Go + Bubbletea.** Matches deep Go/backend background,
  static single-binary deploy, and the `bubbletea` MCP skill is already installed. Highest
  ownership + velocity path to "Claude Code capability at a fraction of the price."
- **Single model gateway = LiteLLM proxy** centralizes streaming, token accounting, model
  switching → shrinks the harness's surface area.
- **Hard parts:** streaming/backpressure, sandboxed+reversible tool execution, context
  compaction, diff review, multi-model routing/fallbacks, TUI UX (panes/streaming/diffs).
- Clean-room references the user has rights to: **Claude-Code** + **OpenClaw** source.

---

## 6. THE FACT SHEET — anti-hallucination frontier (Perplexity #2,#5 round-1 + #1–#6 round-2)

The crown jewel. The user's existing stack already covers the 3 strongest layers; research
identified the missing layers that make "@implemented can't silently lie" *literally* true.

### Grounded contracts of the existing 3 tools
- **av/facts** (`github.com/av/facts`): `.facts` = Markdown+YAML atomic claims. Lifecycle
  `@draft → @spec → @implemented`. Command-backed facts run a shell cmd (exit 0 ⟺ true) =
  **execution grounding**; manual facts need agent validation = **LLM-as-judge**. Commands:
  `facts check [--agent claude] [--tags "a and not b"]`, `facts add "…" --section api`,
  `facts at/rt <id> <tag>`, `facts edit`, `facts init`. Stable short-hash IDs. Skills:
  facts / facts-discover / facts-refine / facts-implement.
- **OpenSpec opsx** (`Fission-AI/OpenSpec`): fluid lifecycle Explore→Propose→Develop→Apply→
  Verify→Archive. Artifacts in a dependency graph: Proposal→{Specs, Design}→Tasks; READY when
  upstream DONE. `openspec status --json` / `openspec instructions --json` feed agents context.
  = **spec provenance.**
- **TDD Guard** (`nizos/tdd-guard`): Claude-Code hook that **blocks impl without a failing
  test** and **blocks over-implementation** beyond current tests; lint integration; reporters
  for Vitest/Jest/pytest/PHPUnit/**Go**/**Rust**/RSpec/Minitest. = **test-first enforcement.**

### The layered anti-hallucination defense (mapped to the ledger)
Ranked by reliability (execution grounding is strongest):

| Layer | Technique | Catches | Tooling | Status in stack |
|---|---|---|---|---|
| **A. Spec provenance** | spec→code→test linkage, traceability matrix, `Traceables` that fail build if unreferenced (ReqToCode, arXiv:2603.13999) | drift from intent; orphan code | OpenSpec opsx | ✅ have |
| **B. Test-first** | no impl before failing test; minimal-impl block | premature/over-impl | TDD Guard | ✅ have |
| **C. Execution grounding** | run code vs tests; **most reliable** signal for invented APIs | runtime-wrong code, bad API usage | facts `command` fields | ✅ have |
| **D. Symbol/API verification** | LSP/`tsc`/rust-analyzer/`go vet` + AST resolve against real symbol table; **slopsquatting**/package-existence; RAG-confirm signatures via docs **before** accept | invented identifiers/imports/packages | rust-analyzer MCP, narsil MCP, context7, docs-rs | ⚠️ **NEW — add** |
| **E. Self-consistency / round-trip** | IdentityChain NL→code→NL Test-Output-Match; Clover consistency (87% accept / 100% reject of incorrect, Stanford); metamorphic testing | impl that doesn't match its own spec | round-trip harness + LLM | ⚠️ **NEW — add** |
| **F. Confidence / abstention** | semantic entropy (Nature s41586-024-07421-0), token-logprob detector (arXiv:2509.04492, top<10 logprobs suffice), SelectLLM confidence head, ensemble disagreement → **abstain/flag** not silently emit | "model doesn't know it's wrong" | UQ layer; gate verified vs needs-human-review | ⚠️ **NEW — add (this is the "knows it hallucinated" piece)** |
| **G. LLM-as-judge jury** | cross-model jury + rubric; **mutation testing** proves tests actually kill bugs (Meta arXiv:2501.12862; Stryker/go-mutesting/cargo-mutants); detect **test overfitting** (arXiv:2511.16858: GPT-4o 33% overfit rate) and trivial/tautological tests | weak/trivial tests, over-fit tests, false "satisfies requirement" | judge agents + mutation tools | ⚠️ **partial — have test-quality-lint; add mutation + jury** |
| **H. Tamper-evident provenance** | append-only signed ledger, bot-identity-only canonical writes, impl_hash+test_hash bound to spec decision, multi-sig (dev+QA+AI-verifier), git-based provenance (TCTracer, MITRE tamper-evidence) | faked "implemented" claims | Tier-5 CI bot, signed `.facts` evidence blocks | ✅ have (Tier 5) |

### Property-based testing (Perplexity #6 round-2) — the upgrade to plain TDD
- **PGS / Property-Generated Solver** (arXiv:2506.18315): two-agent loop (Generator + Tester),
  Tester derives **high-level properties/invariants**, falsifies via PBT, feeds precise failures
  back. **+37.3% correct-rate over plain TDD**, biggest gains on hard problems. Beats TDD because
  it doesn't trust biased/circular example tests.
- **Mutation testing as the test-quality oracle:** inject semantic faults; a real suite **kills
  mutants**; survivors prove the tests miss regressions (dev.to "missing safety net": 92% cov +
  green still shipped an AI dedup bug). Tooling: **fast-check + Stryker** (TS), **gopter +
  go-mutesting** (Go), **proptest + cargo-mutants, Kani/Prusti/Creusot** (Rust).
- → Fact Sheet's "meaningful test" requirement becomes mechanically enforceable: a fact's test
  must **kill ≥1 injected mutant** to count, not just pass.

### Schema for a machine-checkable, agent-read/write fact ledger (Perplexity #5 round-2)
- Record types: decision · implementation · test · signoff · commit · test-result · assertion.
- Fields: hash-ID · `spec_id` · `impl_hash` · `test_hash` · `signer_id`+signature+time ·
  `previous_record_id` (hash chain) · rationale · acceptance-criteria · **confidence_score** ·
  **mutation_score** · **consistency_score**.
- Validation: `impl_hash` exists at claimed commit · `test_hash` covers the criteria · signatures
  verify vs trusted keys · chain continuous. Format: JSON-LD or CBOR + human-readable manifest.
  (CanonClaw's existing `.facts` Markdown+YAML + Tier-5 evidence blocks is a lighter instance of this.)

---

## 7. Net synthesis — what to build (feeds the Master Timeline)

1. **Fact Sheet first** (the IP): fuse av/facts + OpenSpec + TDD-Guard, then bolt on the NEW
   layers D (symbol/API verify), E (round-trip self-consistency), F (confidence/abstention),
   G-upgrade (mutation + jury). Target: an `@implemented` claim is impossible to fake or to
   silently mis-implement; when the agent is unsure, the ledger **says so** (abstain/flag).
2. **Inference Gateway** (utility): LiteLLM proxy, all 20+ keys as deployments, native
   rotate/cooldown/fallback + `/ui` dashboard = the "see live keys + active model" requirement.
3. **Free-Offload Orchestration** (spine): Claude headless → bounded TDD task → free executor
   (Codex sparingly / OpenCode→proxy) → Fact-Sheet gate → review. Respect the ~32k chunk wall.
4. **Custom TUI Harness** (long game): Go + Bubbletea, clean-roomed from Claude-Code + OpenClaw,
   pointed at the same proxy + Fact-Sheet domain.

---

## 8. Source index (key citations)

- LiteLLM routing/reliability: litellm.vercel.app/docs/routing · docs.litellm.ai/docs/proxy/reliability
- Free-tier: tokenmix.ai (free-llm-apis-2026) · belski.me (inference-providers-2026) · induwara.lk
- Context degradation: arXiv:2510.05381 · OpenRouter free-model roundups (scribd 911040770)
- Plan/Execute + multi-agent: AgentCoder arXiv:2312.13010 · towardsdatascience Plan-Code-Execute · bvrobotics LRDDA (87.5% local-LLM TDD)
- Headless/offload: code.claude.com/docs/headless · claude-plugins.dev headless-cli-agents · HN 46744614 · Inngest sub-agent-delegation
- Hallucination detection: zylos.ai 2026-01-27 · SelfCheck arXiv:2502.01812 · semantic entropy Nature s41586-024-07421-0 · token-logprob arXiv:2509.04492 · SelectLLM (OpenReview ZVZGjtP5VB)
- Round-trip/self-consistency: IdentityChain arXiv:2310.14053 (ICLR'24) · Clover (ai.stanford.edu/blog/clover) · transient-refactor arXiv:2510.25406
- LLM-as-judge / overfitting: arXiv:2408.11729 · arXiv:2510.09738 (Turing-test for judges) · arXiv:2511.16858 (test overfitting) · arXiv:2512.01232 (coverage judge) · microsoft/llm-as-judge
- PBT/mutation: PGS arXiv:2506.18315 · Meta mutation-guided arXiv:2501.12862 · dev.to mutation-testing-safety-net · rust-lang verification (Kani/Prusti/Creusot)
- Provenance/traceability: ReqToCode arXiv:2603.13999 · TCTracer (10.1007/s10664-021-10079-1) · MITRE tamper-evident provenance · ISO-26262 RTM (Parasoft)
- Codex headless/free: developers.openai.com/codex/pricing · promptlayer codex-headless · developersdigest codex-exec-ci · community.openai.com 1372439 · costbench (unofficial 10k/mo)
- Harness/TUI: dev.to Bubbletea-vs-Ratatui · opencode.ai/docs/cli · Gemini CLI changelogs
- Gentleman Programming book: chapters `ai-orchestration-patterns`, `clean-architecture`, `hexagonal_architecture`, `software-architecture`
- Repo READMEs (grounded): av/facts · Fission-AI/OpenSpec (opsx.md) · nizos/tdd-guard · Kame696/kame-api-engine
