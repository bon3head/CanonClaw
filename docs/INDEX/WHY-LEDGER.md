# CanonClaw — WHY-LEDGER (architectural provenance)

> **Deliverable #4** of the KG-Organization pass — **the point of the whole pass.** For each
> architecturally-significant unit: the **WHY**, with a `basis` traced to a *real* spec/ADR/research
> artifact. Where no architectural basis exists, the unit is marked **UNGROUNDED** or **THIN** — never
> back-filled with implementation commentary.
> **Generated:** 2026-06-28 · **HEAD:** `d0b1753` · Companions: [`MASTER-INDEX.md`](MASTER-INDEX.md) ·
> [`REPO-TREE.md`](REPO-TREE.md) · [ledger](2026-06-28-KG-ORGANIZATION-LEDGER.md).

---

## ░ Methodology (the WHY mandate)

A WHY-RECORD answers *"why does this exist, in this shape?"* — **not** *"what does this code do."*
Each `basis` must point to a real artifact (file + section). Canonical form:

> *"The basis for the architecture of **X** was developed from **\<source\>**, implemented using validated
> best-practices for **\<code type\>**, because **\<engineering rationale\>**."*

Prioritization (Phase-3 rule): graph **god-nodes → hubs → communities → subsystems**, not every file.
The 2,218 CRG nodes are not all architecturally significant; utilities are grounded in code, not specs.
Sacred Principle (ARCHITECTURE.md): *LLMs interpret and orchestrate; the Fact Sheet validates.*

Authoritative basis sources (per `docs/ARCHITECTURE.md` §Authoritative sources):
compendium `docs/ASH_MASTER_COMPENDIUM_v3.0.md` · `docs/MASTER_SPEC.md`(+RESEARCH) ·
`docs/LITELLM_ARCHITECTURE.md` · Tier-5 `…2026-05-25-tier5-agent-integration-{impl,design}.md` ·
`docs/CANONCLAW_MASTER_TIMELINE.md` · `CLAUDE.md` §0–§14 · `docs/decisions/ADR-*`.

---

## ░ Tier-1 WHY-RECORDS (god-node + DOMAIN + load-bearing flows)

### WR-1 · `src/ash-core/safety/bash-parser/bashParser.ts` — the god-node
- **What it is:** a pure-TypeScript bash parser emitting tree-sitter-bash-compatible ASTs.
- **Graph signal:** highest non-test degree in the repo (advance/mk/peek/nextToken/parseExpansionBody);
  **#1 risk node** (`nextToken`: risk 1.00, 43 callers, security-relevant).
- **Basis:** the file's own header (*"Validated against a 3449-input golden corpus generated from the WASM
  parser … 50ms wall-clock cap — bails out on pathological/adversarial input"*) + `docs/ARCHITECTURE.md`
  §Module map (`safety/bash-parser/`) + `docs/superpowers/STATUS-2026-05-18-bash-parser.md` +
  `docs/superpowers/plans/2026-05-22-phase3-ast-lab-ingestion.md` + the AGENTIC_CONTRACT
  Categorical-Superiority E2E gate (defeat shell-injection / CVE-2026-44118 / TOCTOU classes).
- **WHY (canonical):** *The basis for the architecture of the bash parser was developed from the
  tree-sitter-bash grammar + a 3449-input golden corpus, implemented as a pure-TS AST walker with a 50ms
  adversarial-input cap, because the gate must deterministically analyze untrusted shell payloads without
  shelling out — the security boundary cannot depend on a native parser it can't audit.* Linked to memory
  `[[ash_gate_action_class]]` (only `action_class` starting `"shell"` triggers `checkBashPayload`).

### WR-2 · `src/ash-core/factsheet/` (19 files) — the DOMAIN / the IP
- **Basis:** `docs/ARCHITECTURE.md` §pattern (DOMAIN = the Agentic Fact Sheet: provenance + un-fakeable
  gate + anti-hallucination **layers A–H**) + `CLAUDE.md` §0 (strategic pivot: "Agentic Fact Sheet = the
  product/IP") + `docs/CANONCLAW_MASTER_TIMELINE.md` + `docs/SP1-AGENTIC-FACT-SHEET-BASELINE-REPORT.md`.
- **WHY:** the cryptographically-linked spec→code→test fact sheet has *no off-the-shelf equivalent* — it
  is the thing being built; everything else (inference, executors) is a swappable port behind it.

### WR-3 · `src/ash-core/executor/executorPort.ts` — the black-box boundary
- **Basis:** **ADR-0005** (Execution Middleware — *Rejected as-written*): repository verification proved
  `executorPort.ts` is a black-box `run()→{ok,diff,output}`; CanonClaw owns no inner loop / editor /
  tool-router / event substrate. Corroborated by `docs/CONTEXT.md` + `docs/EXECUTION-FRONTIER.md`.
- **WHY:** the port is deliberately thin so the turn/tool/edit loop stays external (OpenCode/Agent-Zero);
  inner-loop middleware is deferred to a future owned-runtime ADR. *Editing this toward a fat loop
  re-opens a rejected decision.*

### WR-4 · `src/ash-core/orchestration/` — the `approve` / `dispatch` flows
- **Graph signal:** the two largest execution flows (`approve` 113 nodes/7 files, `dispatch` 114/7;
  `deriveCapabilities` crit 0.85).
- **Basis:** `docs/ARCHITECTURE.md` §pattern (APPLICATION = **Plan-and-Execute loop**: paid Claude
  orchestrates, free executors implement bounded TDD tasks) + `CLAUDE.md` §0.
- **WHY:** orchestration is the application layer that sequences plan→approve→dispatch over the executor
  port while the Fact Sheet validates each step — never the other way around (Sacred Principle).

---

## ░ Tier-2 WHY-RECORDS (subsystems, grounded)

| Unit | Basis (real artifact) | WHY (one line) |
|---|---|---|
| `src/ash-core/auth/` (JWE) | `docs/MASTER_SPEC.md` "JWE Cryptographic Identity Anchor"; compendium (JWE dual-token) | un-forgeable agent identity is a hard trust primitive (defeats token-forgery E2E class) |
| `src/ash-core/inference/` | **ADR-0004** Rotation Gateway ("own the brain, rent the transport"); `docs/LITELLM_ARCHITECTURE.md` + `infra/litellm/`; ARCHITECTURE.md invariant 5 (free-only) | inference is a swappable port, not the IP; free-only by construction |
| `src/ash-core/ko/` (KO compiler) | `docs/ASH_MASTER_COMPENDIUM_v3.0.md` (KO Compiler engineering spec) | compiles knowledge objects per the compendium contract |
| `src/ash-core/dwm/` | compendium (DWM POPCOUNT memory / Hamming-ball index — ARCHITECTURE.md §Module map L44) | bit-parallel similarity memory under the 8GB-VRAM mandate |
| `src/ash-core/elasticity/` | `docs/MASTER_SPEC.md` Dynamic Hardware Elasticity / Flex-MoE (≤7.5GB VRAM during expert reasoning) | budget-aware pruning to stay inside the VRAM envelope |
| `src/ash-core/isolation/` + `sandbox/` | compendium (OS isolation, zero-residue security) | zero-residue execution boundary |
| `src/ash-core/audit/` | compendium (tamper-evident audit) + AGENTIC_CONTRACT E2E gate (audit-tampering class) | append-only audit defeats audit-tampering |
| `src/ash-core/watchdog/` | AGENTIC_CONTRACT E2E gate (runaway-loop class) | bounds runaway loops |
| `src/ash-core/vault/` | compendium + ARCHITECTURE.md invariant 5 (no key literals) | schema-guarded secret handling |
| `memory-stack/` (Python) | `docs/ARCHITECTURE.md` L49 (Python SLM classifier / SLO-optimizer router) + compendium; CRG community `retrieval-search` | semantic routing / memory retrieval subsystem behind a port |
| `scripts/lib/` (facts pipeline) | Tier-5 `…design.md`/`…impl.md`; `CLAUDE.md` §4 + §13 (OpenSpec↔.facts); AGENTIC_CONTRACT | the stage/promote/demote ledger pipeline (Layer 2) |
| `scripts/eslint-rules/no-trivial-literal-expect.cjs` | `docs/ARCHITECTURE.md` invariant 4 (sole linter over `tests/**`) | catches trivially-passing assertions — the un-fakeable-test guard |
| `scripts/tdd-guard-bun-reporter.ts` | Tier-5 impl plan Phase 5; `[[tdd_guard_strict_policy]]` | the bun:test→tdd-guard shim (strict TDD, never advisory) |
| `tests/tier5/` + `.claude/hooks/` | Tier-5 design §3 four-layer trust model; `CLAUDE.md` §3/§6 | Layer-3 local enforcement (soft) feeding Layer-4 CI (hard) |
| `.github/workflows/promote-facts.yml` | `CLAUDE.md` §13 step 5; ARCHITECTURE.md invariant 2 | the single hard trust boundary — CI-bot-only canonical `.facts` writer |

---

## ░ THIN / implementation-grounded (no dedicated architectural spec — honest)

These are real first-party units whose basis is **code-level utility**, not an architectural decision.
Not failures of provenance — just not architecturally load-bearing. Grounded in code, flagged as THIN:

- `src/ash-core/action-normalize.ts`, `command-specs.ts`, `path-resolution.ts`,
  `prompt-sanitization.ts`, `skill-schema.ts`, `template-eval.ts` — support utilities for the gate/
  contract surface; basis = their consumers (safety/contract), not a standalone spec.
- `src/ash-core/claims/`, `security/` (1 file) — thin wrappers; trace to factsheet/safety respectively.

**UNGROUNDED (basis not locatable this pass):** none at the subsystem level — every subsystem traces to
the compendium, MASTER_SPEC, an ADR, or the Tier-5 specs. *Caveat:* groundings above are traced to the
authoritative doc that **claims** each subsystem; a deeper pass could verify each claim against the
subsystem's actual code contracts (a candidate for the backend-enriched why-graph, below).

---

## ░ Governance supersession model (ADR graph) — dg PROPOSE-ONLY

Per operator decision **O-1 = propose-only**, `dg` is **not** stood up in-repo this pass. Validated in a
throwaway scratchpad repo (evidence for the proposal):

- `dg init` writes to **`docs/decisions/` + `dg.toml`** — **collides with CanonClaw's existing
  `docs/decisions/ADR-*` tree**, and uses `DEC-NNN` IDs (≠ `ADR-NNNN`). In-repo adoption therefore needs
  either a relocated `dg.toml` decisions dir or an ADR→dg migration — a decision-storage change that
  rightly stays gated.
- Supersession works: `dg link <new> supersedes <old>` auto-adds the inverse `superseded_by`. `dg why`
  / `dg impact` traverse `depends_on` (supersession is a distinct edge). Link types: `supersedes,
  depends_on, enables, relates_to, conflicts_with, refines, implements`.

**The decision graph as it stands today (queryable once dg is adopted, or read here):**

```
ADR-0004 (Rotation Gateway) ────────────────────── Accepted
ADR-0005 (Execution Middleware) ────────────────── Rejected (executorPort is black-box; see WR-3)
ADR-0006 (Hashline edit transport) ─────────────── Rejected as-written (research-gated, R-A)
ADR-0007 (Evidence→.facts promotion) ──supersedes── ADR-0008 (call-site) [Proposed; task #32]
   └ i.e. ADR-0008 supersedes ADR-0007
```

**Adoption proposal (operator-gated, reversible):** if adopted, run `dg` with a relocated decisions dir
(e.g. `docs/decision-graph/`) to avoid the ADR collision, OR migrate ADR-NNNN→DEC records; always export
`DECISION_GRAPH_NO_TELEMETRY_NO_UPDATES=1` (finding B). Data is plain markdown → fully reversible if dropped.

---

## ░ Backend-enriched why-graph (operator decision: **local Ollama / LM Studio**)

The automated docs⇄code "why" graph (Graphify L2 semantic layer) is **backend-gated** (finding I). Chosen
sovereign path = **local Ollama / LM Studio** (fits the 8GB-VRAM mandate; zero cloud egress). Documented
command (operator runs the model; not executed this pass):

```bash
# with an Ollama/LM Studio model serving locally:
graphify extract . --backend ollama        # OLLAMA_BASE_URL / OLLAMA_MODEL
# or via the sovereign LiteLLM proxy as an OpenAI-compatible endpoint:
#   OPENAI_BASE_URL=<litellm> OPENAI_MODEL=<served> graphify extract . --backend openai
```

This enriches the free code+doc-link graph with semantic doc→code edges, letting `graphify query
"why does the gate parse bash in pure TS?"` answer from the graph instead of this hand-authored ledger.
Until then, **this WHY-LEDGER is the authoritative WHY source**; the graph is an accelerator/cross-check.
