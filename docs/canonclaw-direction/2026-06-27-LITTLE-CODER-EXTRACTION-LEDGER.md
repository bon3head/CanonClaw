# little-coder → CanonClaw — Clean-Room Extraction Ledger

**Date:** 2026-06-27 · **Mode:** RESEARCH / DOCS-ONLY (no CanonClaw `src/` edits, no push). Output is *pseudocode +
verdicts*, not implementation. · **Subject:** `docs/claw-research/little-coder` (v1.9.9, Apache-2.0, by Itay Inbar).

> **Purpose.** A structurally-mirrored ledger of every little-coder directory/extension so Claude Code can decide, per
> *mechanism*, exactly what to **PORT / ADAPT / EXTEND / CLEAN-ROOM / REFERENCE / DO-NOT-PORT** — and dispatch
> implementation subagents with tight pseudocode context packages. Companion to
> [`2026-06-27-CLEANROOM-EXTRACTION.md`](2026-06-27-CLEANROOM-EXTRACTION.md) (the 9-pillar moat) and the dogfooded
> `adversarial-architecture-validation` skill (`2026-06-27-ARCHITECTURE-VALIDATION-AND-DX-SYNTHESIS.md` §10).
>
> **UNIX lens (the prime directive of this pass):** know what NOT to build. little-coder's value is a set of *policies*;
> its *substrate* (the `pi` agent + its event bus) is something we are **not** adopting. We extract policies, express them
> as composable substrate-agnostic middleware over CanonClaw's own executor port, and decline everything that would
> duplicate an existing CanonClaw subsystem or create framework lock-in.

---

## §0 — Method, taxonomy, and the architectural thesis

**What little-coder *is* (code-grounded, not README-trusted):** a thin overlay of **28 extensions** on `pi`
(`@earendil-works/pi-coding-agent@^0.79.4`, patched at install via `scripts/patch-pi.mjs`). Each extension hooks a pi
lifecycle event (`session_start`, `context`, `before_provider_request`, `tool_execution_start`, `turn_end`,
`session_compact`) and applies one policy. Target runtime: local llama.cpp/Ollama, Qwen3.5-9B / 3.6-27B / 35B-A3B, 32k
context (`models.json`). It is a faithful, mature *scaffold-model-fit* implementation of the "Honey, I Shrunk the Coding
Agent" whitepaper.

**The architectural thesis (HIGH confidence).** little-coder couples each policy to pi's flat plugin event-bus, with
**hidden per-extension session state** (e.g., `quality-monitor`'s `consecutiveFailures`, `output-parser`'s
`liquidNotified`). CanonClaw should instead express the same policies as an **explicit, ordered Execution-Middleware
chain** wrapping *any* executor adapter (local small model / free-cloud API / premium), where every policy decision is
emitted as an **observable provenance event** rather than a silent prompt injection. That decoupling + observability is
the improvement over little-coder, and it unifies Pillars 1–3 (one middleware works for local AND cloud execution).

**Taxonomy (per *mechanism*, never per repo):**

| Verdict | Meaning |
|---|---|
| `CLEAN_ROOM` | Reimplement the *policy* substrate-agnostically in CanonClaw (most "good" mechanisms — we're not porting pi/TS-glue verbatim). |
| `ADAPT` | Take the idea, modify materially for CanonClaw's shape/domain. |
| `EXTEND` | Clean-room **plus** a capability CanonClaw uniquely can add (usually a provenance fold). The moat. |
| `REFERENCE_ONLY` | Study the design; build nothing now (CanonClaw has an equivalent or it's low-leverage). |
| `SUPERSEDED` | CanonClaw already owns a strictly stronger version. |
| `DO_NOT_PORT` | Substrate glue, wrong domain, or out of scope. |
| `UNKNOWN` | Verdict pending a subagent source-read (flagged for dispatch). |

**Evidence rule:** every ★ (high-value) verdict below is code-grounded to a `file:line` *or* an external citation. Headline
mechanisms `output-parser` and `quality-monitor` were read first-party this pass; the rest are dispatched to subagents.

---

## §1 — Research grounding (Q1–Q4, cite-or-discard)

> The single most important finding tempers the hype and **sharpens the port priority**.

**Q1 — What actually drove the 9.7B gain? (whitepaper, primary source.)**
- Aider Polyglot, Qwen3.5-9B Q4_K_M (~6.6 GB — fits 8 GB VRAM), 32k ctx, Ollama 0.20.5, 2 attempts/exercise:
  **baseline 19.11% → little-coder 45.56%** (mean of 2 runs, SD 0.94) = **+26.5 pp**.
- 🔑 **There is NO formal ablation.** The author *explicitly* states the per-mechanism activation rates "are not formal
  ablations… should not be read as causal estimates of each mechanism's contribution in isolation."
- 🔑 **The only causally-measured component is the second-attempt RETRY path: ~18% of all passes** — removing it drops
  45.56% → 37.6%. Descriptive activation rates: **write-guard fires ~57%** of exercises; thinking-budget ~0.90×/exercise;
  Glob/Read workspace discovery 67%/100%.
- 🔑 Per-language pass rates expose a real limit for **this operator**: Python ~53%, Java ~52%, C++ ~50%, JS ~48%,
  **Go 38.5%, Rust 30.0%**. Small-model coding is weakest exactly where Justin works most (Go/Rust). *A CanonClaw
  small-model harness must assume Go/Rust tasks need premium-model fallback or extra scaffolding.*
- Source: `itayinbarr.substack.com/p/honey-i-shrunk-the-coding-agent` (WebFetch 2026-06-27). The **78%/35B-A3B** number is
  a *little-coder repo* benchmark, **not** in the whitepaper — do not cite it as paper-validated.

**Q2 — Hashline / deterministic editing (The Harness Problem, can.ac, primary source).**
- Mechanism = **optimistic concurrency control for file edits.** Format `<line>:<hash>|<content>` (e.g.
  `11:a3|function hello() {`); hash = 2–3 char content hash. The model edits by **referencing tags**
  ("replace line `2:f1`", "replace range `1:a3`→`3:0e`", "insert after `3:0e`") — it never reproduces surrounding text.
  If the file changed since last read, hashes won't match and **the edit is rejected before corruption** (compare-and-swap).
- Reported: **Grok Code Fast 1 6.7% → 68.3%**; Grok 4 patch-fail 50.7% (improved); GLM-4 patch-fail 46.2%; Gemini 3
  Flash 78.3%; MiniMax >2×; **median ~20% output-token reduction (61% for one model)**.
- ⚠️ **Failure modes are NOT documented** by the source (no discussion of hash collisions, line-drift across multi-step
  edits, multi-file coordination, or tag-overhead context cost). Treat as a real **open risk**, not a free win.
- Reference impl: `github.com/can1357/oh-my-pi` (`packages/react-edit-benchmark`). **Hashline is NOT in little-coder** —
  it is the natural **EXTEND** beyond it for CanonClaw's "deterministic patching" pillar item.

**Q3 — Independent corroboration that runtime edit/repair scaffolding raises pass rates (scholar).**
- **Self-Edit: Fault-Aware Code Editor** (Zhang et al., ACL 2023, `aclanthology.org/2023.acl-long.45.pdf`): a fault-aware
  editor "improves average pass@1 by 89% on APPS-dev and 31% on APPS-test… improves *all* code generation models despite
  different sizes" — even GPT3-175B 26.6% → 32.4%. ⇒ edit/repair scaffolding is **universal**, not only a small-model crutch.
- **QiMeng-PRepair** (arXiv 2604.05963): edit-aware reward, "fewer edits, more correct repairs," fix1@1 +20.95% —
  corroborates that **minimal, precise edits** (the hashline thesis) help correctness, incl. Qwen2.5-Coder-3B.
- Related taxonomy (research backlog, not yet fetched): "Inside the Scaffold: A Source-Code Taxonomy of Coding Agent…"
  (arXiv 2604.03515) — a map of scaffold mechanisms worth mining later.

**Q4 — Universal vs small-model-specific (synthesis from Q1–Q3).**
- **Universal** (help any model; build with confidence): edit reliability / read-before-edit / deterministic patching
  (Q3 Self-Edit shows gains at 175B); malformed-output salvage (a transport-correctness concern, not a capability one).
- **Small-model-leaning** (compensate for low self-management; high value here, lower for frontier): thinking-budget,
  retry scaffolding, loop/empty detection, knowledge/skill injection. The whitepaper frames these as turning
  self-regulation "into infrastructure" — i.e. they substitute for capability the small model lacks.
- **Confidence:** Q1/Q2 HIGH (primary sources, fresh fetch); Q3 HIGH (peer-reviewed); Q4 MEDIUM (reasoned synthesis, no
  single source partitions universality cleanly — recorded as open question O-4).

---

## §2 — Structurally-mirrored inventory + per-unit verdict

Mirrors the actual tree (`.pi/extensions/` = 28 dirs; `skills/{tools,knowledge,protocols}`; `benchmarks/`; top-level).
`★` = high-value extraction target. `CC target` = the Execution-Middleware stage (§4) it maps to.

### §2.1 — `.pi/extensions/` (28)

| Extension | LOC* | What it does (policy) | Verdict | CC target | Rationale / evidence |
|---|---|---|---|---|---|
| `output-parser` ★ | 87 +`parser.ts` | Detect text-embedded tool calls (```tool / `<tool_call>` / bare-JSON / Liquid-Pythonic) at `turn_end`; **nudge** model to re-emit natively (cannot execute — pi API limit) | **EXTEND** | Output-Salvage | Read `output-parser/index.ts:5-20,72-85`: active-repair "intentionally not attempted… pi exposes no extension API to run a tool + synthesize its result." CanonClaw **owns its tool router** → it can *actually salvage + execute* the parsed call. Biggest single EXTEND. |
| `quality-monitor` ★ | 80 +`quality.ts` | At `turn_end` assess empty-response / hallucinated-tool-name / repetitive-loop; send capped (`max 2`) correction via `deliverAs:"steer"` | **CLEAN_ROOM** | Quality-Monitor | Read `quality-monitor/index.ts:30-79`. Real port of `local/quality.py`. Lesson: corrections must hit the *in-flight* loop (`steer`), not park to next user input (`followUp`, issue #16). Skip `stopReason:"aborted"` turns. |
| `thinking-budget` ★ | `index.ts`+`budget.test.ts` | Cap reasoning tokens (~2048); abort open-ended thinking; **retry with thinking off** | **CLEAN_ROOM** | Request-Shaping / Retry | Whitepaper: budget fires ~0.9×/exercise; retry path = the **only causally-measured driver (~18% of passes)**. Highest-ROI mechanism by evidence. UNKNOWN impl detail → subagent SA-2. |
| `write-guard` ★ | 93 | Refuse `Write` to a path that already exists (forces Edit, prevents silent overwrite of partial code) | **CLEAN_ROOM** | Pre-Exec Guard | Whitepaper: fires ~57% of exercises (highest activation). Cheap, high-leverage invariant. |
| `read-guard-edit` ★ | 89 | Reject `Edit` unless the file was `Read` earlier this session | **CLEAN_ROOM** | Pre-Exec Guard | Read-before-edit is the precondition the hashline editor (Q2) formalizes; pairs with it. |
| `read-guard` | 153 | Trim an overflowing `Read` (~30 lines) + inject a "use grep/search" directive | **ADAPT** | Post-Exec Hygiene | Good progressive-disclosure default; CanonClaw tools differ → adapt thresholds. |
| `evidence` ★ | `index.ts` | Per-session key→value evidence store the model writes to (`evidence_add` tool) | **EXTEND** | Evidence-Store | Fold target: make evidence entries **promotable into `.facts`** (working-memory → durable provenance). The unique CanonClaw extend little-coder *cannot* do. |
| `evidence-compact` ★ | `index.ts` | Preserve the evidence store across `session_compact` (1 KB cap) | **EXTEND** | Evidence-Store | Compaction-survival is the right idea; extend cap policy + tie to provenance ledger. |
| `knowledge-inject` | 149 | Score algorithm cheat-sheets vs user msg (word=1.0 / bigram=2.0 / threshold=2.0, ~500 tok/turn cap); inject on match | **ADAPT** (mechanism) / **DO_NOT_PORT** (corpus) | Request-Shaping | Scoring heuristic is a clean retrieval primitive worth keeping. The *corpus* (bfs/dp/two-pointers) is competition-coding — wrong domain for a software-engineering harness. |
| `skill-inject` | `index.ts`+`selector.ts`+`frontmatter.ts` | Per-turn select tool-skill cards by error-recovery > recency > intent | **ADAPT** | Request-Shaping | Overlaps CanonClaw's own skill system; adopt the *per-turn selection heuristic*, not a parallel skill store. |
| `turn-cap` | 38 | Hard bound on turns per task (runaway-loop containment) | **ADAPT** | Loop-Governor | Trivial but essential; CanonClaw already values "runaway loop" defeat (categorical-superiority gate). |
| `finalize-warn` | 74 | Warn when the model tries to finalize without evidence of tests | **ADAPT** | Quality-Monitor | Aligns with CanonClaw's verification-before-completion ethos; make it a provenance event. |
| `permission-gate` | 78 | Bash whitelist; exclude `rm`/`sudo` | **SUPERSEDED** | — | CanonClaw owns a far stronger security gate (`action_class` `shell.*` → `checkBashPayload`, memory [[ash_gate_action_class]]). A weaker blacklist would be a duplicate, weaker control = anti-pattern. |
| `tool-gating` | 38 | Expose only a subset of tools per context | **REFERENCE_ONLY** | — | Useful idea (shrink tool surface for small models) but belongs in CanonClaw's existing tool-exposure policy, not a new system. |
| `prompt-history` | 154 | Track/deduplicate prompt history | **REFERENCE_ONLY** | — | Low leverage; CanonClaw session handling covers most. |
| `checkpoint` | 66 | Session checkpoint/restore | **REFERENCE_ONLY** | — | CanonClaw has its own session/state; revisit only if needed. |
| `shell-session` | `helpers.ts` | Persistent shell session for the bash tool | **REFERENCE_ONLY** | — | CanonClaw sandbox owns shell semantics. |
| `extra-tools` | glob/grep | Extra file tools | **REFERENCE_ONLY** | — | CanonClaw already has Grep/Glob. |
| `plan-mode` | 387 | A plan/act mode toggle | **REFERENCE_ONLY** | — | CanonClaw's APPLICATION layer *is* Plan-and-Execute; don't duplicate. |
| `subagent` | 296 | Dispatch a sub-agent | **DO_NOT_PORT** | — | CanonClaw has its own Agent/subagent dispatch. |
| `llama-cpp-provider` | `config.ts` | Local llama.cpp provider config/quirks | **DO_NOT_PORT** | — | CanonClaw routes via the LiteLLM port; *but* `models.json` quirks (`--jinja`, chat templates) are a useful **REFERENCE** for wiring local Qwen. |
| `browser` | 304 | Playwright browser tool | **DO_NOT_PORT** | — | Out of scope; different epic. |
| `browser-extract-retention` | 170 | Browser content retention | **DO_NOT_PORT** | — | Ditto. |
| `benchmark-profiles` | 236 | Per-benchmark config profiles | **DO_NOT_PORT** | — | Eval infra. |
| `clear-command` | `index.ts` | TUI `/clear` command | **DO_NOT_PORT** | — | TUI glue. |
| `branding` | — | Cosmetic branding | **DO_NOT_PORT** | — | Cosmetic. |
| `hello` | 7 | Example extension | **DO_NOT_PORT** | — | Scaffolding example. |
| `_shared` | `intervention.ts` | `harnessIntervention(ctx,…)` — the single user-facing notify channel | **REFERENCE_ONLY** | (cross-cutting) | The *pattern* (one observable intervention channel) becomes CanonClaw's **provenance-event emitter** — adopt the pattern, not the pi-bound helper. |

\* LOC is the primary `index.ts` where one exists; some rows list the policy file (`parser.ts`/`quality.ts`/`selector.ts`)
read separately. Where `index.ts` was not first-party read this pass, the impl detail is `UNKNOWN` and assigned to a subagent.

### §2.2 — `skills/`

| Path | Contents | Verdict | Rationale |
|---|---|---|---|
| `skills/tools/` (14) | Tool *skill cards* 80–150 tok (bash, edit, read, write, glob, grep, webfetch, dispatch, evidence_add, shell_session, browser_*) | **ADAPT** (card pattern) | The "tiny per-tool doc card injected on demand" is a real token-economy pattern → adopt for CanonClaw tools. `browser_*` cards DO_NOT_PORT. |
| `skills/knowledge/` (13) | Algorithm cheat-sheets (bfs, binary_search, dp, two_pointers, sorting, recursion…) | **DO_NOT_PORT** | Competition-coding corpus; wrong domain for a software-engineering harness. (Scoring mechanism captured under `knowledge-inject`.) |
| `skills/protocols/` (3) | `cite_before_answer`, `research_protocol`, `task_decomposition` | **REFERENCE_ONLY** | Overlap CanonClaw's superpowers skills (brainstorming, verification, research). Mine for phrasing, don't fork. |

### §2.3 — `benchmarks/` and top-level

| Path | Verdict | Rationale |
|---|---|---|
| `benchmarks/` (aider_polyglot.py, gaia*, tb_adapter, harbor_adapter, rpc_client, smoke) | **REFERENCE_ONLY** | This is *evaluation* infra. Highly valuable later to **score CanonClaw's own small-model harness on Aider Polyglot** (apples-to-apples vs the whitepaper's 45.56%), but not a runtime component. Research backlog R-1. |
| `bin/`, `scripts/patch-pi.mjs`, `site/`, `assets/`, `docs/figures/`, `vendor/node-domexception` | **DO_NOT_PORT** | pi-substrate glue / packaging / docs site. `patch-pi.mjs` is itself evidence we should NOT adopt pi (it requires monkey-patching the upstream). |
| `models.json`, `.pi/settings.json` | **REFERENCE_ONLY** | Local-provider wiring reference (Qwen ids, 32k ctx, llama.cpp baseUrl, `--jinja`). |
| `AGENTS.md`, `CHANGELOG.md`, `README.md` | **REFERENCE_ONLY** | Design intent / provenance (v0.0.x derivative of CheetahClaws/ClawSpring; v0.1.0+ on pi). |

---

## §3 — Port matrix (consolidated, mechanism-level, priority-ordered)

Priority = (evidence strength × leverage) ÷ build cost, biased by the UNIX "should we even own this" gate.

| # | Mechanism | Verdict | Priority | Evidence basis |
|---|---|---|---|---|
| M1 | **Retry scaffolding** (bounded re-attempt on failed task/edit) — ⚠️ REVISED §13: lives at the **loop layer**, NOT in thinking-budget | CLEAN_ROOM | **P0** | Only causally-measured driver (~18% of passes, Q1). |
| M2 | **write-guard** (refuse Write over existing file) | CLEAN_ROOM | **P0** | Highest activation ~57% (Q1); ~cheapest possible. |
| M3 | **read-before-edit** (`read-guard-edit`) + deterministic **hashline** editor | CLEAN_ROOM + **EXTEND** | **P0/P1** | Q2 (hashline gains) + Q3 (universal). Hashline = P1 (higher risk, undocumented failure modes). |
| M4 | **Output-salvage** (`output-parser`, but *execute* not just nudge) | EXTEND | **P1** | We transcend pi's API limit (read `output-parser/index.ts`). |
| M5 | **Quality-monitor** (empty/hallucinated-tool/loop → capped steer) | CLEAN_ROOM | **P1** | Read first-party; loop-containment = categorical-superiority concern. |
| M6 | **Thinking-budget** (cap + force-thinking-**off** continuation; NOT a re-roll — ⚠️ REVISED §13) | CLEAN_ROOM | **P1** | Q1 activation; distinct mechanism from M1. |
| M7 | **Evidence store → `.facts` promotion** | EXTEND | **P1** | The moat fold (provenance integration §9). |
| M8 | **Loop-governor signals** (turn-cap itself ⚠️ REVISED §13 → DO_NOT_PORT: duplicates CanonClaw loop governance) | REFERENCE_ONLY | P2 | Feed runaway-loop signals into the existing governor, don't build a parallel cap. |
| M9 | **read-guard trim + search directive** | ADAPT | P2 | Token economy. |
| M10 | **Knowledge/skill injection scoring** (mechanism only) | ADAPT | P2 | Clean retrieval heuristic; CanonClaw corpus. |
| M11 | **Tool skill-card progressive disclosure** | ADAPT | P3 | Token economy. |
| M12 | **finalize-warn** (no-finalize-without-tests) | ADAPT | P3 | Verification ethos. |
| — | permission-gate, tool-gating, plan-mode, subagent, browser, checkpoint, prompt-history, shell-session, benchmarks | SUPERSEDED / REFERENCE / DO-NOT-PORT | — | §2 rationale. |

---

## §4 — CanonClaw integration map: the Execution-Middleware chain

A new thin layer between APPLICATION (Plan-and-Execute) and INFRASTRUCTURE (LiteLLM port + executor adapters). Each stage
is one unit, one purpose, composable, independently testable; every decision emits a **provenance event**. Works
identically for local-small-model, free-cloud, and premium executors (unifies Pillars 1–3).

```
 Planner (large model)                      ← unchanged; CanonClaw plans
        │ task
        ▼
 ┌─────────────────────── EXECUTION MIDDLEWARE (new, substrate-agnostic) ───────────────────────┐
 │ 1. Request-Shaping   : thinking-budget(M6) · knowledge/skill scoring(M10) · evidence inject(M7)│
 │ 2. → executor adapter (local llama.cpp | free-cloud | premium)  ← LiteLLM port / model API     │
 │ 3. Output-Salvage    : parse+EXECUTE malformed tool calls (M4)  ← BEFORE the tool router       │
 │ 4. Pre-Exec Guard    : write-guard(M2) · read-before-edit(M3) · [ASH security gate owns rm/etc] │
 │ 5. Edit Transport    : deterministic hashline editor (M3-EXTEND)                                │
 │ 6. Post-Exec Hygiene : read trim(M9) · quality-monitor(M5) · evidence capture(M7)              │
 │ 7. Loop Governor     : turn-cap(M8) · retry scaffolding(M1) · finalize-warn(M12)               │
 └────────────────────────────────────────────────────────────────────────────────────────────┘
        │ verified result + provenance events
        ▼
 Fact Sheet / .facts (DOMAIN)               ← evidence promoted here (§9)
```

**Why this beats little-coder:** (a) policies are *ordered & explicit*, not a flat event-bus of plugins with hidden state;
(b) one chain serves all executor types (little-coder is local-only); (c) every guard decision is a provenance event, so
the harness is *auditable* — which is CanonClaw's whole reason to exist. The middleware is the seam where Pillar 1
(small-model harness) and Pillar 2 (free-cloud harness) become **one** Pillar-3 substrate.

---

## §5 — ADR candidates (to be written via brainstorming→spec when build phase begins)

- **ADR-0005 — Execution-Middleware layer (substrate-agnostic).** Decision: introduce an ordered middleware chain (§4)
  wrapping executor adapters; policies are middleware, not provider-coupled plugins; every decision is a provenance event.
  Alternatives: adopt pi as substrate (rejected — lock-in, monkey-patch, local-only); per-adapter ad-hoc guards (rejected
  — duplication). Tradeoff: one more abstraction layer vs. composability + cloud/local unification + auditability.
- **ADR-0006 — Deterministic hashline edit transport (⚠️ REVISED §13: AUGMENT, not replace).** Decision: add the
  content-addressed `<line>:<hash>|<content>` + optimistic-concurrency editor as an **opt-in transport behind a per-adapter
  flag**, with guarded `str_replace` remaining the **default/fallback**; promote hashline to default only after a spike
  passes on CanonClaw's own corpus. Alternatives: replace str_replace wholesale (rejected — undocumented failure modes);
  diff/patch apply (brittle for small models). Tradeoff: reliability/token win (Q2) vs. **failure modes that MUST be
  spiked first** — (1) truncated-hash collisions, (2) line-drift across multi-edit batches, (3) multi-file tag
  namespacing, (4) tag-token overhead vs. the ~20% saving on small-context executors, (5) precedence between hash-mismatch
  reject and the read-before-edit guard.
- **ADR-0007 — Evidence→`.facts` promotion bridge.** Decision: the middleware Evidence-Store can promote working-memory
  evidence into staged `.facts` (via the sanctioned `facts:stage` path, never raw append). Alternatives: keep evidence
  ephemeral (loses the moat); auto-promote everything (pollutes the ledger). Tradeoff: provenance continuity vs. ledger
  hygiene → promotion is gated/explicit.

---

## §6 — EXTEND opportunities (where CanonClaw exceeds little-coder)

1. **Active output-salvage** — little-coder can only *nudge* (pi has no execute-a-tool API); CanonClaw owns its router, so
   it can parse a malformed call and **execute it**, synthesizing the tool_result — fewer wasted turns. (M4)
2. **Evidence as provenance** — promote per-session evidence into `.facts`/factsheet so the small model's working memory
   becomes durable, attributable lineage. little-coder's evidence dies at session end. (M7, ADR-0007)
3. **Observable guards** — every guard/correction is a provenance event (vs. silent prompt injection). Turns "magic
   automation" (an anti-pattern) into an auditable trail — the CanonClaw differentiator. (§4)
4. **Hashline + provenance** — a content-addressed editor naturally produces a per-edit hash trail = cheap tamper-evidence
   that composes with the factsheet. (M3, ADR-0006)
5. **One middleware, all executors** — small-model guards become *reliability infrastructure for free-cloud and premium
   too* (e.g., output-salvage + retry help any flaky provider). Unifies Pillars 1–3. (§4)

---

## §7 — Risk register

| ID | Risk | Severity | Mitigation |
|---|---|---|---|
| R-A | **Hashline failure modes undocumented** (collisions, line-drift on multi-edit, multi-file, tag-overhead tokens) | HIGH | Spike + port `oh-my-pi/react-edit-benchmark` against OUR Qwen before committing to ADR-0006; keep guarded str_replace as fallback. |
| R-B | **Porting hype not evidence** — most little-coder mechanisms have *no* causal proof (Q1) | MED | Port by measured leverage (M1 retry, M2 write-guard first); treat the rest as hypotheses validated on Aider Polyglot (R-1). |
| R-C | **Re-implementing CanonClaw subsystems** (permission, subagent, plan-mode, memory) | MED | Hard kill-list in §2; UNIX gate in every subagent package. |
| R-D | **Hidden state → magic automation** (quality-monitor/output-parser session state) | MED | Make every correction a provenance event; cap corrections (little-coder caps at 2). |
| R-E | **Go/Rust small-model weakness** (38.5% / 30%, Q1) — Justin's primary languages | MED | Route Go/Rust tasks to premium fallback or extra scaffolding; don't promise small-model autonomy there. |
| R-F | **Apache-2.0 attribution** — clean-room extraction of policies | LOW | We reimplement policies (not copy files); retain NOTICE-style attribution in CanonClaw docs/ADRs. |
| R-G | **pi coupling leaks into pseudocode** | LOW | Subagent packages forbid pi types in deliverables; pseudocode must be substrate-agnostic. |
| R-H | **Output-salvage bypasses the security gate** (executing a parsed malformed tool call) | **HIGH** | Salvaged calls MUST route through the same `.facts`/action-class gate as native calls ([[ash_gate_action_class]]); **no `executeUnsafe` side-channel**. (SA-1, §13.2) |

---

## §8 — Token-optimization opportunities

- **Thinking-budget cap + retry-thinking-off** (M6) — directly cuts reasoning tokens; Q2 corroborates ~20–61% output-token
  drops from deterministic editing.
- **Hashline editor** (M3) — model emits tag references, not reproduced text → median ~20% output-token reduction (Q2).
- **Tool skill-cards on demand** (M11) + **knowledge scoring cap** (~500 tok/turn, M10) — pay for docs only when relevant.
- **read-guard trim** (M9) — bounds Read payloads; pushes the model to grep.
- **evidence-compact 1 KB cap** (M7) — keeps working memory cheap across compaction.
- Cross-cutting: these compound — a small model on 32k ctx benefits more from token economy than a frontier model does.

## §9 — Provenance-integration opportunities (the moat)

- **Evidence → `.facts`** (ADR-0007): working memory becomes durable, staged facts.
- **Guard decisions → provenance events**: each write-guard/read-before-edit/quality-correction is an attributable event;
  the executor's behavior becomes auditable lineage (impossible in little-coder's silent model).
- **Hashline edit hashes → tamper-evidence**: per-edit content hashes compose with the factsheet's integrity layer.
- **Retry lineage**: record attempt-1 failure + attempt-2 success as provenance → the harness can *prove* self-correction
  happened (vs. claiming it).

## §10 — Open questions / research backlog

- **O-1** ✅ RESOLVED (SA-2, `thinking-budget/index.ts:146,150-169`): breach → continuation/re-prompt with thinking
  **disabled** (force-off + "commit now" nudge), context preserved — **not** a re-roll. The causally-measured ~18% retry
  lives at the **loop layer** (native auto-retry), NOT in thinking-budget. See §13.
- **O-2** ✅ RESOLVED (SA-1, `output-parser/parser.ts:36-72`): repair grammar is **GENERAL** (fenced ```` ```tool ````/
  ```` ```json ````, `<tool_call>`, bare-JSON via an 8-step `repairJson` ladder); only the Liquid/LFM2 Pythonic arm is
  model-family-specific → make it a pluggable opt-in recognizer.
- **O-3** Hashline failure modes (R-A) — still needs a SPIKE, not just reading (SA-1 enumerated the 5; ADR-0006 lists them). → R-1.
- **O-4** Universal-vs-small-only partition (Q4) lacks a single authoritative source. → fetch arXiv 2604.03515 "Inside the
  Scaffold" taxonomy.
- **R-1** Stand up `benchmarks/aider_polyglot.py` against CanonClaw's harness + a local Qwen to get an apples-to-apples
  number vs 45.56% (and to ablate OUR mechanisms — the ablation little-coder never did).

---

## §11 — Subagent dispatch plan (pseudocode context packages)

Three bounded, parallel **extractor** subagents. Each gets a cold-start package: this ledger §0/§1/§4 as frame; the exact
files (abs paths) to read; the 5-way taxonomy to assign per mechanism; a fixed report path in `$CLAUDE_JOB_DIR/tmp`; and
the hard rule: **research/docs-only — produce substrate-agnostic PSEUDOCODE + verdicts, write NO CanonClaw source; no pi
types in deliverables; cite `file:line`; name the UNIX/coupling risk for each.**

- **SA-1 — Output-salvage + edit reliability.** Read `output-parser/{index,parser}.ts`, `read-guard-edit/index.ts`,
  `write-guard/index.ts`, `read-guard/index.ts`. Deliver: exact repair grammar; guard predicates; pseudocode for
  `OutputSalvage` (parse **and execute**) + `EditGuard` middleware; verdict on hashline-as-replacement (with R-A risks).
- **SA-2 — Behavioral economy.** Read `thinking-budget/{index,budget}.ts`, `quality-monitor/{index,quality}.ts`,
  `turn-cap/index.ts`, `finalize-warn/index.ts`. Deliver: thinking-budget retry policy (resolve O-1); loop/empty/halluc
  detectors; pseudocode for `ThinkingBudget` + `QualityMonitor` + `LoopGovernor`; flag every hidden-state → observable.
- **SA-3 — Memory & context injection.** Read `evidence/index.ts`, `evidence-compact/index.ts`,
  `knowledge-inject/index.ts`, `skill-inject/{index,selector,frontmatter}.ts`. Deliver: 1 KB evidence store + compaction
  survival; scoring heuristic; pseudocode for `EvidenceStore` **with an evidence→`.facts` promotion hook** (ADR-0007);
  per-turn skill-selection heuristic.

## §12 — Status

Structure mapped ✅ (28 ext / 14 tool-skills / 13 knowledge / 3 protocols / benchmarks) · research grounding Q1–Q4 ✅
(whitepaper + Harness Problem + Self-Edit/PRepair, all cited) · headline mechanisms code-grounded ✅ (output-parser,
quality-monitor) · ledger + port matrix + integration map + ADR candidates + risks ✅ · **subagent deep-reads ✅**
(SA-1/2/3, all 12 target files read, code-grounded — folded into §13) · findings-fold + drift corrections ✅ (§13) ·
ADRs/spec ⛔ (build phase, operator-gated). Open: R-A hashline spike · R-1 Aider baseline · O-4 taxonomy fetch.

---

## §13 — Subagent deep-read fold-in + drift corrections (2026-06-27)

Three bounded extractor subagents (SA-1/2/3) read all 12 target files and returned code-grounded pseudocode + verdicts.
Their scratch reports are ephemeral (`/home/justin/.claude/jobs/0274fa0a/tmp/lc-sa{1,2,3}-*.md`); **material findings are
inlined here** (skill quality bar: never depend on ephemeral subagent files). Per the drift-detection discipline, the
table below **preserves both viewpoints** — what this ledger originally asserted vs. what the source actually shows.

### §13.1 — Drift corrections (ledger prior → source truth)

| Item | Ledger prior (§1–§5) | Source shows (file:line) | Revised | Conf. |
|---|---|---|---|---|
| **Retry attribution** | "retry scaffolding" = M1, treated near `thinking-budget` | The causally-measured ~18% second-attempt is pi's **native `auto-retry`** at the **loop layer**; `thinking-budget/index.ts:20` only *triggers* it via `ctx.abort()` | **Decouple M1 (loop-governor) from M6 (request-shaping)**; they are different mechanisms | HIGH |
| **thinking-budget retry** | "cap + retry-thinking-off" (impl unknown, O-1) | Breach `index.ts:146` (`charsToTokens>budget`, default **4096** tok, `/3.5` est. `:58-61`); recovery `set:off→send→notify→abort` `:150-169` = **continuation with thinking DISABLED, NOT a re-roll**; context preserved | thinking-budget = force-off continuation policy | HIGH |
| **Hashline** | ADR-0006 "as primary editor / replace str_replace" | External (oh-my-pi); failure modes undocumented | **AUGMENT not replace** — opt-in behind per-adapter flag, str_replace stays default/fallback; spike 5 risks first | MED |
| **output-parser repair grammar** | "general or Qwen-specific?" (O-2) | `parser.ts:36-72` 8-step `repairJson` ladder; only "Qwen" mention is a comment `index.ts:8` | **GENERAL**; only Liquid/LFM2 Pythonic arm is family-specific → pluggable | HIGH |
| **turn-cap** | M8 ADAPT P2 | Duplicates a loop-cap authority | **DO_NOT_PORT** — feed signals to CanonClaw's existing loop governor; don't stand up a parallel cap | HIGH |
| **evidence compaction** | "survives compaction, 1 KB cap" (implied compaction cap) | Store lives **outside** the message array (`evidence/index.ts:8-11`) → survival is automatic; `SNIPPET_CAP=1024` `:9,:73-75` is a **per-snippet truncate cap**, not a compaction cap; evidence-compact is just a `session_compact` reminder `:23-31` | per-snippet cap; auto-survives; evidence-compact = ADAPT (bridge reminder) | HIGH |
| **knowledge-inject budget** | "~500 tok/turn" | `:93` per-turn budget default **200** (500 = knowledge 200 + skill 300 combined) | budget 200; scorer phrase +2.0/word +1.0/THRESHOLD 2.0 confirmed `:61-74,:25` | HIGH |
| **skill-inject recency** | "recency" (n unspecified) | selector uses `recentToolCalls.slice(0,4)` `:111-125` (a comment says "2" — source drift) | recency = last **4** | HIGH |
| **quality-monitor tool-name detector** | CLEAN_ROOM (whole monitor) | `quality.ts:24-29` uses a **lazily-observed** known-tools set (cold-start gap) | split: empty=ADAPT(P0); hallucinated-tool=**EXTEND** (use authoritative tool registry); repeat-loop=REFERENCE_ONLY; `_raw` sentinel=DO_NOT_PORT | HIGH |

### §13.2 — Architectural refinements (what changed & why)

1. **Retry is a loop-governor primitive, not a request-shaper.** The single highest-evidence mechanism (Q1's ~18%) belongs
   in the **Loop-Governor** stage (§4 stage 7), implemented as bounded re-attempt of a failed task/edit — *separate* from
   `thinking-budget`'s force-off continuation in the Request-Shaping stage. The earlier ledger blurred these; they ship
   independently. **M1 stays P0; M6 stays P1; they no longer "pair".**
2. **ADR-0006 → AUGMENT.** Hashline is an opt-in transport; guarded `str_replace` remains default until a spike clears the
   5 failure modes (now enumerated in ADR-0006). Lowers ADR-0006 confidence to MEDIUM and de-risks the roadmap.
3. **New risk R-H (security, HIGH): salvaged tool calls must clear the SAME gate as native ones.** SA-1's cross-cutting
   warning — the Output-Salvage EXTEND (executing a parsed malformed call) must route through CanonClaw's `.facts`/
   action-class security gate ([[ash_gate_action_class]]); **no `executeUnsafe` side-channel.** Add to §7.
4. **Reuse-not-fork (UNIX).** knowledge-inject + skill-inject each ship their own md corpus + naive frontmatter parser +
   INTENT_MAP; CanonClaw already has a skills registry + `.facts` + a real `yaml` dep. Extract the *algorithms* (scorer,
   selector priority), **reuse** the existing stores — a parallel un-attributed "knowledge" store is precisely what the
   Fact Sheet replaces. Likewise `write-guard`'s `existsSync` is **UX, not a security boundary** (TOCTOU) — don't market
   it as one.
5. **Provenance lineage confirmed buildable (the moat, SA-3, code-grounded).** `EvidenceEntry{source,note,snippet}` maps
   cleanly to `StagedFact{spec,label,command,tags}`; gated `promote()` routes through `facts:stage` ONLY; the staging
   validator already forbids `implemented` (`factsStaging.ts:62-64`), and `@implemented` + the layer-H bundle hash
   (`evidenceBundle.ts`) stays **CI-bot-only**. Full chain: *model citation → staged fact → CI-ratified hash-anchored
   fact.* This makes ADR-0007 HIGH confidence (the sanctioned path exists).

### §13.3 — Revised P0 build set (evidence-ordered)
**P0:** (M2) write-guard new-only · (M1) loop-layer bounded retry · (quality-monitor) `assessResponse` empty-response as a
pure substrate-agnostic fn (zero pi coupling). **P1:** (M6) thinking-budget force-off continuation · (M4) Output-Salvage
*execute* behind the security gate (R-H) · (M7) EvidenceStore + gated `facts:stage` promotion (ADR-0007). **P1/spike:**
(M3) hashline AUGMENT after R-A spike. Everything else ADAPT/REFERENCE/DO-NOT-PORT per §2 + this table.

*Provenance: WebFetch `itayinbarr.substack.com` + `blog.can.ac/2026/02/12/the-harness-problem` (2026-06-27); perplexity
scholar (Self-Edit ACL2023 `aclanthology.org/2023.acl-long.45.pdf`, QiMeng-PRepair arXiv 2604.05963); first-party Read of
`output-parser/index.ts` + `quality-monitor/index.ts`; subagents SA-1/2/3 (code-grounded, all file:line cites above).
Companion docs: `2026-06-27-CLEANROOM-EXTRACTION.md`, `2026-06-27-IDEA-B-VALIDATION-LEDGER.md`,
`2026-06-27-ARCHITECTURE-VALIDATION-AND-DX-SYNTHESIS.md` §10.*
