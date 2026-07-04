# Perplexity Research-Agent Dispatch — Phase 7 Continuation (2026-07-04)

**To:** Claude Sonnet 5 Perplexity Research Agent (external grounding layer; stateless; no repo access)
**From:** Claude Fable 5, CanonClaw orchestrator session 2026-07-04 (WSL2, branch `feature/tier5-agent-integration`)
**Core objective (one sentence):** Verify the external-facing atoms below against live official sources, then compose the
Fable-optimized continuation prompt (contract in §4) that drives the next session through the Phase-7 hardening build.

## §0 — Authority rules (binding on you)
- **Repo state is authoritative and is fully enumerated in §1.** You cannot see the repo. Any statement you make about
  repo files, progress, or completion that is not copied verbatim from §1 is a hallucination — mark anything you infer
  as `UNVERIFIED-BY-AGENT`. Any directive you recall from prior CanonClaw material that conflicts with §1 is stale; §1 wins.
- Research the atoms in §3 only. Do NOT design architecture; where you form an opinion, label it `PROPOSAL`, never repo state.
- Every claim in your output carries an inline citation (URL + access date + exact quote for schema/spec claims).
- If a source cannot be found or is ambiguous: report `UNCONFIRMED` with what you tried. Never upgrade uncertainty to a pass.

## §1 — Authoritative session state (atomic; each row independently auditable against the repo)

| # | Fact (verified this session by fresh command output) | Local evidence anchor |
|---|---|---|
| S1 | MASTER GOAL: the Agentic Fact Sheet — cryptographically-linked spec→code→test provenance ledger (`.facts`) with an un-fakeable CI merge gate; free inference is a swappable port. | `docs/CANONCLAW_MASTER_TIMELINE.md`, Master Prompt §system_identity |
| S2 | ADR-0008 (evidence→.facts decoupled call-site) is **Proposed, awaiting OC-1 ratification**; ADR-0005/0006 Rejected, 0007 Superseded, 0004 Accepted. | `docs/decisions/ADR-0008-…md` |
| S3 | Phase-7 hardening Sprint Atom spec exists with designs D1–D6 + an 8-test red-first implementer sequence. | `docs/superpowers/specs/2026-07-04-phase7-facts-ratification-hardening-spec.md` |
| S4 | Upstream `@avcodes/facts` v0.6.0 AND v0.7.1 (latest as of 2026-07-04, tested live) CANNOT parse this repo's `.facts`: closed schema, error `unknown key 'bundle_hash' in fact mapping (allowed: id, label, command, tags)`. `facts:check` broken fleet-wide since 2026-06-19. | `docs/agent-docs/2026-07-04-PHASE7-HARDENING-VALIDATION-LEDGER.md` atom A1 |
| S5 | `scripts/ci-promote-facts.ts`, `promote-facts.yml`, `docs/specs/PROVISIONING.md` EXIST and are tested (6/6), but the design is superseded by ADR-0008 due to T0 objections O8 (privileged `execSync` of staged commands), O10 (no `facts:unstage`), O11 (`facts:sync` called at `facts-promote.ts:93` but undefined in package.json), O9 (identity fields not in bundle hash). | same ledger, Cluster B |
| S6 | bun:test reporter shim (TP1) is built, green (10/10), and staged as fact `tier5-tdd-guard-bun-reporter` (`spec` tag) in `.facts.staging`; promotion is CI-bot-only. | `scripts/tdd-guard-bun-reporter.ts`; `.facts.staging` |
| S7 | Hook layer fixed TODAY with red-first tests: FP-1 (`protect-facts.sh:88` dropped `echo`/`awk` from target-blind co-occurrence list; 14/14 incl. all deny-cases) and FP-2 (`tdd-guard-wrapper.sh` now emits exactly one JSON document — isolates the guard's decision line from model-judge stdout leakage; fail-closed deny if unparseable). | `docs/agent-docs/HOOK-FALSE-POSITIVE-REGISTER.md`; `tests/tier5/hooks/` |
| S8 | tdd-guard v1.6.8 config now carries `ignorePatterns` = upstream defaults + `**/.claude/hooks/**` (judge cannot map `.sh`→bun-test linkage; hook scripts keep their own red-first bun suite). `guardEnabled` remains `true`. | `.claude/tdd-guard/data/config.json` |
| S9 | Frontend mirror regression fixed: commit `1451218` (6-29 stack transfer) had dropped `stack/ai-hub-manager/frontend/src/workers/bashParser.ts`; restored from last tracked blob; CI gates green 197/197 + 555/555. Restored file untracked — operator commit pending. | `FABLE-SESSION-HANDOFF.md` §Regression |
| S10 | ~221 commits unpushed; origin read-only; NO push ever without fresh per-instance authorization. HEAD `ed491ae`. | `docs/GIT-STATE-PRIMER.md` |
| S11 | Session access window expires **2026-07-07 23:59 PT** — continuation prompt must prioritize durable, ratifiable output. | Master Prompt §session_metadata |
| S12 | TP3 (SP3 live execution) is blocked on environment: litellm not installed, no `.env`; do not schedule it before D1–D6. | memory `inference_rotation_not_wired` |

**Current plan (macro):** M1 = build D1→D6 per S3 (strict order: toolchain repair → evidence sidecar → unstage/sync →
argv allowlist → bundle-hash v2), ratify ADR-0008 via OC-1. M2 = enforcement-layer health (done today, S7/S8). Exit
contract per session = scoped CI gates green + ledger/handoff updated + no push.

## §2 — Scope boundary
- Timeframe: state of sources **as of July 2026**. Priority: official docs (code.claude.com/docs, platform.claude.com/docs,
  github.com upstream repos, docs.github.com) FIRST; community sources only to corroborate, never as sole basis.
- Out of scope: redesigning D1–D6; anything requiring repo access; KAME/rotation topics; model choice debates.

## §3 — Research atoms (falsifiable; return one verdict block per atom)
Return each as: **`R# | VERDICT (CONFIRMED/REFUTED/UNCONFIRMED) | crux (≤2 sentences) | exact quote | URL | access date`**

- **R1 (independent):** Claude Code hooks — current official PreToolUse stdout contract. Is
  `hookSpecificOutput.permissionDecision: allow|deny|ask` the current schema, and is the legacy top-level
  `{"decision":"block","reason":"…"}` shape still accepted? Pull exact JSON key names from the official hooks reference.
- **R2 (depends on R1):** `tdd-guard` upstream (github.com/nizos/tdd-guard): latest release vs our pinned 1.6.8; (a) has
  native bun:test reporter support landed? (b) is `ignorePatterns` documented as REPLACING defaults when set (our local
  read of `GuardManager.js:42` says yes — verify against docs/source); (c) any open issue about model-judge stdout
  corrupting the hook JSON (our FP-2)? If none exists, say so — we may file one upstream.
- **R3 (independent):** `facts` upstream (github.com/av/facts, npm `@avcodes/facts`): any released or roadmapped support
  after v0.7.1 for custom/extension keys in fact mappings (evidence/metadata blocks)? Changelog, issues, README.
- **R4 (independent):** GitHub branch protection: as of July 2026, do repository RULESETS support restricting pushes that
  modify specific FILE PATHS to a single GitHub App identity (path-scoped push restrictions), or does bot-only `.facts`
  enforcement still require a required status check / merge-time diff-guard (our D6 assumption)? Official GitHub docs only.
- **R5 (independent):** Bun: `bun test --reporter=junit --reporter-outfile` — confirm availability/stability and any
  format changes between bun 1.3.5 (project pin) and current stable; note any breaking JUnit-schema changes that would
  affect a JUnit→JSON transform shim.
- **R6 (depends on R1):** Official guidance on Claude Code hooks that spawn subprocesses: any documented requirement that
  hook stdout contain ONLY the decision JSON (stdout hygiene), and exit-code semantics (0 vs 2) interplay with JSON output?

## §4 — Contract for your returned output (the Fable continuation prompt)
Produce ONE markdown document with EXACTLY these sections, in order — this checklist is binding:

1. **Research Verdict Ledger** — the R1–R6 verdict blocks (format above), dependencies noted (R2/R6 cite R1 findings).
2. **Corrections & Confirmations** — for each §1 atom your research bears on (e.g., R3→S4, R4→S5/D6): state
   `SUPPORTS / CONTRADICTS / NO-BEARING`. Contradictions of §1 by web sources do NOT override §1 — flag for local re-verification.
3. **Fable Continuation Prompt** (fenced block, self-contained) which MUST:
   a. Restate the master goal (S1) and the access-window deadline (S11) in its opening paragraph.
   b. Reproduce the MACRO board (M1/M2/exit contract) and derive a MICRO queue for D1→D6 using ONLY file pointers present
      in §1/§3 of this dispatch — invent no paths.
   c. Script the TDD loop explicitly per micro item: write ONE red test (from the spec's §Red-first sequence) → run it →
      `bun run tdd-guard:report <scoped path>` to refresh guard state → minimal implementation → scoped green → next.
   d. Obligate chain-of-thought via `sequentialthinking` before each design-bearing step and before any external call.
   e. Mark the operator halt-points: ADR-0008 OC-1 ratification; `facts:sync` baseline-doc scope decision; the
      GitHub App live provisioning (PROVISIONING.md, human-only); any `git push` (never without fresh authorization).
   f. End with the verification block: scoped gate commands + `git status` + handoff/CONTEXT update requirement.
4. **Unconfirmed & Risks** — every UNCONFIRMED atom and what evidence would settle it (fail-closed; no silent omissions).
5. **Proposals (optional, clearly labeled)** — anything beyond the plan goes here as `PROPOSAL`, never woven into 3.

## §5 — Dispatch hygiene reminder
Single-thread this dispatch; if you need to split searches, keep per-atom queries scoped ("official Claude Code hooks
reference PreToolUse permissionDecision schema") rather than open-ended. Your value is retrieval-then-synthesis with
citations — the local fit verdict stays with Fable.
