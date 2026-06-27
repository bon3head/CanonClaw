# KAME-style Rotation Gateway — research-grounded architecture options + recommendation

**Date:** 2026-06-26 · **Author:** Claude Opus 4.8 · **Grounding:** sequential-thinking (6-step
chain), Perplexity MCP (web), gentleman-book MCP (Clean/Hexagonal/AI-Orchestration chapters), a
WebFetch of `docs.litellm.ai/docs/routing`, plus the two companion extractions
(`…KAME-ROTATION-EXTRACTION.md`, `…INFERENCE-RUNTIME-DECISION.md`). Requirements anchor:
`2026-06-26-ROTATION-GATEWAY-USER-INTENT.md`.

> **This is a research/decision doc, not a build order.** It presents options with tradeoffs and a
> recommendation. No code is written until the operator picks an option and a spec card is authored
> (Solo Dev OS P1).

---

## 0. The reframing (argue, then choose)

The operator's hypothesis — *"clean-room port KAME's LiteLLM rotation into an OpenCode extensible
tool"* — needs two corrections before it can be built, both evidence-backed:

1. **An OpenCode tool/plugin cannot be the rotation core.** OpenCode has no native multi-key
   rotation, and a custom tool/plugin **cannot intercept the agent's own provider request to swap
   the API key per call** (`…INFERENCE-RUNTIME-DECISION.md` §"load-bearing constraint"; OpenCode
   docs MCP). Rotation **must terminate at the proxy/provider layer**. An OpenCode tool can *report,
   select, or drive* rotation — it cannot transparently rotate the agent's inference.

2. **Don't rebuild the router; port the *brain*.** CanonClaw law (CLAUDE.md §0, KAME-ROUTING.md)
   says "KAME ≡ LiteLLM native router — don't build a competing TS router." That still holds for the
   **commodity** (OpenAI-compat surface for 100+ providers, transport, base load-balance, streaming
   passthrough). But the WebFetch of LiteLLM's routing docs confirms LiteLLM's **cooldown is uniform
   across error classes** (429 = 5xx = 401 = 5s default), it **never long-benches** a daily-exhausted
   or auth-bad key, and it has **no mid-stream retry**. KAME's *actual IP* is exactly that gap: a
   7-class failure state machine with class-specific cooldowns + adaptive backoff + daily-vs-
   per-minute disambiguation. **So the design is "keep LiteLLM as substrate, ADD KAME's
   classification brain" — which honors §0 AND the operator's intent.**

Architecture principle (gentleman-book, Ch.19 *AI Orchestration Patterns*, conclusion): *"LLMs are
external infrastructure. Your domain must be pure, your application layer orchestrates, and AI
adapters live in infrastructure. Never let the model make [the control decision]."* → The rotation
gateway is an **infrastructure adapter behind the existing executor/inference port**, transparent to
and uncontrollable by the agent (consistent with the Sacred Principle: *LLMs interpret; the gate
validates*). This is itself the argument against making rotation an agent-callable tool (wrong layer
for a control decision) and for keeping it a transparent proxy/sidecar.

---

## 1. Constraints scorecard (from the intent anchor)

| MUST | How it's satisfied by the recommended class of design |
|---|---|
| Universal across 25+ keys / all providers | LiteLLM substrate already normalizes 100+ providers; KAME brain is provider-agnostic arithmetic |
| Mid-stream retry | **Honest contract** (see §4): transparent failover *before first token*; clean turn-restart after. True mid-stream resume is impossible with current providers (no resume token) — neither LiteLLM nor KAME do it |
| Auth served securely | Keys held server-side in the proxy/sidecar; client/agent sees one local endpoint; KAME-style SHA-fingerprint masking in logs |
| Token-frugal ("won't eat tokens") | Routing is **pure arithmetic on a health map** — the control plane never calls a model to decide routing |
| NOT an MCP server | Recommended designs are a proxy/sidecar, not MCP (and MCP is rejected on the merits — §2 O5) |

---

## 2. The five options, with tradeoffs

| # | Option | Where the KAME brain lives | Verdict |
|---|---|---|---|
| **O1** | **Native LiteLLM only** | nowhere (uniform cooldown) | ❌ insufficient — fails the failure-class requirement |
| **O2** | **LiteLLM + custom callback/cooldown hook** | inside the LiteLLM proxy | ✅ smallest surface *if the hook API allows per-error cooldown override* (unverified) |
| **O3** | **Standalone TS/Bun reverse-proxy** (full rebuild) | the sidecar (also re-implements transport) | ⚠️ violates §0; must re-implement provider normalization — large |
| **O3b** | **Hybrid: classification sidecar IN FRONT of LiteLLM** | the sidecar; LiteLLM does transport | ✅ **safest universal answer** — reuses commodity, owns the IP |
| **O4** | **OpenCode plugin/tool** | the agent layer | ❌ as core (can't intercept provider calls); ✅ as a **control/observability tool** over O2/O3b |
| **O5** | **MCP server** | an MCP server | ❌ rejected (operator + hot-path latency/bottleneck) |

### O1 — Native LiteLLM only
- **Pros:** zero new code; already configured (`infra/litellm/litellm-config.yaml`). Multi-key idiom
  confirmed by WebFetch: *multiple `model_list` entries sharing one `model_name`, each with its own
  `api_key`* — exactly what's already there; router load-balances across them.
- **Cons:** uniform 5s cooldown means a **daily-exhausted key is re-probed every few seconds**
  (wastes the call + the key), and an **auth-bad key is never disabled** — the two failure modes that
  most degrade a sustained free-tier loop. No failure-class awareness = the KAME value is absent.
- **Use it as:** the baseline you must measure KAME's added value *against* (P0 below).

### O2 — LiteLLM + custom callbacks/cooldown hook
- **Mechanism:** keep the proxy; add a `CustomLogger`/async failure hook (LiteLLM
  `/docs/observability/custom_callback`, `/docs/proxy/call_hooks`) that runs KAME's `classifyError`
  and sets a per-error cooldown. LiteLLM ships `router_utils/cooldown_handlers.py` and env-tunable
  thresholds (`DEFAULT_COOLDOWN_TIME_SECONDS`, `DEFAULT_FAILURE_THRESHOLD_PERCENT`), so the
  machinery exists.
- **Pros:** reuses LiteLLM's transport, OpenAI-compat surface, secret isolation, and streaming
  passthrough; least new code; stays "inside" the sanctioned router.
- **Cons / RISK:** LiteLLM's *public* hook surface is mostly **observability + `custom_should_retry`**
  — whether you can cleanly **override the cooldown DURATION per error class** (vs just log/deny) is
  **unverified** and may require patching internals (churn risk). **This is the spike (P1).**

### O3 — Standalone TS/Bun reverse-proxy (full rebuild)
- **Pros:** total control of the 7-class state machine, fast-thaw, fingerprinting; one owned,
  unit-testable component; OpenCode just points `baseURL` at it.
- **Cons:** you must **re-implement provider normalization** (Gemini/OpenRouter/Groq/Cerebras/
  SambaNova/Mistral/NVIDIA request+error shapes) — duplicating LiteLLM's core value and **violating
  §0**. Large, brittle, high-maintenance. Only justified if LiteLLM must be removed entirely.

### O3b — Hybrid: classification sidecar in front of LiteLLM ✅ recommended default
- **Mechanism:** a thin TS/Bun service exposes one OpenAI-compatible endpoint, owns the KAME health
  map + `classifyError` + `selectKey`, and **delegates the actual provider call to LiteLLM** (proxy
  HTTP or the `litellm` SDK) for transport + normalization + streaming. On a classified failure it
  benches the key (KAME cooldown) and rotates; LiteLLM still handles the wire.
- **Pros:** clean separation — **commodity reused (LiteLLM), IP owned + testable (sidecar)**; does
  **not** depend on LiteLLM's hook surface being flexible enough (de-risks O2); keys server-side;
  pure-arithmetic routing (token-frugal); maps cleanly to a Clean-Architecture **infrastructure
  adapter behind the executor/inference port**; usable by OpenCode, a Claude agent, or standalone via
  the local endpoint.
- **Cons:** one more hop (negligible LAN latency); must implement streaming passthrough + the
  `got_any_chunk` re-raise if true token streaming is needed (buffered streaming avoids this).
- **Reference:** Bifrost AI Gateway is a real-world Go gateway doing exactly "key rotation on retries
  + cross-provider fallback" (Perplexity result) — a proof the pattern works and a study target.

### O4 — OpenCode plugin/tool
- **As the rotation core:** ❌ impossible (can't intercept the agent's provider request).
- **As a complement:** ✅ a `.opencode/tools/rotation_status.ts` (or plugin tool) that calls the
  sidecar's control API to **show cooldowns / force-bench a key / report which key served** — useful
  observability for the agent + `dash`, layered on O2/O3b. This is the legitimate, valuable form of
  the operator's "OpenCode extensible tool" idea.

### O5 — MCP server
- ❌ Operator-rejected, and rejected on merits: Perplexity + gentleman-book (Ch.19: *"orchestration
  patterns are MCP-agnostic; MCP changes how you expose tools, not how agents coordinate"*) agree MCP
  is a **policy/tool-integration plane, not a high-throughput inference hot-path** — it adds latency
  and a central bottleneck. Inference routing belongs in the data plane (proxy/sidecar).

---

## 3. Recommendation

**Adopt the hybrid (O3b) as the default, with O2 as a lighter-weight alternative if the spike
succeeds, and O4 strictly as a control/observability layer.** Concretely, a phased path:

- **P0 — PROVE THE EXISTING PATH (do this first; it's the real blocker).** You cannot improve a
  rotation system you have never run. Create `.env` from `/mnt/c/_DEVELOPMENT/.secret/
  accs_n_keys_AI.txt`, `pip install litellm` into `.venv`, boot the proxy, and hit each group alias
  (`free-coder|free-chat|free-util|free-any`) once. This gives a **real baseline** to measure KAME's
  added value against, and closes the gap flagged in `…DEVOS-STATE-AUDIT.md` §5 +
  `inference_rotation_not_wired` memory.
- **P1 — SPIKE O2 (time-boxed).** Can a LiteLLM custom callback/cooldown hook override per-error
  cooldown *duration*? If **yes** → O2 (smallest surface). If **no** → O3b.
- **P2 — BUILD the brain.** Port KAME's **6 portable pure units** (`selectKey`, `markHealth`,
  `classifyError` + `isDaily/isAuth/isTerminal/extractRetryDelay`, `thaw`, carousel) per the
  minimal-surface spec in `…KAME-ROTATION-EXTRACTION.md`, in **TS/Bun** (matches the stack), behind
  the existing **executor/inference port** — as an O2 hook *or* the O3b sidecar. TDD, bun:test.
- **P3 — EXPOSE (optional).** Add an OpenCode control tool over the sidecar for observability.

**Default if forced to choose now: O3b.** It is the safest universal answer because it does not
depend on LiteLLM's hook surface being flexible enough, keeps the KAME brain fully owned and
unit-testable, and slots cleanly into CanonClaw's Clean Architecture.

---

## 4. The honest "mid-stream retry" contract

Stated plainly because the intent anchor lists it as a MUST and it's the one requirement that cannot
be met as literally phrased:

- **Achievable:** failover **before the first token** is fully transparent (rotate + retry
  invisibly). This is where 429/503 storms actually occur, so it covers the common case.
- **NOT achievable:** resuming a *half-streamed* response on a new key — no provider exposes a resume
  token, and re-issuing duplicates already-emitted content. LiteLLM retries only pre-first-token
  (WebFetch); KAME explicitly **re-raises** after `got_any_chunk` (extraction §5).
- **Therefore:** post-first-token failures surface a **clean turn-restart with intact history**
  (KAME's behavior). For an executor that consumes whole responses, **buffered streaming** (or
  non-streaming) at the rotation boundary makes failover trivial and is the recommended default;
  reserve true token-streaming (with the re-raise semantics) for a human-facing UI.

---

## 5. DONE-WHEN for the rotation epic (proposed)
1. `.env` exists (chmod 600, from the master keys file); `litellm` installed in `.venv`; proxy boots;
   each of the 4 group aliases returns a live completion (recorded as a verbatim evidence block).
2. A chosen architecture (O2 or O3b) is ratified in an ADR, with the §0 reconciliation recorded.
3. The 6 KAME units are ported in TS/Bun behind the executor/inference port, TDD-green (bun:test),
   with a test that simulates a daily-429 → long bench and a per-minute-429 → short bench (proving
   failure-class differentiation, the IP).
4. A failure-injection run across ≥10 keys shows the pool surviving sustained load without a manual
   restart (KAME's core promise), measured against the P0 baseline.
5. Secrets never leave the gateway; logs show fingerprints, not keys.
6. Optional: OpenCode `rotation_status` control tool returns live cooldown state.

---

## 6. Sources
- **Perplexity (web):** gateway-architecture comparison (sidecar / LiteLLM+hooks favored; MCP poor
  for hot-path; Bifrost AI Gateway native key-rotation-on-retry; `p32929/openai-gemini-api-key-
  rotator` zero-dep 429-rotating proxy); LiteLLM `cooldown_handlers.py`, `call_hooks`,
  `custom_callback`, cooldown-threshold env tuning.
- **WebFetch `docs.litellm.ai/docs/routing`:** uniform cooldown across classes; no permanent
  auth-disable; multi-key = multiple `model_list` entries sharing `model_name`; routing strategies
  (simple-shuffle default, usage-based-v2, latency-based, least-busy, cost-based); retries
  pre-first-token only.
- **gentleman-book (en):** Ch.19 AI Orchestration Patterns (LLMs = external infra; MCP-agnostic
  orchestration); Ch.3/18 Hexagonal (adapters as the external-system membrane; resilience/fallbacks
  at the boundary); Ch.7/13 Clean Architecture (swap external provider → touch only the infra
  adapter).
- **Companion extractions:** `…KAME-ROTATION-EXTRACTION.md` (the 7-class engine + portable units),
  `…INFERENCE-RUNTIME-DECISION.md` (OpenCode adopted; tool can't intercept provider calls).
- **sequential-thinking:** 6-step chain recorded this session (frame → commodity-vs-IP reconcile →
  enumerate O1–O5 → apply hexagonal principle → mid-stream honesty → land phased recommendation).
