# Market pain-points, categorical-superiority validation, and the 2 best gateway ideas

**Date:** 2026-06-26 · **Method:** Perplexity (web + social, forum-emphasized) on user pain points
with LiteLLM, rotation proxies, AI coding harnesses, agent memory, and provenance; mapped onto
CanonClaw's product pillars + the categorical-superiority gate; folded through a 3-thought
sequential-thinking pass. Companions: `…KAME-PORT-ARCHITECTURE-OPTIONS.md`, `…LITELLM-SOURCE-MAP.md`,
`…ROTATION-GATEWAY-USER-INTENT.md`, `…INFERENCE-RUNTIME-DECISION.md`. **Research/decision only —
nothing locked in.**

> **Why this matters.** The forum evidence is strong external validation that CanonClaw is building
> for *real, top-ranked* pain — not a self-invented thesis. A 1,000+ forum-post scan ranks AI coding
> agent **unreliability (confident incorrectness, faked task completion, compounding bugs) as the #2
> developer pain point, behind only cloud-billing failures** ([theagenttimes](https://theagenttimes.com/articles/developer-complaint-mining-reveals-ai-agent-trust-as-a-top-p-bea87626)).
> That is precisely what the Agentic Fact Sheet exists to kill.

---

## 1. Pain points → CanonClaw pillar that solves it (market validation)

| Forum pain point (cited) | CanonClaw pillar that answers it |
|---|---|
| **"Faked task completion / confident incorrectness / subtle compounding bugs"** = #2 dev pain ([theagenttimes](https://theagenttimes.com/articles/developer-complaint-mining-reveals-ai-agent-trust-as-a-top-p-bea87626); [HN 47545748](https://news.ycombinator.com/item?id=47545748) "changes go out in a more and more broken state") | **Agentic Fact Sheet** — `@implemented` is a claim, not a wish; un-fakeable gate; test-quality lint kills trivially-passing assertions |
| **"Treat AI commits as untrusted until CI verifies"** + **"tamper-evident audit layers agents cannot modify"** + **"machine-checkable provenance tying spec↔code↔test"** ([agents-shire](https://www.agents-shire.sh/blog/why-ai-agents-lose-context), provenance threads) | **Layer-4 CI trust boundary** (bot is the only canonical-`.facts` writer) + **immutable Layer H** (tamper-evidence) |
| **"They forget everything between sessions / memory decay / context rot / dumber after compaction"** ([cleanaim](https://cleanaim.com/resources/guardrailed-ai/ai-coding-assistant-context-loss/), [vibecodinglife FB](https://www.facebook.com/groups/vibecodinglife/posts/2037382460183614/)) + **"explicit acceptance criteria survive where prose plans fail"** ([agiflow](https://agiflow.io/blog/ai-coding-agents-losing-context)) | **Novel memory system + `CONTEXT.md` external memory + testable DONE-WHEN spec cards** (Solo Dev OS P1) |
| **LiteLLM: "budget limits aren't enforced, config/state mismatches, budget blowouts"** ([HN 45986731, smcleod](https://news.ycombinator.com/item?id=45986731)); dense `config.yaml`; opaque "which key served"; daily-vs-per-minute confusion | **Bespoke rotation gateway** — deterministic quota/cooldown, agent-first composable config, per-key observability |
| **"Keys leak into LLM context (every provider sees every other provider's keys in the serialized request)"** ([OpenClaw #8615](https://github.com/openclaw/openclaw/issues/8615)); **"Stop rotating, start expiring"** ([apistronghold](https://www.apistronghold.com/blog/attackers-move-in-minutes-rotation-takes-days)) | **Server-side key custody + masking** (categorical-superiority: token forgery, secret leakage, egress) |
| **"Burning paid budget on cheap tasks"** ([agentbuild](https://newsletter.agentbuild.ai/p/5-major-pain-points-ai-agent-developers)) | **Tiered routing** — Claude Pro for architecture only; free tiers for bulk (Solo Dev OS P10) |
| **"Rigid / non-composable, monolithic config"** | **Agent-first fully composable configs** (the operator's stated north-star) |

---

## 2. Competition & security — the categorical-superiority case (cited)
Security research + forum reports confirm the failure classes CanonClaw's gate must categorically defeat,
and surface a live risk in our chosen runtime:
- **OpenHands insecure-behavior study** (5 LLM backends): systematic CWE-200 (data exposure), CWE-284
  (improper access control), CWE-494 (code integrity) in coding-agent trajectories
  ([arXiv:2507.09329](https://arxiv.org/html/2507.09329v1); [OpenReview](https://openreview.net/pdf?id=k6QhzThVSS)).
- **CODEAGENTJAIL**: jailbreaks are **agent-agnostic** across OpenHands / SWE-Agent / Codex → defenses
  must be execution-aware, not prompt-only ([OpenReview](https://openreview.net/pdf?id=dpVhlf13tk)).
- **⚠️ Unauthenticated remote code execution in OpenCode** ([HN 46581095](https://news.ycombinator.com/item?id=46581095))
  — our **adopted runtime** has had a CVE-class RCE. The harness boundary (sandbox, egress control,
  permission hooks) must contain OpenCode, not trust it. Feeds the categorical-superiority E2E gate.
- OpenHands ships a risk-assessment + user-confirmation security flow ([docs](https://docs.openhands.dev/sdk/arch/security)) —
  a baseline competitors have; CanonClaw must exceed it with the immutable provenance ledger.

**Gaps unaddressed across ALL competitors (the open ground CanonClaw can own):** a tamper-evident,
cryptographically-verifiable provenance ledger; non-exportable server-side key custody; a
model-agnostic governance layer the agent **cannot** override; and trusted higher-level orchestration
(e.g. Claude) over a sandboxed executor. This is the CanonClaw thesis, now externally corroborated.

---

## 3. The 2 best gateway ideas (tradeoffs) — for the rotation port specifically

Both reuse LiteLLM's commodity (provider normalization, transport, streaming, pre-call rpm/tpm
caps); they differ in **where KAME's failure-class brain + key custody live.** (Full primitive
inventory: `…LITELLM-SOURCE-MAP.md`.)

### IDEA A — "Sculpt LiteLLM" (native-adjacent; O1 → O2)
Run LiteLLM with per-key `rpm`/`tpm` pre-emption + `usage-based-routing-v2` + `AllowedFailsPolicy`
+ `RetryPolicy` + `fallbacks`; when class-specific cooldown is required, add a Python
`CustomRoutingStrategyBase` that writes a per-entry `cooldown_time` into `cooldown_cache`.
- **+** Fastest to working; least code; maximal reuse; battle-tested transport; observability + zero-
  downtime key rotation come "for free."
- **−** **Python** (off the TS/Bun stack); dense YAML config (the exact thing forums complain about —
  not "agent-first composable"); **key custody + the "immutable / agents-can't-destroy" guarantee
  live inside a third-party process we don't fully own** → weaker categorical-superiority story.

### IDEA B — "Own the brain, rent the transport" (O3b sidecar)  ← recommended for user context
A thin **TS/Bun** OpenAI-compatible gateway that **owns**: (1) server-side key custody (masked, never
in agent context), (2) the KAME 7-class failure state machine (`…KAME-ROTATION-EXTRACTION.md`), (3) an
**agent-first composable config** as a first-class CanonClaw port (hexagonal: rotation = infra adapter
behind the inference port), (4) an **immutable rotation-audit log** + a control API the Claude
orchestrator / an OpenCode tool can read. It **delegates the provider call to LiteLLM** (transport /
normalization / streaming) — renting the commodity, not rebuilding it.
- **+** Stack-pure (TS/Bun); **full ownership of the security-critical layer** → maps directly to
  categorical superiority (custody, no key-leak-into-context, tamper-evident, agents-can't-destroy);
  composable config the operator/Claude can drive; clean home for a control API + Prometheus; sovereign.
- **−** More code than A; one extra network hop; own state store (file/Redis) for cooldown persistence;
  must implement streaming passthrough (buffered streaming sidesteps the mid-stream limit).

### Which is more tuned to YOUR context → **IDEA B**
It is the only option that simultaneously satisfies **stack-purity + agent-first composable configs +
the categorical-superiority custody/immutability pillars**, while still renting LiteLLM's commodity
transport (honoring "don't rebuild the router," CLAUDE.md §0). Idea A is the pragmatic fallback if
speed is ever traded for stack-purity.

**Honest sequencing (unchanged, non-binding):** **Stage 0 — prove native LiteLLM (O1) first** to
*measure* whether the brain is even needed for the throughput goal; only build Idea B if Stage 0
leaves the failure-class gap (daily-vs-per-minute cooldown duration) open. The **decision-gating
spike** (can a custom routing strategy set per-entry `cooldown_time`?) further tells whether B must
fully own cooldown or can lean on LiteLLM's cache. See `…LITELLM-SOURCE-MAP.md` → INTEGRATION PLAN.

---

## 4. Sources (forum-emphasized)
- theagenttimes — complaint-mining ranks agent unreliability #2 · HN 47545748 "uncomfortable truths" ·
  HN 45986731 LiteLLM budget/state bugs · OpenClaw #8615 multi-key + key-leak-into-context ·
  apistronghold "stop rotating, start expiring" · trufflesecurity leaked-key rotation ·
  Leeroopedia LiteLLM cooldown thresholds.
- Memory/provenance: cleanaim context-loss · briefhq · agiflow (acceptance criteria survive) ·
  agentmemory (MCP persistent memory) · agents-shire (persistence vs memory) · dev.to memory-decay.
- Security/competition: arXiv:2507.09329 + OpenReview k6QhzThVSS (OpenHands insecure behaviors) ·
  OpenReview dpVhlf13tk (CODEAGENTJAIL, agent-agnostic) · HN 46581095 (OpenCode unauth RCE) ·
  OpenHands security docs · LibHunt crush-vs-OpenHands.
- *(All retrieved 2026-06-26 via Perplexity web+social; treat maturity/exact wording as
  community-sourced — re-verify primary threads before citing externally.)*
