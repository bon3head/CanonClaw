# Ultimate Orchestration Vision — Brainstorm Seed (2026-07-06, DEFERRED)

**Operator directive:** huge goal-based message; action DEFERRED until full attention +
bandwidth available WITHOUT disrupting current implementation (rotation-guard arc).
**All ideas below are EQUALLY important** — operator explicitly rejected token-valuation
triage; this doc only restructures for ingestion, it drops nothing. Intended entry point:
a future `/brainstorming` session that reads this seed first.

## 1. The vision (operator's end-state, restructured)

The ultimate free CanonClaw coding harness = **two legs sharing one key file**, glued by
the novel CanonClaw extension layer:

- **ORCHESTRATOR leg:** Claude Code (this harness). Model selection is **STATIC — operator
  chooses it personally** (e.g. plug long-horizon models like **GLM 5.2** into Claude via
  free-claude-code + the API-key rotator). FCC + rotator exist for exactly this.
- **IMPLEMENTER leg:** rotated from a **tier-based pool** OR forced to a specific one per
  situation. Pool candidates: **OpenCode**, **Agent-Zero + KAME**, **little-coder (Pi-based —
  candidate under evaluation, §2)**.
- **Ultimate goal:** keys working on BOTH ends; orchestrator dispatches subagents or
  inline-interacts with the CanonClaw harness (factsheet + hallucination-abatement +
  rotator) **via A2A query**, with the most **native-appearing subagent integration**
  achievable.
- **The novel extension (identity of the product):** hallucination-abatement layer +
  factsheet is ALWAYS tacked onto CanonClaw agents — prevents context poisoning, forces
  high-quality codegen, without disrupting velocity. (Proven live 2026-07-06: the Fable
  subagent audit dogfood, commit `51b17d9` — 3 of 5 shippable defects invisible to the
  plan's own tests were caught by exactly this layer.)

## 2. FIRST PIECE — little-coder evaluation (subagent mission, ready to fire)

**Question:** does little-coder integrate as a MORE ROBUST piece of the
headless / harness / TUI / CLI (all or any) or coding-agent-dispatch system, compared to
OpenCode and Agent-Zero?

**Sources on disk (explore all):**
- `docs/claw-research/little-coder/README.md`
- `docs/claw-research/little-coder/AGENTS.md`
- `docs/claw-research/little-coder/docs/`
- `docs/claw-research/little-coder/skills/knowledge/`
- `docs/claw-research/little-coder/skills/protocols/`
- `docs/claw-research/little-coder/skills/tools/`

**VITAL external ingests (WebFetch):**
- https://github.com/itayinbarr/little-coder/issues/63
- https://github.com/itayinbarr/little-coder/discussions/24

**Permitted exit determinations (subagent may conclude ANY of):**
1. little-coder wins as-is.
2. little-coder wins AFTER stripping down + intelligent integration via crafted markdown
   skill files, extensions, and benchmarking (operator's prior: "little coder will still
   likely win bc extras, just need to be stripped down").
3. Bare **Pi ("the minimal substrate")** functions better for the SMALLER models —
   little-coder's extras become overhead below some model-capability threshold.
4. Neither — OpenCode/A0 remain superior for the implementer leg.

**ALWAYS RECALL LICENSE** — every borrow/strip/integration decision checks little-coder's
license first (and Pi's).

**Prior state note:** `little-coder` clean-room extraction was already flagged
research-complete/build-not-started in GIT-STATE-PRIMER.md — reconcile that prior research
with this new evaluation rather than redoing it.

## 3. Harness taxonomy — the SEPARATION principle

Operator law: establish a clean separation so orchestrators can **intelligently determine**
which harness class to use. All are pulled on disk under `docs/claw-research/` and
explorable by subagents.

| Class | Exemplars | Borrow for |
|---|---|---|
| Large-scale agent harnessing | Claude Code (this harness), OpenCode, Crush | orchestrator-leg structure, dispatch patterns, safety architecture |
| Small/local harnessing | little-coder (+ bare Pi), OpenCode (dual-role) | implementer-leg for small/local models, TUI architecture |

Subagent explorations should pick the SMARTEST exemplar per dimension: TUI architecture,
safety, tooling — operator delegates the per-dimension choice ("you pick smartest harness
better example for that"), with little-coder+opencode named for smaller/local harnessing.

## 4. Current implementation status (context the brainstorm must not disturb)

- FCC + LiteLLM rotator: BUILT, e2e-proven, hardened (see `docs/agent-docs/FCC-ROTATION-UTILIZATION-GUIDE.md`).
- rotation-guard arc: audited (SHIP-WITH-EDITS, `51b17d9`), edits partially applied at freeze
  (see `ROTATION-GUARD-SDD-EXECUTION-FRONTIER.md` addendum), SDD Task 1 not yet dispatched.
- Factsheet + hallucination-abatement: dogfood-validated on the audit pipeline itself.
- Key law: keys inline-env only, never on disk; every unique key = separate account.

## 5. Ready-to-fire subagent prompt (little-coder mapper — launch from future session)

> You are a read-only investigator. Map little-coder extensively. Repo:
> /home/justin/projects/CanonClaw. Read: docs/claw-research/little-coder/{README.md,
> AGENTS.md, docs/, skills/knowledge/, skills/protocols/, skills/tools/}. WebFetch BOTH:
> github.com/itayinbarr/little-coder/issues/63 and .../discussions/24 — these are VITAL;
> summarize each and what they imply for small-model harnessing. Record the LICENSE
> verbatim clause class. CONTEXT PACKAGE: CanonClaw needs an IMPLEMENTER-leg harness
> (rotated pool: OpenCode / A0+KAME / little-coder-or-bare-Pi) behind a Claude-Code
> orchestrator, glued by factsheet+hallucination-abatement+key-rotator via A2A. Judge:
> (1) how little-coder functions (arch, skills system, Pi substrate boundary);
> (2) how CanonClaw currently uses it, if at all (search repo refs);
> (3) is it a MORE ROBUST piece of the free agentic orchestration pipeline vs OpenCode
> and Agent-Zero for headless/harness/TUI/CLI/dispatch — per-dimension verdicts;
> (4) exit determination: as-is / strip-down-and-integrate (name what to strip, what
> markdown skill files to craft, what to benchmark) / bare-Pi-for-small-models /
> neither. Output: file:line-cited findings table + verdict per dimension + license
> gate + Useful/Not-Useful lists. Hallucination-abatement contract: OBSERVED vs
> INFERRED labels, no uncited claims, ⬜ never a guess.

## 6. Open questions for the brainstorm session

1. Tier-pool design: what dimensions rank implementers (model size? task class? context
   length? cost=0 always)? Who owns the tier table — config or factsheet?
2. A2A query shape: what does "most native-appearing subagent integration" mean
   concretely for each harness (Claude Code Agent tool vs OpenCode server vs A0 MCP)?
3. Where does the hallucination-abatement layer PHYSICALLY sit for non-Claude
   implementers (gateway middleware? per-harness plugin? A2A envelope)?
4. GLM 5.2 long-horizon orchestrator: FCC model pass-through already proven — what
   breaks at long horizon (context windows, streaming recovery, cost of rotation)?
5. Benchmarking harness for §2's "benchmarking" — reuse the mock-upstream + wave
   pattern from the rotation suite?
6. Does the separation principle (§3) become a factsheet-encoded routing table so
   orchestrators can select harness class deterministically?
