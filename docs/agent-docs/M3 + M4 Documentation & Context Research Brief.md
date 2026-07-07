
# M3 + M4 Documentation & Context Research Brief

## Tool Preflight: What Each Tool Does and How to Confirm Live

### repomix
Repomix packs an entire repository (or a scoped path) into a single AI-friendly file (XML, Markdown, or plain text) optimized for feeding to a large model. For M3 the correct use is **scoped to the branch diff surface only** — not the full repo — to avoid flooding the review context. The cheapest live-confirmation command is: [repomix](https://repomix.com)

```bash
repomix --version          # proves binary live
repomix --output /tmp/rg-surface.md \
  infra/litellm/rotation-guard.py \
  infra/litellm/rotation-policy.yaml \
  infra/litellm/litellm-config.yaml \
  tests/tier5/rotation/     # scoped surface only
```

Repomix supports Tree-sitter compression, token counting, and security scanning (strips secrets) in one pass. The `--output` file becomes the orientation artifact fed into the semantic pass. [vibecodinghub](https://vibecodinghub.org/tools/repomix)

### code-review-graph
CRG indexes the repo into a persistent local SQLite graph of functions, calls, imports, and blast-radius edges. It answers: **given this set of changed files, what is the full blast radius — every caller, dependent, and test that could be affected?** The cheapest live-confirmation command is: [github](https://github.com/tirth8205/code-review-graph)

```bash
code-review-graph --version
code-review-graph detect-changes --brief          # read-only change impact vs the graph
# (there is NO `blast-radius` subcommand — blast-radius is the CONCEPT that
#  `detect-changes` delivers; see docs/agent-docs/GRAPH-TOOLS-CLI-REFERENCE.md)
```

The `detect-changes` output (risk score + affected flows + review priorities) surfaces whether `litellm-config.yaml`'s callback wiring, `proxy-harness.ts`, and the e2e test suite are in the affected graph — confirming the three-layer Clean Architecture boundary is respected. **Caveat:** for a Python-only diff, `detect-changes` may report `0 changed functions` / `risk 0.00` because the Python tree-sitter nodes can be absent — treat that as a floor, not proof of zero impact, and source-read the module. Note the actual file is `rotation_guard.py` (underscore). [github](https://github.com/tirth8205/code-review-graph)

### graphify
Graphify converts the folder into a queryable knowledge graph with community detection and cross-file traversal, producing Obsidian-compatible reports. In M3 it is used alongside CRG: CRG gives blast-radius (impact direction), graphify gives AST semantic structure (what-is-what). Cheap confirmation: [dev](https://dev.to/mir_mursalin_ankur/graphify-code-review-graph-build-a-self-updating-knowledge-graph-for-claude-code-and-other-ai-j1m)

```bash
graphify --version
graphify query "rotation guard classify and filter deployments" --budget 700   # BFS orientation
graphify affected "RotationGuard" --depth 2                                     # reverse impact
# (there is NO `analyze` subcommand — use query/affected/explain/path on the
#  existing graph; see docs/agent-docs/GRAPH-TOOLS-CLI-REFERENCE.md)
```

**Caveat:** graphify's graph is TS-centric — `infra/litellm/*.py` is thin, so a query may return no `RotationGuard` node. Fall back to source-read (or `graphify extract infra/litellm --mode deep` to enrich); record the abstention, don't read "no node" as "no code."

***

## M3 Step-by-Step Documentation Requirements

### Step 0 — Tooling Confirmation
All three tools must be confirmed live **before any review work begins**. This is a hard prerequisite because mid-review tool discovery (finding a tool is broken or absent after review context is already loaded) wastes the full context budget. The cheap health-check commands above satisfy this. **The verified command surface for both graph CLIs is `docs/agent-docs/GRAPH-TOOLS-CLI-REFERENCE.md` — consult it, not memory, for exact subcommands.** [callsphere](https://callsphere.ai/blog/blast-radius-ai-pr-review-context-selection)

### Step 1 — Third-Person Self-Examination

The reviewing agent must treat the builder-agent's decisions as an **external subject** — not as its own prior work to defend. The framework for this comes from the blind-disconnect-check pattern in the transcript, where findings are categorized:

- **MIMICRY** — the builder-agent followed surface form of a spec or pattern without genuinely reasoning about it (e.g., copied KAME's `floor_s` constant without re-deriving it from installed LiteLLM source)
- **SOUND** — the builder-agent's reasoning is independently re-derivable from primary sources
- **IN-BETWEEN** — plausible but not fully grounded; flagged for the synthesis step

The examination covers **macro** (arc shape: did the three-layer split — domain/application/infrastructure — actually hold?) and **micro** (per-task: did Task 1 mock's phase-queue semantics match what T2–T8 actually need?). The `verification-before-completion` skill is the governing framework here: no status claim without evidence, no "should pass" without a run. [github](https://github.com/obra/superpowers/blob/main/skills/verification-before-completion/SKILL.md)

### Step 2 — Semantic Pass

Three sub-operations in sequence:

1. **repomix orientation** — load the scoped surface pack into context; establish the full file inventory of changed artifacts and their line counts
2. **graphify AST** — semantic structure of `rotation-guard.py`: class hierarchy, method signatures, state dict shape, import tree
3. **code-review-graph `detect-changes`** — run once over the branch diff (`--base <merge-base>`) to find: callers outside the rotation surface, test files that reach the changed code, any infrastructure files (e.g., `litellm-config.yaml` callback registration) that would silently break if the module-level `guard_instance` import path changes. (Command is `detect-changes`, not `blast-radius`; graphify's `affected "X"` gives the reverse-impact view.) [github](https://github.com/tirth8205/code-review-graph)

The audit findings F1–F5 from the Fable pre-implementation audit are the **pre-seeded input** to this pass — the semantic pass should either confirm those findings are fully resolved in the implementation, or surface new ones. [docs.litellm](https://docs.litellm.ai/docs/proxy/call_hooks)

### Step 3 — Grounded-Architecture-Validation Synthesis

The synthesis produces **atoms with cited verdicts**. The documentation sources that must be in scope are:

| Source | Role in M3 |
|---|---|
| `docs/agent-docs/LITELLM-VERBATIM-ROTATION-REFERENCE.md` | DNA-source: every hook signature and router line cited here must be re-verified against `.venv` installed source |
| `.venv/lib/python3.12/site-packages/litellm/integrations/custom_logger.py` | Primary truth: `async_filter_deployments` signature, `async_log_failure_event` kwargs shape |
| `.venv/lib/python3.12/site-packages/litellm/router.py` | Primary truth: line 7618/7684 hook dispatch, re-raise behavior [docs.litellm](https://docs.litellm.ai/docs/proxy/call_hooks) |
| `docs/superpowers/specs/2026-07-06-rotation-guard-design.md` (spec v2) | Contract: T1-T8 behavior table, fail-open requirement, observability line format |
| `docs/superpowers/plans/2026-07-06-rotation-guard-impl.md` (plan, 1186 lines) | Implementation ground truth; audit atoms checked against this |
| `2026-07-06-ROTATION-GUARD-VALIDATION-LEDGER.md` (atoms B1–B13, council M1–M8) | Prior grounded claims; any synthesis finding that contradicts a prior ✅ atom requires a new refutation atom |
| `docs/agent-docs/2026-07-06-FABLE-AUDIT.md` (F1–F5) | Pre-implementation audit findings; M3 must close or escalate each |

The **Clean Architecture check** specifically validates:
- **DOMAIN** (`rotation-policy.yaml`) — contains only declarative data (marker strings, ladder numbers); zero Python imports, zero litellm references [files.gotocon](https://files.gotocon.com/uploads/slides/conference_15/984/original/2019GotoCphCleanArchitectureByJasonTaylor.pdf)
- **APPLICATION** (`rotation-guard.py` classify/escalate/thaw logic) — depends only on the domain policy file and stdlib; no direct litellm router imports except through the CustomLogger interface [kitemetric](https://kitemetric.com/blogs/mastering-litellm-callbacks-a-comprehensive-guide)
- **INFRASTRUCTURE** (CustomLogger adapter wiring + `mock-upstream.ts` harness) — the only layer that touches litellm internals; replaceable without touching application logic [youtube](https://www.youtube.com/watch?v=K0cHZZUYs7M)

The LiteLLM `async_log_failure_event` and `async_filter_deployments` signatures from the official docs must be cross-checked against the pinned `.venv` source — the docs site has known version drift and the verbatim reference doc captures the 1.89.2 pinned truth. The F1 finding (INFO log suppression) requires that `LITELLM_LOG: "INFO"` is present in the proxy-harness.ts spawn env and is verified against the actual test output, not assumed. [tokenmix](https://tokenmix.ai/blog/litellm-logger-callbacks-spend-logs-2026)

***

## M4 — Task 10 Close-Out Documentation Requirements

### superpowers:verification-before-completion Framework

The canonical governing document is `skills/verification-before-completion/SKILL.md`. The gate function is explicit: [github](https://github.com/obra/superpowers/blob/main/skills/verification-before-completion/SKILL.md)

1. **IDENTIFY** — what command proves this claim? (for M4: `bun test tests/tier5/rotation/`)
2. **RUN** — execute the full command fresh in this message
3. **READ** — full output, check exit code, count T1–T8 individually
4. **VERIFY** — does output confirm all 7 rotation-guard facts `@implemented`?
5. **ONLY THEN** — make the completion claim [learn.agentpatterns](https://learn.agentpatterns.ai/verification/the-pre-completion-checklist/)

Any wording like "should pass," "looks correct," or expression of satisfaction before running verification is a hard violation. The fresh output must be **pasted verbatim** in the report to the operator — agent success reports are explicitly not trusted. [learn.agentpatterns](https://learn.agentpatterns.ai/verification/the-pre-completion-checklist/)

### The 7 Rotation-Guard Facts

All 7 facts must transition from `@staged` to `@implemented` via the sanctioned facts script. The facts gate verifiable behaviors, not presence of code — each fact command must be runnable and return the expected signal. The `.facts.staging` file carries the 6 facts staged at `0799c0c`; the 7th (e2e gate with fault injection) is operator-gated pending key re-supply for Task 9.

### S2 $10 Gate Report

The operator report at M4 close-out requires:
- Fresh `bun test` output (T1–T8 line-by-line, existing suites unchanged)
- Fault-injection wave result (dead-key deployment blocked by guard, FCC wave stays green)
- Zero key material in any tracked file or log (7-prefix scan result)
- All 7 facts `@implemented` with the facts script output
- Ledger entries B4 and B8 upgraded to ✅ with verification output pasted
- Reminder to operator: **10-account unlock deferred until this gate** — M4 close is the trigger

***

## Quick Reference: Documentation Load Order for Fable

When dispatching the M3 agent, the context package should load in this exact order to minimize hallucination risk and maximize grounded reasoning:

1. `ROTATION-GUARD-SDD-EXECUTION-FRONTIER.md` — state and what exists
2. `docs/agent-docs/LITELLM-VERBATIM-ROTATION-REFERENCE.md` — DNA source, verbatim pinned
3. `docs/superpowers/specs/2026-07-06-rotation-guard-design.md` — behavior contract
4. `docs/agent-docs/2026-07-06-FABLE-AUDIT.md` — pre-seeded findings F1–F5
5. `2026-07-06-ROTATION-GUARD-VALIDATION-LEDGER.md` — prior atoms
6. repomix surface pack (generated fresh at M3 start) — full file inventory