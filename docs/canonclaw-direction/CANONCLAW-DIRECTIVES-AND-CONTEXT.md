# CanonClaw — Directives & Operator Context (READ FIRST)

> **Pillar doc #1 of 2.** This is the **law + intent** every CanonClaw agent reads before acting.
> Lives in `docs/canonclaw-direction/` with its companions. Evidence lives in the companion
> **findings log** [`FINDINGS-LOG.md`](FINDINGS-LOG.md). The assessment + 3 tracks verbatim live in
> [`00-ASSESSMENT-AND-TRACKS.md`](00-ASSESSMENT-AND-TRACKS.md).
> The DoD checklist lives in [`../CANONCLAW_MASTER_TIMELINE.md`](../CANONCLAW_MASTER_TIMELINE.md).
> Operational safety (facts/hooks/push/keys) is governed by [`CLAUDE.md`](../../CLAUDE.md) §1–§14 — this
> doc does not restate it, it points to it. Author: Claude Opus 4.8 · 2026-06-20.
>
> **If you are a fresh agent:** read this file → the findings log → the master timeline → then the
> Master Plan + resume prompt named in §8. Do not resurrect a stale primer (§7 lists the dead ones).

---

## 1. Operator & north star (in the operator's own framing)

**Operator:** Justin Poli — solo dev, deep Go/backend/infra, *learning* React/frontend. Wants
adversarial objectivity, evidence-first, no coddling. Argues to choose; reverses cleanly on evidence.

**Ultimate product:** **CanonClaw** — a *free* agentic-coding harness, built from better-ported code of
researched OSS repos. **The method:** a paid Claude orchestrator commands *free* implementer agents
(20+ free API keys), and a hallucination-proof gate (the Fact Sheet) makes their bad output impossible
to merge. **Free where possible, frontier where it must be, provenance always.**

**The IP is the Agentic Fact Sheet.** Free inference is a hard-required *utility*. The harness is the
long-game vehicle. The key-rotor is a commodity.

---

## 2. Current state (ground-truthed 2026-06-20 — corrects older primers)

| Sub-project | Role (Clean-Arch) | Status | Note |
|---|---|---|---|
| **SP1 — Agentic Fact Sheet** | DOMAIN (the IP) | ✅ **COMPLETE** (layers A–H, 11 facts `@implemented`, opus review APPROVE) | `src/ash-core/factsheet/`. The hard, novel part is **shipped**. |
| **SP2 — Inference Gateway** | INFRASTRUCTURE | ⚠️ **~95% but DIVERGED** — built *as the A0+KAME deployment*, not the clean LiteLLM proxy it was specced as | This fusion of inference into A0 is the operator's felt "weak link". |
| **SP3 — Free-Offload Orchestration** | APPLICATION | ❌ not started | The free-agentic-coding loop. |
| **SP4 — Custom TUI Harness** | the vehicle | ❌ not started | Long game (Go/Bubbletea + Gemini control-plane UI vision). |
| **(parallel) Fact Sheet Ledger UI** | product surface for SP1 | ❌ not started, **fully specced** | Standalone web app surfacing the DONE IP; decoupled from inference. |

---

## 3. THE CENTRAL ARCHITECTURAL LAW (the resolution of the operator's unease)

The operator's instinct — "querying A0 over a tunnel with an uneditable KAME rotor is a weak link" — is
**correct**. The precise diagnosis and the law that fixes it:

1. **Inference ⊥ Execution. They are two ports, never one box.**
   - **Inference utility** = "give me a live free key + free model, rotated across 20+ keys." This is a
     **commodity** (KAME ≡ a subset of LiteLLM Router). It belongs behind an **inference port** —
     ideally a standalone **LiteLLM proxy** (native rotate/cooldown/fallback + `/ui` + free-only
     allow-list). **It does not require Agent Zero.**
   - **Execution harness** = "take a bounded task + repo → return a tested diff." This belongs behind an
     **executor port**. The first *free* adapter is a **best-of-breed OSS coding agent on the proxy** —
     **OpenCode (TS, primary; native stack, headless, LSP-grounded)**, **OpenHands SDK (Py, secondary;
     CodeAct + Docker sandbox)**, with `codex exec` / Gemini CLI / `claude -p` as cheap extra pool members.
     **Adopt** a coding-purpose-built agent rather than **build** one or **query** A0 — this is exactly
     "more robust than A0 but with agents still." (Grounded viable 2026 — see findings §C, §I, §J.)
2. **Agent Zero is a `legacy` executor adapter, not the foundation.** Keep it (it already passes the
   gate); **do not extend it**. KAME stays **reference-only** (sealed black box; no `*.py` edits, ever).
3. **The OSS repos (OpenClaw 16k-TS, Hermes Py, Claude-Code internals) are SP4 clean-room REFERENCE,
   not the executor to port.** OpenClaw is a messaging assistant, not a coder; Hermes is a Python
   research runner. Porting either as the executor is the wrong layer and *adds* circularity. Mine them
   (and the `*_KNOWLEDGE_BASE.md` deconstructions) for harness/tool/loop patterns when SP4 begins.
4. **The product is the loop + the un-fakeable gate — executor-agnostic by construction.** Once
   inference and execution are behind ports, "building part of my product inside A0" stops being true:
   A0 becomes one swappable adapter, and CanonClaw's own Plan-and-Execute loop + the Fact Sheet *are*
   the product.

**Sacred Principle:** *LLMs interpret and orchestrate; the Fact Sheet (domain) validates and executes
the gate.* No agent claim is trusted; only the ledger's mechanical + signed verification is.

### 3.1 OSS integration map (2026-06-20 deep-research; full evidence in findings §I/§J)

Two *classes* of OSS — do not confuse them:
- **ADOPT behind the executor port** (coding-purpose agents, editable, gated): **OpenCode** (TS, primary)
  · **OpenHands SDK** (Py, secondary, CodeAct+Docker) · `codex exec`/Gemini CLI/`claude -p` (extra pool).
  **mini-SWE-agent** (~100 lines, 74% SWE-bench) = the *template* if owning the loop beats embedding.
- **REFERENCE only** (SP4 long game, clean-room): **OpenClaw** (TS messaging assistant), **Hermes** (Py),
  **Claude-Code internals**, **Goose**/**Plandex** (Go — for the eventual Go/Bubbletea harness). SP4 is
  now *de-prioritized*: "skin/fork OpenCode" likely beats a greenfield Go harness.
- **HARDEN the (DONE) gate — additive backlog, "harden my novel layers":** Agentless localize→repair→
  **validate** (reproduction test + regression-test selection + majority-vote; same N samples feed ADR-3's
  Layer-F ensemble) → Layer C/G · OpenCode persistent LSP clients → Layer D · SWE-Hub stateless
  container-per-candidate (externally confirms CanonClaw's worktree-isolation fix) → fleet isolation.
- **DON'T:** port OpenClaw/Hermes as the executor (wrong layer); adopt a heavyweight orchestration
  framework (LangGraph/CrewAI/etc.) — the loop is ~200 lines, YAGNI.

---

## 4. Directions on the table (the operator chooses the NEXT track; everything else sequences after)

| Track | What | Serves | Cost | Recommendation |
|---|---|---|---|---|
| **1 — Decouple + SP3 loop** | LiteLLM proxy (inference port) + Plan-and-Execute loop with executor port (first free adapter = **OpenCode (TS)** primary / **OpenHands SDK (Py)** secondary on the proxy); A0 → legacy adapter | the **north star** (free agentic coding); removes the weak link; becomes the engine that builds Tracks 2/4 cheaply | days of new infra | ⭐ **RECOMMENDED NEXT** |
| **2 — Fact Sheet Ledger UI MVP** | standalone web app surfacing the DONE 8-layer gate (Linear+Etherscan+Galileo; file-based) | visibility/monetization of the IP; React learning; decoupled from inference risk | weeks of frontend (operator's learning area) | strong **2nd** (or 1st if the operator wants a visible product now) |
| **3 — Close parked A0/KAME SP2** | mirror mistral worktree, ≥2-pool gated fleet, token rotation, `/opsx:archive` | banks the existing checkpoint | small | **minimum-viable only** — don't polish a path being demoted |
| **4 — SP4 custom harness + control-plane UI** | Go/Bubbletea harness + Gemini's operator-IDE UI vision | the long-game vehicle | large | explicitly **later** |

**Why Track 1 first (adversarial):** it is the stated goal, it removes the weak link, and it produces the
free fleet that makes the Fact Sheet UI (Track 2) and the custom harness (Track 4) *cheap* to build —
the UI is in fact the ideal **first real job** for the free fleet, gated by SP1 (dogfooding the whole
thesis). Track 2 is the right *first* pick only if the operator values a shippable visible product over
deepening the engine. **This choice is the one open decision; it sets the Master Plan + resume prompt.**

---

## 5. Locked decisions registry (binding — do not relitigate without the operator)

**Fact Sheet (Council ADRs, `2026-06-18-FACT-SHEET-ALIGNMENT-AND-NOVELTY.md` §6):**
- **ADR-1** — async boundary = `LayerVerifier.verify()`; leaf deterministic adapters stay sync.
- **ADR-2** — Layer E (round-trip) **advisory** (`required:false`); annotates `consistency_score`.
- **ADR-3** — Layer F (confidence) = **ensemble disagreement over N samples** (NOT logprobs — so any
  free executor works); `required:true` but degrades to abstain, never to pass.
- **ADR-4** — Layer G = **deterministic mutation-kill (hard, Stryker)** + advisory LLM judge jury (jury
  never overrides mutation). DOD-3.
- **3-valued verdict everywhere:** `pass` / `fail` / **`needs-human-review`** (abstention is a ledger state).

**Inference orchestration (`KAME_ORCHESTRATION_STACK_GUIDE.md`):**
- **Dec 1** KAME = sealed black box, never edited. · **Dec 2** dispatcher = tiny separate HTTP service
  (the "inference behind a port" seed). · **Dec 3** "capable" proven by a realistic trial job
  (`genProbe`), not a hello. · **Dec 4** use all keys by **spreading across pools/model-groups**, not
  stuffing one. · **Dec 5** **free models only, always**, even on keys exposing paid endpoints.

**Pivot precedence (`CLAUDE.md` §0):** on *what to build*, §0 + Master Timeline + this doc win; on *how
to work safely*, `CLAUDE.md` §1–§14 win.

**Gemini, current-era role:** (a) a free inference provider already in the live pool (25/25 keys, 8
providers); (b) an optional executor/reviewer adapter (`claude -p`-class). `docs/GEMINI.md` +
`GPT-GEMINI-VERIFICATION-report.md` are **pre-pivot** sovereign-harness artifacts → reference only.

---

## 6. Non-negotiable constraints (carried into every track; full text in `CLAUDE.md`)

- **No API key / `X-API-KEY` token in any tracked file.** Live values in `~/.a0_api_key` / `.env` (chmod
  600). The leaked A0 token is compromised → operator rotates at source. Treat
  `/mnt/c/_DEVELOPMENT/.secret/accs_n_keys_AI.txt` as secret — never echo or commit.
- **FREE models only** in free pools. Never pin a paid model id.
- **No edits to KAME / any `*.py` / `api_rotation_by_kame/**`** — reference-only.
- **`.facts` only via `facts:stage/promote/demote`** — never hand-edit. OpenSpec for the spec layer.
- **TDD Guard strict** (`{"guardEnabled":true}`); failing-test-first always; **no `--no-verify`**.
- **No `git push`** without explicit per-instance authorization. **No `git add -A` / `.`** — explicit
  file lists. **Co-Authored-By: `Claude Opus 4.8 <noreply@anthropic.com>`.**
- **Verification before completion:** never claim done/passing without fresh command output pasted.

---

## 7. Canonical doc set (use these; ignore the rest)

**Authoritative now:**
- This doc + the findings log (the two research pillars) · `docs/CANONCLAW_MASTER_TIMELINE.md` (DoD) ·
  `CLAUDE.md` (operational law) · `docs/AUTONOMOUS-CODER-MVP-PATH.md` (the SP3 loop sketch) ·
  `docs/claw-research/2026-06-18-AGENTIC-HARNESS-RESEARCH-DOSSIER.md` (cited research) ·
  `docs/claw-research/2026-06-18-FACT-SHEET-ALIGNMENT-AND-NOVELTY.md` (ADRs + novelty) ·
  `docs/SP1-AGENTIC-FACT-SHEET-BASELINE-REPORT.md` + `docs/SP1-MASTER-REVIEW-AUDIT.md` (SP1 done) ·
  `docs/prompts-and-agent-specs/CanonClaw_Fact_Sheet_Ledger—MVP_UI_Product.md` (UI MVP, fix the stale
  status table) · `KAME_INTEGRATION_RESUME.md` (only for the parked Track-3 close-out).
- The **Master Plan** + **resume prompt** named in §8 (written after the operator picks the track).

**Superseded / pre-pivot — do NOT execute:** the ~30 root resume/primer/status `.md`s (PRIMER,
RESUME_PRIMER, SESSION_RESUME_PRIMER, MASTER_SESSION_STATUS, PHASE5_RESUME_PROMPT, CURRENT_WORK_STATUS,
work_status, handoff_prompt, the "Antonio Stack" docs, `docs/GEMINI.md`, `GPT-GEMINI-VERIFICATION-report.md`).
A consolidation pass is a candidate housekeeping task. Until then, treat anything not in the
"authoritative now" list as historical.

---

## 8. Pointers (filled as deliverables land this session)

- **Master Plan:** [`../superpowers/plans/2026-06-20-canonclaw-direction-master-plan.md`](../superpowers/plans/2026-06-20-canonclaw-direction-master-plan.md) ✅ written 2026-06-20 (Track 1 backend + OSS integration map + pull mandates + Track 2 frontend + Track 4)
- **Fresh-context resume prompt:** `docs/CANONCLAW-RESUME-PROMPT.md` *(pending track choice)*
- **How to work:** `superpowers:writing-plans` → `superpowers:subagent-driven-development` +
  `superpowers:test-driven-development`; `/goal` + `/loop` adherence enforcer set before implementation.
