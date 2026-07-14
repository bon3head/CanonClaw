---
created: 2026-06-20
last-updated: 2026-07-13 (SP1 Phase 2 ratified; Phase 2B validation arc open)
updated-by: Claude Fable 5 (WSL2, cgc launcher)
purpose: Read this FIRST on next session start. Supersedes all prior primers, including the 2026-07-04 ADR-0008/Phase-7 content this file previously held.
authoritative-for: SP1 Phase 2 ratification state, Phase 2B validation arc, live tooling/hook posture
---

# SESSION RESUME PRIMER — SP1 Phase 2 RATIFIED · Phase 2B validation arc

## 0 — Standing state (verify live at session start, never trust this file's numbers)

```bash
git log --oneline -3        # expect be6b0fc (evidence doc) in ancestry; HEAD may be newer
bun test tests/ash/factsheet/                     # 126/126 baseline
bun run facts:check --tags fact-sheet-phase2      # 6/6
tail -5 .superpowers/sdd/progress.md              # exact leave-off
```

Branch `feature/tier5-agent-integration`, ~229 unpushed commits. **DO NOT PUSH** —
tool-level hookify gates block `git push` and `git add -A/.` outright.

## 1 — What is DONE (2026-07-12 ratification)

SP1 Agentic Fact Sheet **Phase 2 (Layers E–H) RATIFIED**: 6 facts `@implemented`
(`facts check --tags fact-sheet-phase2`), suite 126/126, all independent-review
findings fixed red-first.

Commits (all unpushed): `dca7eb4` H commitRef tautology fix · `2b102d7`/`1fc130e`
label fencing E/G2 · `fdf004c` fence-breakout neutralization · `24e267c`/`5af2348`
G1 malformed-count guards · `be6b0fc` evidence doc + honest timeline audit.

**Evidence doc = THE backlog:** `docs/agent-docs/2026-07-10-sp1-phase2-ratification-evidence.md`
— its honest-scope section lists everything deliberately NOT ticked in the master
timeline (only FS-E.4/F.4/G.4/H.3 ticked). Ratified = layer contracts with fake
adapters; real adapters are future work.

## 2 — What is OPEN (Phase 2B validation arc, active /goal shape)

Validation-FIRST via `/grounded-architecture-validation` full + sde-corpus MCP +
sequentialthinking. **No production code without operator authorization.**
Ledger: `docs/agent-docs/<date>-SP1-PHASE2B-VALIDATION-LEDGER.md` (verdict + crux +
sourceuri per atom).

| Atom | Question | Grounding source |
|---|---|---|
| B1 | 4 phase-2 ports satisfy dependency rule? adapter leaks? | gentleman (hexagonal/clean ch.) |
| B2 | FS-H.2 hash-chain spec (H binds at commitRef, no chain to prior record) | ddia (integrity/audit) |
| B3 | FS-G.1 Stryker under bun — adaptable via MutationRunner port? | context7, ONE perplexity fallback, honest ⬜ if unproven |
| B4 | FS-G.2 rubric v2 (over-fit question missing; evidence = juror text) | local + gentleman |
| B5 | FS-E.1 true NL round-trip (shipped = one-shot judge on hash) — Summarizer port? | gentleman/ddia |

**2026-07-14 UPDATE — BUILD ARC UNDER WAY (Altitude Iron Law).** Validation complete
(all 5 atoms cited); build order B3 → B2 → B4+B5. Ledger
`docs/agent-docs/2026-07-13-SP1-PHASE2B-VALIDATION-LEDGER.md` is authoritative — read
its **B3 BUILD STATUS**, **B2 BUILD STATUS**, and **B4+B5** sections.

| Cycle | Tier | State |
|---|---|---|
| B3 Stryker adapter v2 | SPECCED (1 impl + 1 reviewer-fixer) | ✅ CLOSED — live-smoked (real run parsed 45/61), fact `fact-sheet-stryker-adapter-v2` @implemented (`fc4930d`) |
| B2 evidence hash-chain | MACRO (1 impl + 2 unbiased-diff auditors + 1 fixer) | 🟡 CODE LANDED (`4257693`, 333/333) — **fact STAGED, NOT promoted**; re-audit after the 🔴 fix was cut by budget |
| B4+B5 Diff enrichment | MACRO | ⬜ not started |

**FIRST ACTION on resume:** re-audit the B2 diff (`/home/justin/.claude/jobs/e02514ae/tmp/b2-review-package-v2.diff`, or regenerate `git diff -U10 f3a42f8 -- scripts src/ash-core/factsheet tests/scripts tests/ash`) with ONE reviewer on the diff file only; clean ⇒ `bun run facts:promote fact-sheet-evidence-hash-chain`. Then B4+B5.

**Altitude Iron Law** governs every cycle — `.claude/skills/grounded-architecture-validation/SKILL.md` §"Altitude-based review tiers" + memory `altitude_review_iron_law`. **Fable provenance rule:** every closed task appends to `docs/agent-docs/FABLE-PROVENANCE-JOURNAL.md` in the same turn as its commit.

## 3 — Live tooling posture (2026-07-12/13 changes, mostly uncommitted)

- **Hooks live in `.claude/settings.local.json`:** write-secret-guard (blocks key-shaped
  writes) · json/yaml syntax checks (blocking) · activity-logger (its exit_code/error_pattern
  fields are dead — do not trust) · proof-log at Stop · hookify block-git-push +
  block-git-add-all · protect-facts.sh now segment-scoped (FP-6).
- **Never edit a live `.*`-matched hook in place** — scratch → `bash -n` → matrix →
  `install` atomically (FP-6 process note; one bad turn bricked every tool).
- **sde-corpus MCP:** 4 books/56 chapters, 1-1 with print. Read
  `docs/agent-docs/SDE-CORPUS-MCP-GUIDE.md` ToC first; BM25 is lexical — book jargon,
  ONE re-shape, then abstain; cite `{book}/{chapter}.md:p{n}`.
- **graphify rebuild broken** (`tree-sitter is not installed`) as of 07-12 pause — probe,
  don't chase. `claude mcp list` misreports code-review-graph; trust in-session tools.
- **Scoped suites only** — bare `bun test` from root sweeps vendored trees.

## 4 — Where things live

- Progress ledger: `.superpowers/sdd/progress.md` (gitignored; PAUSED/RESUME lines mark leave-off)
- Execution lock: `.superpowers/sdd/sp1-phase2-execution-lock.md`
- Memory: `sp1_phase2_ratified.md` (+ MEMORY.md pointer) in the WSL project memory store
- Hook FP register: `docs/agent-docs/HOOK-FALSE-POSITIVE-REGISTER.md` (FP-6 process note)
- Tooling inventory: `docs/agent-docs/2026-07-12-TOOLING-INVENTORY.md`
- Provenance ledger design (DESIGN ONLY, do not build until mutation layer real):
  `docs/agent-docs/2026-07-12-SESSION-PROVENANCE-DESIGN-HANDOFF.md` §5

## 5 — Operator-only items (never self-execute)

Rotate transcript-leaked NIM key · delete `docs/.tmp/.env-old` · any push (requires
fresh per-instance authorization) · Semgrep Guardian plugin login (unresolved).
Carried arc-B diagnostics: B1 claude-CLI hang through gateway (one bounded probe max),
B2 cerebras/llama-3.3-70b 404 (verify live slug before config edit).
