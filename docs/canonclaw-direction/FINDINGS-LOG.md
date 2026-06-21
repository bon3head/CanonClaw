# CanonClaw Direction — Research & Findings Log (ADDITIVE)

> **Pillar doc #2 of 2.** Append-only running ledger of everything discovered while answering
> "what direction should CanonClaw develop in?" Never rewrite earlier entries — add dated
> sections. Companion: [`CANONCLAW-DIRECTIVES-AND-CONTEXT.md`](CANONCLAW-DIRECTIVES-AND-CONTEXT.md)
> (the directives/context pointer, same dir) and [`../CANONCLAW_MASTER_TIMELINE.md`](../CANONCLAW_MASTER_TIMELINE.md)
> (the DoD ledger). Author session: Claude Opus 4.8 · started 2026-06-20.
>
> **Purpose for the reader:** if you are a fresh agent, this file is the *evidence*. The
> directives doc is the *law*. Read both before touching code.

---

## Entry 2026-06-20-A — Ground-truth state audit (corrects the pre-compaction summary)

Verified by direct repo inspection (`git log`, `find`, file reads), not from the resume primer.

### What is actually DONE vs OPEN

| Sub-project | Role (locked Clean-Arch) | Real status (verified) | Evidence |
|---|---|---|---|
| **SP1 — Agentic Fact Sheet** | DOMAIN (the IP) | ✅ **COMPLETE** — layers A–H, 11 facts `@implemented`, opus review APPROVE, mutation-verified | `docs/CANONCLAW_MASTER_TIMELINE.md` §4 ("SP1 SPEC IMPLEMENTATION COMPLETE — A through H"); `src/ash-core/factsheet/`; `docs/SP1-AGENTIC-FACT-SHEET-BASELINE-REPORT.md` |
| **SP2 — Inference Gateway** | INFRASTRUCTURE utility | ⚠️ **~95%, but DIVERGED** — realized **as the A0+KAME deployment + a Bun `/recommend` health layer**, NOT the clean standalone LiteLLM proxy the dossier specced. 14/14 `ki-*` facts `@implemented`; anti-halluc gate-tree coupling closed + live-verified; review APPROVE | Timeline §6 (explicitly admits "**NOT a fresh standalone LiteLLM proxy** … SUPERSEDED for this cycle"); `KAME_INTEGRATION_RESUME.md`; HEAD `5dfc615` |
| **SP3 — Free-Offload Orchestration** | APPLICATION spine | ❌ **NOT started** (research findings only) | Timeline §7 |
| **SP4 — Custom TUI Harness (Go/Bubbletea)** | the vehicle | ❌ **NOT started** (research findings only) | Timeline §8 |

### Load-bearing facts the audit surfaced
1. **The crown jewel is already built.** SP1 (the un-fakeable spec→code→test gate, 8 anti-hallucination
   layers) is done and reviewed. The product's domain exists. This is the most important fact for
   morale and for sunk-cost reasoning — the hard, novel part is shipped.
2. **SP2 violated its own Clean-Architecture spec under time pressure.** The dossier
   (`2026-06-18-AGENTIC-HARNESS-RESEARCH-DOSSIER.md` §0) prescribed inference-as-a-port (LiteLLM proxy),
   executor-as-a-separate-choice. The build instead **fused inference + execution into Agent Zero**
   (dispatch to A0 projects over a Tailscale tunnel; KAME rotates keys *inside* A0; the host gate
   chases A0's git-worktree). That fusion — not "A0 exists" — is the friction the operator feels.
3. **The locked architecture already demotes A0.** Timeline §1 + §7 (FO-2) name A0 a **swappable
   "legacy" executor adapter behind a port**, alongside Codex and OpenCode. The operator's anxiety
   ("I'm building part of my product inside A0") is, per his own design, already answered — A0 is
   infrastructure, not foundation.
4. **A leaner executor path was already written and shelved.** `docs/AUTONOMOUS-CODER-MVP-PATH.md`
   (2026-05-28) sketches the whole SP3 spine as "~one orchestration script" wrapping `claude -p` /
   Agent SDK driven by the facts→test loop, with a `Provider` interface so Gemini/Ollama drop in.
   No A0, no tunnel.

---

## Entry 2026-06-20-B — OSS research-codebase inventory (`docs/claw-research/`)

What is actually on disk, with its true nature (not its reputation):

| Repo / asset | On disk | Real nature | Right role in CanonClaw |
|---|---|---|---|
| **OpenClaw** | `openclaw/openclaw/` — **16,181 `.ts`** files, MIT, v2026.6.2 | `package.json`: *"Multi-channel AI **gateway** with extensible messaging integrations."* VISION: a personal-assistant / messaging product (Warelay→Clawdbot→Moltbot→OpenClaw). "Better computer-use and agent harness capabilities" listed as a **NEXT** priority = admitted weakness | **SP4 clean-room REFERENCE** (plugin SDK, tool loop, permission layer, streaming). NOT a coding executor to port. |
| **Hermes** | `hermes-agent/hermes-agent/` — **2,228 `.py`** + 555 ts + 284 tsx | SWE-bench-style runner: `mini_swe_runner.py`, `batch_runner.py`, `trajectory_compressor.py`, `run_agent.py`, `mcp_serve.py`. A Python research coding-agent | **Reference DNA** for the SWE loop + **trajectory compression** idea (context hygiene). NOT the load-bearing executor (Python stack parallel to TS/Go). |
| **Claude-Code** | `Claude-Code/src/` | Reverse-engineered Claude Code internals | **Best reference** for the real agentic loop / tool design (SP4). Not runnable to fork. |
| **Knowledge bases** | `OPENCLAW_KNOWLEDGE_BASE.md` (1.3MB), `HERMES_KNOWLEDGE_BASE.md` (1.3MB), `CLAUDE_CODE_KNOWLEDGE_BASE.md` (78KB), `MASSIVE_OPENCLAW_DECONSTRUCTION.md` (74KB), `you_couldve_invented_openclaw.md` (54KB) | Prior deep deconstructions | Mine these for SP4 patterns instead of re-reading raw source first. |
| KAME engine | sibling `~/projects/kame-api-engine` (cloned) + A0 plugin | Python key-rotor for A0 (see dossier §1) | **Reference-only** (no edits, per constraints). Its capacity-aware pick is a *droppable nicety* vs LiteLLM. |
| Agent Zero | sibling `~/projects/Agent_Zero/agent-zero` | General-assistant harness, container `agent-zero` :5080, tunnel-reached | **Legacy executor adapter** (keep; do not extend). |

**Takeaway:** the OSS the operator wants to "port into the executor" is, on inspection, *harness-design
reference material* (best fit: SP4, the long-game custom harness), **not** a faster drop-in coding
executor. The fast free executor is an existing headless coding CLI pointed at a proxy (Entry C).

---

## Entry 2026-06-20-C — Grounding pass (Perplexity, web-grounded, 2026-06-20)

Two targeted verifications of the claims the recommendation rests on. (Dossier already did 13 passes
on 2026-06-18; these refresh the two time-sensitive, load-bearing items.)

### C.1 — A free executor that ISN'T Agent Zero is a supported 2026 pattern ✅
- **OpenCode, Aider, `codex exec`, `claude -p`** all run **headless / non-interactive** (stdin prompt →
  edits/diff + exit code) and **can target a custom OpenAI-compatible base URL** — i.e. a self-hosted
  LiteLLM proxy serving free models.
- **Codex CLI** specifics: `--oss` flag runs local Ollama; `config.toml` sets an arbitrary
  OpenAI-compatible `base_url`; shell runs **containerized/sandboxed by default** ("safest to point at a
  repo unattended"). Source: pinggy.io *Best Open Source CLI Coding Agents 2026*.
- A community **`headless-cli-agents`** skill codifies orchestrating Claude Code / Codex / Gemini /
  OpenCode / Qwen / Droid as subprocesses for CI/automation — exactly the SP3 dispatch pattern.
- **Limits when driving cheap free models** (carry into the gate design): reduced context → missed edge
  cases; higher hallucination from sparse context; per-minute/day rate caps slow the loop;
  non-deterministic diffs under sparse context → **lock inputs + validate outputs strictly** (the
  Fact-Sheet gate is exactly this).
- Sources: pinggy.io (open-source CLI agents 2026; top-5 2026), wetheflywheel.com (8 leading OSS agents
  2026), claude-plugins.dev/headless-cli-agents, bradAGI/awesome-cli-coding-agents, agent-experience.dev/headless-ci.

### C.2 — LiteLLM proxy is the correct multi-key free-tier rotor (KAME is a commodity subset) ✅
- **Each API key = a deployment** under one logical `model_name`; LiteLLM routes/load-balances across
  them. To exercise all 20+ keys you still **spread across model groups/providers** (same "preset
  spread" insight KAME forced — it just moves from A0 projects to LiteLLM model groups).
- Native **429-cooldown**, **`num_retries`**, **cross-provider `fallbacks`**, and **health-check-driven
  routing** that *proactively prunes* dead/unhealthy deployments before a user hits them. Has a **UI
  dashboard** (live key health + active deployment). A **model allow-list** can enforce **free-only**.
- Free-tier gotchas to encode: OpenRouter `:free` variants carry tight per-id caps (≈20 rpm / limited
  per-day) and 429s often mean *quota*, not failure → **fail over early**; **401 = dead key → probe +
  evict immediately**; "model not found" per-region → fallback. (LiteLLM GH issue #9035 documents the
  OpenRouter `:free` rate-limit behavior.)
- Sources: docs.litellm.ai (`/proxy/load_balancing`, `/proxy/reliability`, `/proxy/health_check_routing`,
  `/proxy/prod`, `/proxy/dynamic_rate_limit`), github.com/BerriAI/litellm#9035, statsig.com, futureagi.com (LiteLLM multi-provider eval 2026).

**Verdict from grounding:** the decoupling is not theoretical. Both halves of "A0+KAME" have mature,
documented, free, A0-independent replacements available *today*: LiteLLM for the keys, a headless coding
CLI for the execution.

---

## Entry 2026-06-20-D — The thesis (adversarial, no coddling)

**Operator's unease is CORRECT and load-bearing.** Querying A0 over a tunnel, with an uneditable Python
KAME rotor, to run the very kind of free agentic coding CanonClaw is *supposed to be*, is a real
architectural smell: inference and execution are welded inside a harness he doesn't own.

**Operator's proposed FIX is WRONG-layer.** "Port OpenClaw/Hermes into the orchestration/executor
layer" adopts a 16k-file messaging assistant (OpenClaw) or a Python research runner (Hermes) as the
executor — the biggest possible lift, a poor fit (neither is a focused TDD coder), and it *adds*
circularity (a new harness to run the harness). Those repos are SP4 reference DNA, not SP3 executors.

**The right fix is the decoupling his own Clean-Architecture already mandates** (and that SP2's build
skipped):
1. **Inference → a standalone LiteLLM proxy** serving the 20+ free keys (native rotate/cooldown/
   fallback + `/ui` + free-only allow-list). KAME → pure reference. A0 no longer needed to get free keys.
2. **Execution → an executor PORT** whose **first free adapter is a headless coding CLI on the proxy**
   (OpenCode or `codex exec`, sandboxed), with **A0 demoted to an optional legacy adapter** (kept
   because it already passes the gate — not extended).
3. **Orchestration (SP3) → the small Plan-and-Execute loop** `AUTONOMOUS-CODER-MVP-PATH.md` already
   sketched: pick `@spec` fact → Claude writes failing test → dispatch bounded task to a free executor
   behind the port → **Fact-Sheet gate (SP1, DONE)** → review → promote/commit. Fleet-spread across
   the proxy's model groups (DOD-6).
4. **OSS repos → SP4** (the custom Go/Bubbletea harness, long game), clean-roomed from
   Claude-Code + OpenClaw + Hermes patterns.

**Sunk-cost audit (he demanded it):** this is a re-framing, not a teardown.
- SP1 Fact Sheet: kept 100% (executor-agnostic domain).
- SP2 work (genProbe / presets / `recommend` health surface / the worktree-gate-coupling fix): **reused**
  — as the model-health feed for the LiteLLM config AND as the A0 *adapter*; the worktree-gate insight
  applies to any executor that writes to a checkout.
- A0+KAME deployment: kept as legacy adapter + a live free-key source today. Nothing deleted.

**One honest caveat (single hedge):** standing up the LiteLLM proxy + a headless-CLI adapter is *new*
infra work (days, not hours) — it is faster *to the real goal* than finishing the A0-coupled SP2
"verified" lap, but it is not zero. The decision below is whether to pay that cost now or after closing
the existing SP2 checkpoint.

---

## Entry 2026-06-20-E — Open decision put to the operator (this session)

The single fork that determines the Master Plan + resume-prompt content:

- **Option A (RECOMMENDED) — Decouple now.** Stand up the LiteLLM proxy as the inference port; build the
  SP3 loop with an executor port (first free adapter = OpenCode/Codex→proxy); demote A0 to legacy
  adapter; OSS → SP4 reference. Removes the weak link; keeps all prior work.
- **Option B — Close SP2 first, then decouple.** Finish the parked A0+KAME "verified" lap (mirror the
  mistral worktree, ≥2-pool gated fleet, token rotation, `/opsx:archive`) to bank the checkpoint, *then*
  do Option A. Lower immediate disruption; keeps the tunnel/A0 coupling a bit longer.
- **Option C (NOT recommended) — Port OSS as the executor now.** Analysis above: wrong layer, biggest
  lift, adds circularity.

> _Outcome of this decision will be appended as Entry 2026-06-20-F once the operator chooses._

---

## Entry 2026-06-20-G — Prior locked-decisions registry (introspected per operator request)

Swept all docs + session-status files for past decisions so the directives doc binds to them. The
authoritative decision records and where they live:

### Fact-Sheet design — Council ADRs (`docs/claw-research/2026-06-18-FACT-SHEET-ALIGNMENT-AND-NOVELTY.md` §6)
- **ADR-1** — Async boundary is `LayerVerifier.verify()` (the port); **leaf deterministic adapters stay
  synchronous** (`fs.exists`, `cmd.run`, `TypeChecker.check`). Future LLM/network adapters are async
  *inside* `verify()` — no contract change.
- **ADR-2** — **Layer E (round-trip/self-consistency) is ADVISORY** (`required:false`): annotates
  `consistency_score`, returns `needs-human-review` below τ_E, never gates. (Round-trip is noisy.)
- **ADR-3** — **Layer F (confidence) = ensemble disagreement over N samples, NOT token logprobs** —
  because free executors don't expose logprobs. `required:true` but **graceful** (degrades to abstain,
  never to pass). *Directly relevant to the executor choice: any free executor works for F.*
- **ADR-4** — **Layer G = deterministic mutation-kill (hard, required) + advisory LLM judge jury.**
  Mutation (Stryker) is the authority (DOD-3); the jury annotates, never overrides. Structural∘neural
  split made explicit at the layer level — *the novelty*.
- **3-valued verdict everywhere:** `pass` / `fail` / **`needs-human-review`** (abstention as ledger state).
- **SP1 Master Review (`docs/SP1-MASTER-REVIEW-AUDIT.md`): APPROVE for SP1 completion** + recorded
  enhancement backlog. Architecture judged "2026 best practice (verify-gated completion / shift-left)",
  novelty INTACT vs concurrent prior art (arXiv:2605.12981 evidence-chain is the nearest analog but
  invariant-centric, not our 4-layer deterministic-first composition).

### KAME / inference-orchestration decisions (`docs/KAME_ORCHESTRATION_STACK_GUIDE.md` §"Big Architecture Decisions")
- **Dec 1** — KAME is a **sealed black box; never edited** (Python plugin, outside the test gate).
- **Dec 2** — The dispatcher is a **tiny separate HTTP service** (`/recommend`, `/health`, `/presets`),
  not a bolt-on to KAME. *(This is the seed of "inference behind a port" — consistent with Option A.)*
- **Dec 3** — "Capable" is proven with a **realistic trial job** (`genProbe`), not a "hello" ping.
- **Dec 4** — **Use all keys by spreading work across crews/presets**, not stuffing one pool. *(Survives
  the decouple: "crews" → LiteLLM model groups.)*
- **Dec 5** — **Free models only, always** — even on keys that expose paid endpoints.

### Master Timeline open decisions (still open, `docs/CANONCLAW_MASTER_TIMELINE.md` §10)
- **OD-1** ledger substrate (rec: extend `.facts`) · **OD-2** first free executor (rec: OpenCode→proxy;
  Codex sparingly) · **OD-3** reuse Tier-5 branch (rec: yes) · **OD-4** which executor exposes logprobs
  (mooted by ADR-3 — F uses ensemble disagreement instead).

### Gemini — the full picture (operator asked to "check gemini")
1. **A Google AI Studio / Gemini key is already in the live pool** — `MASTER_SESSION_STATUS.md`:
   "25/25 keys alive across 8 providers (… added Gemini key)". So Gemini inference is already available
   for free rotation.
2. **Gemini CLI is a viable headless executor adapter** — `docs/AUTONOMOUS-CODER-MVP-PATH.md` classes it
   a "complete agent" with non-interactive mode (a trivial second adapter behind the executor port).
3. **`docs/GEMINI.md` is a PRE-PIVOT role doc** — it governed Gemini CLI as an *architecture-spec-only,
   no-code adversarial reviewer* in the sovereign-harness research phase (NotebookLM authority, the "16
   categorical superiority conditions", JWE/TAOR/CRDT/Landlock). `docs/GPT-GEMINI-VERIFICATION-report.md`
   is that era's adversarial security review (implicit-trust vectors, TAOR-loop gaps). **The 2026-06-18
   pivot demoted all of this to "gate substrate"** — keep as reference, do not treat as current law.
   *Net:* Gemini's current-era role = (a) a free inference provider in the pool, and (b) an optional
   executor/reviewer adapter — NOT the old NotebookLM-centric research governor.

**Doc-sprawl note:** the repo carries ~30 root-level `.md` resume/primer/status files (PRIMER, RESUME_PRIMER,
SESSION_RESUME_PRIMER, MASTER_SESSION_STATUS, PHASE2/PHASE5 primers, KAME_*_RESUME, CURRENT_WORK_STATUS,
work_status, etc.) plus pre-pivot "Antonio Stack" docs. Most are superseded. The directives doc names the
*current* canonical set so agents stop resurrecting stale plans. A consolidation pass is a candidate task
(not blocking).

---

## Entry 2026-06-20-H — A THIRD direction surfaced: the Fact Sheet Ledger UI product (+ Gemini's UI vision)

Operator asked to fold in "the MVP UI research from Perplexity and the MVP plan from Gemini." Both found.
They reveal a direction my A/B/C fork omitted — shipping the **already-DONE IP as a visible product**.

### H.1 — Fact Sheet Ledger UI MVP (Perplexity-grounded; the strong one)
- Docs: `docs/prompts-and-agent-specs/FACT_SHEET_UI_PERPLEXITY_RESEARCH.md` (raw research) +
  `docs/prompts-and-agent-specs/CanonClaw_Fact_Sheet_Ledger—MVP_UI_Product.md` (≡ identical copy in
  `docs/specs/`). 6 Perplexity passes (Linear dense-data patterns + Etherscan/Galileo provenance+confidence viz).
- **What it is:** a **standalone web app** that visualizes the 8-layer gate (A–H) per fact — "single pane
  of glass for AI code verification integrity." File-based (parses `.facts` + `.facts.staging` + evidence
  blocks; zero backend), Linear-list + Etherscan-chain + Galileo-confidence UI, ~8-week milestone plan.
- **Strategic weight:** this directly surfaces **SP1 (the IP, DONE)** as a demonstrable, potentially
  commercial artifact, **fully decoupled from the A0/KAME/free-inference mess**. Competitor table
  (Galileo/Phoenix/Braintrust) shows real differentiation: nobody does spec-level anti-hallucination +
  hash-chain provenance + mutation integration + lifecycle. **Its status table is STALE** ("SP1 ~70%") —
  SP1 is now COMPLETE, so the UI is *more* unblocked than the doc assumes.
- **Honest caveat:** frontend/React is the operator's *learning* area (per profile) → slower solo build;
  and it does NOT advance the "free agentic coding" north star — it advances *visibility/monetization of
  the IP*. Different goal, both legitimate.

### H.2 — Gemini "future UI intentions" (long-range vision, NOT an MVP)
- Doc: `docs/prompts-and-agent-specs/EVENTUAL-future_ui_intentions.md` (Gemini `[file:NNN]` citation
  signature). Frames **GoldenClaw as an "operator-first agent IDE" / control plane** — workspaces
  Workspace / RouterGateway / SwarmCommander / MemoryVault / SystemHealth; progressive disclosure;
  agent-ready exports. This is the **SP4 harness UI vision** (long game), not a near-term shippable.
- (`GeminiWorkerPrompt.md` is unrelated — a mechanical env-verification worker prompt, not a plan.)

### H.3 — Effect on the direction analysis
The fork is no longer A/B/C. There are now **three coherent "next" tracks**, against the operator's
north star (free agentic coding) and solo-dev velocity:
- **Track 1 — Decouple inference + build the SP3 free-agentic-coding loop** (Option A). *Serves the north
  star directly; removes the A0 weak link; produces the engine that later builds Tracks 2/4 cheaply via
  the free fleet.* New infra work (days).
- **Track 2 — Ship the Fact Sheet Ledger UI MVP** (H.1). *Makes the DONE IP visible/demonstrable;
  decoupled from all inference risk; commercial artifact + React learning.* Does not advance free coding.
- **Track 3 — Close the parked A0/KAME SP2 "verified" lap** (Option B). *Banks the checkpoint; keeps A0
  coupling; sunk-cost-adjacent — do only the minimum, since the path is being demoted.*
- **(Track 4 = SP4 custom harness + Gemini control-plane UI — explicitly long game, not next.)**

**Refined recommendation (adversarial):** **Track 1 next** — it is the stated goal, it removes the weak
link, and crucially it becomes the *engine* that makes Track 2's UI and Track 4's harness cheap to build
(dogfood: the Fact Sheet UI is an excellent *first real job* for the free fleet, gated by SP1). Track 2 is
the natural *second* deliverable and the right pick only if the operator would rather ship a visible
product now than deepen the engine. Track 3 = minimum-viable close-out, not polish. Put this to the operator.

---

## Entry 2026-06-20-I — OSS agentic-coding harness landscape (deep-research pass, Perplexity web-grounded)

Three passes (harness landscape · verification/anti-hallucination patterns · concrete backend internals).
Goal: which OSS to pull as **reference** or **adopt behind a port**, beyond OpenClaw/Hermes/A0.

| Project | Lang / License | Core loop | Sandbox | Context | Verification | Best use for CanonClaw |
|---|---|---|---|---|---|---|
| **OpenHands** (All-Hands-AI) | Py+TS / Apache-ish | **CodeAct** (code-as-action: bash/py), event-stream state; **embeddable `openhands.sdk`** (LLM, Conversation, DockerWorkspace, get_default_agent) | **Docker** (DockerWorkspace, auto-managed) | DeepWiki-style repo indexing | SWE-bench-aligned, test/debug stages | **Secondary executor adapter** (driveable as a library) + gold-standard spine/sandbox reference |
| **OpenCode** (sst) | **TypeScript** / OSS | provider-agnostic, server/LSP/provider split, headless-feasible | per-process | **30+ built-in LSP servers, concurrent clients feeding code intelligence to the agent** | LSP diagnostics | **PRIMARY executor adapter** (native stack) + **Layer-D (symbol verify) hardening reference** |
| **mini-SWE-agent** (SWE-bench authors) | Py / OSS | **~100 lines**, plan/act; **74% SWE-bench verified** | minimal | minimal | bench-gated | **Template** for CanonClaw's own minimal SP3 loop ("you don't need A0's heft") |
| **Aider** | Py / Apache-2.0 | edit-loop, git-commit reversibility | OS/process | **repo-map** | tests + git diffs | repo-map + git-revert edit-loop reference |
| **Goose** (Block) | **Go** / OSS | agent-to-agent server, **reversible/undoable ops** | container | — | rollback-based | **SP4 (Go harness) reference** — reversible execution |
| **Plandex** | **Go** / OSS | plan-driven multi-step, cumulative-diff sandbox | sandboxed diffs | task decomposition | bench/test | **SP4 (Go harness) reference** — diff-staging UX |
| **Cline / Roo / Kilo** | TS (Roo has Rust) / OSS | IDE-embedded Plan→Execute, MCP multi-model | editor process | file+terminal | approval gates | TS Plan/Execute separation reference |
| **Refact.ai** | Py / OSS | **#1 OSS on SWE-bench Verified**; `debug_script` (pdb) + `strategic_planning` sub-agents | container | — | **test-guided repair** | verification sub-agent pattern |
| **Agentless** (research+code) | Py / OSS | **NO heavy agent** — localize→repair→**VALIDATE** | per-candidate | — | **reproduction tests + regression-test selection + majority vote** | **gate-hardening backbone** (see §J) |
| OpenClaw / Hermes | TS / Py | (messaging assistant / SWE research runner) | — | — | — | **SP4 reference only** — NOT executors (Entry B) |

**Orchestration-framework layer (reference only — the loop is ~200 lines, YAGNI a framework):** LangGraph,
OpenAI Agents SDK, Google ADK, Smolagents, CrewAI, AutoGen, Pydantic-AI, Mastra (TS), Strands, Agno
(per Langfuse 2026 comparison).

**External SOTA confirmation of CanonClaw's own work:** SWE-Hub (arXiv:2603.00575) states **stateless
container-per-candidate** is "the prerequisite for scalable verification" — independently validating the
**ki-gate-tree-coupling / worktree-isolation fix** CanonClaw already shipped. The team's instinct was SOTA-aligned.

Sources: docs.openhands.dev (CodeAct, SDK, Docker sandbox), deepwiki.com/sst/opencode + open-code.ai/docs/lsp,
hotgithub mini-swe-agent (74% SWE-bench), refact.ai SWE-bench-verified blog, arXiv:2510.18270 (regression
tests for SWE), arXiv:2506.17208 (scaffolded execution), arXiv:2603.00575 (SWE-Hub), langfuse.com agent-framework comparison.

## Entry 2026-06-20-J — Determination: OSS integration map + the verdict stands (Track 1, sharpened)

**The deep research did NOT change the track — it sharpened HOW Track 1 uses OSS and gave a concrete
gate-hardening backlog.** Determination (sequential-thinking arbitrated):

**The elegant resolution of the operator's whole dilemma:** *don't build your own agent loop, and don't
query A0 over a tunnel — put a best-of-breed, **editable, grounded, sandboxed** OSS coding agent behind
the executor port, on the LiteLLM proxy, gated by the (DONE) Fact Sheet.* This is literally "more robust
than A0 but with agents still" — achieved by **adopting** a coding-purpose-built agent (OpenCode/OpenHands)
rather than **building** one or **querying** A0. CanonClaw's owned IP = the Fact Sheet + the Plan-and-Execute
loop + the proxy; the agent is a swappable commodity that upgrades as the OSS field moves.

**Integration map:**
- **ADOPT behind the executor port:** **OpenCode (TS, primary)** — native stack, headless, LSP-grounded,
  points at the proxy trivially. **OpenHands SDK (Py, secondary)** — CodeAct + Docker sandbox when a task
  needs strong sandboxed/reversible execution. Black-box CLIs (`codex exec` / Gemini CLI / `claude -p`)
  stay as cheap extra pool members. **A0 → legacy adapter** (unchanged).
- **TEMPLATE (if owning the loop beats embedding):** **mini-SWE-agent** (~100 lines, 74% SWE-bench) is the
  literal shape of the SP3 loop.
- **HARDEN the gate (additive to DONE SP1; "harden my novel layers"):**
  - *Layer C/G + SP3 validate-stage ←* **Agentless**: reproduction test + run suite for passing baseline +
    LLM-prune irrelevant regression tests + re-run patch against the reduced set + **majority-vote** over N
    samples. The same N samples feed ADR-3's ensemble (Layer F) — one sampling pass, two signals.
  - *Layer D ←* **OpenCode** persistent concurrent LSP clients (multi-language, always-on, vs per-call spawns).
  - *isolation ←* **SWE-Hub** stateless container-per-candidate (generalizes the worktree fix to fleet runs).
- **SP4 REFERENCE (long game, now DE-PRIORITIZED):** Goose (Go) + Plandex (Go) + CodeAct event-stream. The
  research makes SP4 *less urgent* — "skin/fork OpenCode" likely beats a greenfield Go harness; SP4 can wait longer.
- **DON'T adopt:** OpenClaw/Hermes as the executor (wrong layer — SP4 reference only); a heavyweight
  orchestration framework (the loop is ~200 lines — YAGNI).

**Still-open operator decisions (for when ready):** (1) which track is NEXT (recommendation unchanged:
**Track 1**); (2) within Track 1, the primary executor adapter — **OpenCode (TS, recommended)** vs OpenHands
SDK (Py) vs own-the-loop-via-mini-SWE-agent. These two answers set the Master Plan + the resume prompt.

---

## Entry 2026-06-20-K — Repos PULLED + first-pass code ingestion (real code, corrects Perplexity guesses)

Cloned 6 repos (pinned, gitignored, `oss-harness/MANIFEST.md`); 5 parallel subagents read the actual source.
Decisions in [`ADOPTION-LEDGER.md`](ADOPTION-LEDGER.md). Material corrections vs the earlier (web-only) entries:

- **OpenCode = confirmed PRIMARY executor (ADOPT).** Real headless path exists:
  `opencode run --dir <p> --model <prov>/<m> --format json "<prompt>"` (TS/Bun, MIT, `packages/opencode/
  src/cli/cmd/run.ts`). Custom proxy via `opencode.jsonc` `@ai-sdk/openai-compatible` + `baseURL`/`apiKey`.
  **One real gap:** no diff output — adapter must snapshot `HEAD` then `git diff`. LSP layer
  (`packages/opencode/src/lsp/*`) is a concrete Layer-D port target.
- **OpenHands DEMOTED reference→ (was "secondary executor").** The cloned `All-Hands-AI/OpenHands` is the
  **Canvas FastAPI app-server**, NOT the SDK; the embeddable CodeAct loop is a *separate* repo
  (`OpenHands/software-agent-sdk`, not cloned). Heavy Python + **Docker-per-conversation** conflicts with the
  8GB/no-parallel mandate → reference-only; OpenCode covers primary natively.
- **mini-swe-agent = the loop template (PORT).** `agents/default.py` (188 lines). **Killer pattern: the
  done-signal is a stdout sentinel checked by the ENVIRONMENT, not the LLM** — identical in spirit to making
  the Fact-Sheet gate (not the model's word) decide "done." Single-tool forcing, bounded FormatError repair,
  duck-typed Protocols, per-step trajectory save. We add failing-test-first + Abstain/Park.
- **Agentless = gate-hardening (PORT).** Extracted the concrete `validateStage` recipe (reproduction-test gen
  → regression-test selection via run-baseline+LLM-prune+invert → per-patch validation → `rerank.py`
  majority-vote). Composes with our execution-grounding + ensemble layers; inserts before `facts:promote`.
- **goose = Rust (NOT Go)**, Apache — SP4 security-inspector reference only. **plandex = Go + Bubbletea v1.3.0**,
  MIT — **the real SP4 primary reference** (cumulative-diff staging maps to fact-sheet provenance; Justin's
  language). SP4 verdict updated: *greenfield Go referencing Plandex* > "skin OpenCode."

**Architectural guide (Gentleman book, `ai-orchestration-patterns` ch.):** confirms the locked design —
**Plan-and-Execute** (separate capable Planner from cheap Executors; once the plan is fixed, tool output
*cannot inject new actions* = prompt-injection resistance); **Clean Architecture** (LLM = infrastructure,
domain pure, *"LLMs interpret and orchestrate; the domain validates and executes"*); production rules — 3
error classes (execution/semantic/planning), retry+circuit-breaker+fallback-LLM, Langfuse/Phoenix
observability, layered testing (deterministic domain + agent-component + LLM-judge + **regression datasets** —
exactly Agentless's contribution). Folder shape `domain/{entities,ports}` · `application/{agents,
orchestration,use-cases}` · `infrastructure/{llm,mcp}` — already CanonClaw's locked layout.

**Net:** the determination (Track 1; OpenCode primary) is now **code-verified**, with exact entry points,
one known gap (OpenCode diff recovery), and a concrete hardening recipe. Plan updated to hyper-granular next.

---

## Entry 2026-06-20-L — SP3 pure-TS spine IMPLEMENTED + validated (8 commits, subagent-driven, strict TDD)

Executed Track-1 / SP3 via per-task implementer subagents under strict tdd-guard, controller-verified each
(independent re-run + `git show` diff + secret scan + no-regression + ARCHITECTURE-LENS §7). Commits
`787b1e0..9eebeaa`:

| Commit | Unit | Tests | Source pattern |
|---|---|---|---|
| `787b1e0` | `freeOnlyGuard` (fail-closed) | 4/4 | — (CanonClaw invariant) |
| `2ad1a49` | `InferencePort` + `LiteLLMAdapter` | 7/7 | injected fetch; free-guard before fetch |
| `4504931` | `ExecutorPort` + `OpenCodeAdapter` | 9/9 | **OpenCode** `run --dir/--model/--format json` + `git rev-parse`→`git diff` recovery |
| `5574183` | `planExecuteLoop` | 19/19 | **mini-swe-agent**: gate-decided done-signal, bounded repair, abstain/park |
| `9d485f1` | `A0Adapter` (legacy) | 5/5 | A0 behind port; injected `DispatchFn`; proxy/model ignored |
| `cf6d732` | `validateStage` | 107/107 fs | **Agentless**: min-regression ∧ reproduction → majority vote |
| `31ad741` | `runGatedTask` | 21/21 | failing-test-first (Sacred Principle: gate RED before executor) |
| `9eebeaa` | `litellm-config.yaml` + runbook | n/a | **LiteLLM** schema Perplexity-validated; free-only, `os.environ/` keys |

**Whole-branch validation (criterion 7):** `spec:lint` ✓ (0 staged); SP3+factsheet **140/0**; no-regression
baseline **158/0**; secret scan clean (only the README documenting the scan regex + the known `check-api-keys`
fixture); tdd-guard strict throughout; commits prefixed + `Co-Authored-By: Claude Opus 4.8`; **not pushed**.

**§7 lens audit:** ports abstract (`InferencePort`/`ExecutorAdapter`/`LoopDeps`), domain pure (loop +
validateStage are I/O-free with injected effects), adapters own all I/O (fetch/spawn/dispatch), A0 fully
hidden from the loop, prompt-injection-safe (fixed plan; gate—not the model—decides). **PASS.**

**Goose reference finding:** `ProviderRegistry` (HashMap<name,entry> + `register(preferred)`) → a future
`executorRegistry.ts` to pick OpenCode-primary vs A0-legacy by policy (deferred enhancement).

**NOT YET "verified":** the [ENV] live wiring (LiteLLM boot, live OpenCode smoke in an isolated worktree,
≥2-pool fleet rotation — operator-gated, runbook in `infra/litellm/README.md`), gate-wiring of `validateStage`
+ real host-gate into the loop at live time, and one independent whole-branch review (AGENTIC_CONTRACT §5).
Facts (`sp3-*`) are entered at SP3.Z after the live e2e — none hand-edited.

---

## Entry 2026-06-21-M — LIVE [ENV] execution (real proxy boot + generation) — partial, honest

Tooling (set up by Antigravity/Gemini, verified by me): `litellm 1.89.2` in `.venv/` ✓ runnable; keys file
readable; network up. (Primer's OpenCode "compiled, runs" claim was **inaccurate** — see below.)

- **✅ LiteLLM proxy booted LIVE** (`.venv/bin/litellm --config … --port 4000`): startup clean,
  `/v1/models` serves only `free-coder`+`free-util` (free-only by construction), `/health/readiness` healthy.
- **✅ Live generation PROVEN:** `POST /v1/chat/completions {model:"free-coder"}` → **`PONG`** from a real
  OpenRouter free key (`qwen/qwen3-coder:free`) through the rotor. The decouple works end-to-end at runtime:
  TS never touched a provider — only the proxy.
- **⚠️ MODEL-ID DRIFT (the dossier's warning, realized):** live-checked OpenRouter free ids 2026-06-21 —
  **LIVE:** `openai/gpt-oss-120b:free` (200), `qwen/qwen3-coder:free` + `meta-llama/llama-3.3-70b-instruct:free`
  (429 = exist, rate-limited — *why* the rotor/cooldown matters). **DEAD (paid-only 404):**
  `deepseek/deepseek-r1:free`, `deepseek/deepseek-chat-v3.1:free`, `google/gemini-2.0-flash-exp:free`,
  `z-ai/glm-4.5-air:free`. → committed config reconciled to live ids (`ca8153d`).
- **🔴 OpenCode live smoke BLOCKED:** no runnable `opencode` binary on this WSL — `bin/opencode` is a Node
  shim that can't resolve its platform binary (`opencode-linux-x64*`); `.opencode/` is the config dir, not an
  executable. The OpenCodeAdapter is unit-tested and the proxy it targets is proven, so the *only* gap is the
  platform binary → operator must `bun build`/install `opencode-linux-x64` (or run the adapter against the
  npm-distributed binary on a supported host).
- **🔑 SECURITY:** the 6 OpenRouter keys were used **in-process only** (inline env + a `/tmp` config, now
  removed); **never written to any tracked file** (`git grep` CLEAN). They are now in chat history →
  **operator MUST rotate them.**

**Criterion-2 status (honest):** "boot the LiteLLM config" + live generation = **DONE LIVE**. Fleet
multi-pool rotation = mechanism proven, needs the live-id config (now fixed) + ≥2 providers. Live OpenCode
smoke = **blocked on the binary**, not on our code.
