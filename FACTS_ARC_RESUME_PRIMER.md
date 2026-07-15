# FACTS-ARC RESUME PRIMER — resume *exactly* here (opus-ready)

> **One-line state:** Part A of the Facts-System-First arc is **COMPLETE (docs-only)** and **holding at
> the operator-review gate**. Awaiting operator sign-off on `docs/agent-docs/FACTS_SYSTEM_CANONICAL_GUIDE.md`
> before the TRANSITION (Perplexity + sequentialthinking → Part B spec) and Part B build.
> **Created:** 2026-06-21. **Supersedes** prior facts-arc notes. Branch `feature/tier5-agent-integration`.

---

## 0. RESUME IN 30 SECONDS

1. `pwd` = `/home/justin/projects/CanonClaw`; branch `feature/tier5-agent-integration`.
2. Read the plan: `/home/justin/.claude/plans/joyful-juggling-bentley.md` (Part A done · Part B + transition gated).
3. Read the deliverable under review: `docs/agent-docs/FACTS_SYSTEM_CANONICAL_GUIDE.md` (8 sections, `sg`-cited).
4. **The active `/goal` Stop-hook** drives the whole arc; **a `/loop` cron (`51082779`, every 15m, session-only)** audits. If the session restarted, both are gone — re-launch from §7.
5. **Resume action:** if operator has said "proceed/approved" → start the TRANSITION (§5). Else → hold, offer corrections to the guide. **Do NOT start Part B without sign-off** (hard non-negotiable).

## 1. WHAT'S DONE (Part A — docs-only, all 4 streams)

| Task | Status | Artifact |
|---|---|---|
| A0 memory | ✅ (operator wrote) | `~/.claude/projects/-home-justin-projects-CanonClaw/memory/wsl2_npm_global_prefix.md` + `MEMORY.md:15` |
| A1 ingest (#37) | ✅ | native Rust CLI + Tier-2 scripts + SP1 gate read; `sg` consumer map; sessions mined |
| A2 guide (#38) | ✅ | **`docs/agent-docs/FACTS_SYSTEM_CANONICAL_GUIDE.md`** (~360 lines, 8 sections, every claim cited) |
| A3 BOM (#39) | ✅ | `docs/canonclaw-direction/FACTS-INGEST-TASKLIST.md` (proof-of-work / bill-of-materials) |
| A4 review (#40) | ✅ | sequentialthinking pass; 2 folds applied (demote verb, halluCtx note) |

**Git:** HEAD = `516c57d` (SP3 plugin-degrade, prior work). **The 3 Part-A docs are UNTRACKED / uncommitted**
(Part A is docs-only; no commit was authorized). `.facts`/`.facts.staging` untouched. The lone tracked
mod `scripts/check-api-keys.ts` is **pre-existing dashboard work, NOT ours — do not stage it.**
**Decision pending:** commit the 3 docs now, or after sign-off (likely a single `docs(facts): canonical guide + BOM` commit, scoped file list).

## 2. THE FACTS-SYSTEM MODEL (what we learned — the precise, `sg`-verified findings)

The guide is the full version; the load-bearing facts:

1. **Two layers, hard boundary.** Native `@avcodes/facts` = a **single Rust binary** (`/mnt/c/PROJECTS/facts`,
   MIT); `SmithtownMap/vendor/facts-rs` is a **vendored copy, not a port**. Native = atomic claims +
   `label/command/tags/id` + `check` (green/red/yellow-manual) + `at`/`rt` aliases; lifecycle tags are
   **colored freeform tags, NOT an enforced state machine** (`facts/src/list.rs:194-196`). **All**
   enforcement (staging, spec→implemented transition, evidence, provenance) is **CanonClaw's TS Tier-2**.
2. **Tier-2 trinity** (`scripts/`): `facts-stage.ts` (requires `--spec` file back-ref; `factsStaging.ts:61`
   `validateEntry` forbids `implemented`, requires `spec`+ISO `staged_at`) → `facts-promote.ts`
   (`promoted_by:"local-promote"`, `red_evidence_sha:"local-promote"`) → `ci-promote-facts.ts`
   (`promoteAll`, **`promoted_by:"facts-bot[bot]"`** = only canonical writer on protected, adds
   `spec_sha`+`code_sha`, `red:"ci-reverify"`; `execFileSync` argv for untrusted specPath `:124`).
   `facts-demote.ts` = the only backward move; **no fact ever deleted.**
3. **`promoted_by` IS a gate verdict.** Layer **H** (`layers/tamperEvidence.ts`): `local-promote` →
   `needs-human-review`, `facts-bot[bot]` → `pass`, unknown → `fail`. Local promote = *provisional* truth;
   CI ratify = *canonical* truth. This coupling is the spine of the design.
4. **The 8-layer gate** (`src/ash-core/factsheet/fullGate.ts`, `pipeline.ts` short-circuits on required-fail):
   A spec-provenance / B test-first (`testCommittedAt ≤ implCommittedAt`) / C execution-grounding /
   D symbol-verify (required); E round-trip (advisory); F confidence (required); **G mutation + G judge
   both carry `layer:"G"`** — "G1/G2" is `fullGate.ts` ordering, not distinct ids; LayerId is 8 (A–H);
   H tamper-evidence (required). **`runFullGate` is TEST-ONLY today** (4 sites in `fullGate.test.ts`);
   live merge enforcement = `ci-promote-facts.ts` ≈ **layers C+H**. `DETERMINISTIC_LAYERS` (A–D) =
   offline anti-hallucination core, already tested vs `halluCtx` (`deterministicGate.test.ts`).
   `validateStage.ts` = Agentless majority-vote (Part-B consensus reinforcement target).
5. **Two adoption tiers in the wild:** `netem-mcp` = native-only; **CanonClaw + SmithtownMap** = full Tier-2
   (portable pattern). `@avcodes/facts` repo dogfoods itself (224 facts / 154 verified).
6. **Dual mandate (operator's words, from sessions):** a fact must be *"un-fakeable AND un-silently-divergent
   at once"* = anti-hallucination (write-time) + anti-drift (over-time), one mechanism. `@implemented` is a
   *"claim, not a wish"* (`CLAUDE.md` §8.J).
7. **OpenSpec↔facts integration (investigated this session): BUILT ~80%, NOT closed end-to-end.**
   Built+committed 2026-06-15/16: `openspec/config.yaml` (mandates `facts:stage` per capability, forbids
   direct writes), `.claude/commands/opsx/{propose,apply,verify,archive,explore,sync}.md`,
   `scripts/openspec-to-facts.sh` (safe preview-only bridge — a prior direct-write version corrupted the
   ledger), audit doc `docs/prompts-and-agent-specs/OPENSPEC_FACTS_INTEGRATION.md` (Opus, 2026-06-15);
   commits `dfc4f8a`,`0b58235`. **Exercised at authoring only** (`openspec/changes/kame-rotor-verified-integration/tasks.md`
   has `facts:stage` lines). **NOT closed:** `.facts`/`.facts.staging` have **zero `openspec/` back-refs** —
   no openspec-authored fact ever staged→promoted. Built in **Claude** (1111 openspec hits); **Gemini/Antigravity
   only consumed it** (its conversation DB has no openspec authoring). Recorded in guide §5.
   **Open follow-up (offered, not yet a task):** close the loop on one real change.

## 3. KEY FILE PATHS (research pointers)

- **Plan:** `/home/justin/.claude/plans/joyful-juggling-bentley.md`
- **Canonical guide (the deliverable):** `docs/agent-docs/FACTS_SYSTEM_CANONICAL_GUIDE.md`
- **BOM:** `docs/canonclaw-direction/FACTS-INGEST-TASKLIST.md`
- **Live facts code:** `src/ash-core/factsheet/{types,pipeline,fullGate,deterministicGate,validateStage}.ts` + `layers/*.ts`
- **Tier-2:** `scripts/{facts-stage,facts-promote,facts-demote,ci-promote-facts}.ts`, `scripts/lib/{factsStaging,evidenceBundle}.ts`
- **Native CLI (read-only):** `/mnt/c/PROJECTS/facts/{README.md,src/}` (Rust); vendored copy `…/SmithtownMap/vendor/facts-rs`
- **Other facts consumers:** `/mnt/c/PROJECTS/netem-mcp/.facts` (native-only), `/mnt/c/PROJECTS/SmithtownMap/.facts` (Tier-2)
- **In-repo facts docs corpus:** `FACTS_USAGE.md`, `docs/agent-docs/{HOW-TO-USE-FACTS,FACTS_CI_WORKFLOW_GUIDE}.md`,
  `docs/prompts-and-agent-specs/{FACT_AUTHORING_GUIDE,OPENSPEC_FACTS_INTEGRATION}.md`, `docs/superpowers/specs/2026-06-18-agentic-fact-sheet-design.md`
- **Sessions:** Claude WSL `~/.claude/projects/{-home-justin-projects-CanonClaw,…}/*.jsonl` (1038–1111 facts/openspec hits);
  Gemini = **SQLite DBs** `~/.gemini/antigravity/…` + `/mnt/c/Users/Justin Poli/.gemini/antigravity/conversations/*.db` (binary; `strings|rg` to scan)
- **Part-B sources (deferred):** `docs/claw-research/openrouter-mcp/src/openrouter_mcp/{free,collective_intelligence}/`,
  `docs/canonclaw-direction/OPENCODE-MCP-SERVERMGR-REFERENCE.md`

## 4. TROUBLESHOOTING / DX LEARNED (don't re-hit these)

- **ast-grep:** `~/.local/bin/ast-grep` (& `sg`), **v0.43.0**. EACCES fixed via `npm config set prefix ~/.local`
  (see memory `[[wsl2_npm_global_prefix]]`). `sg` now shadows `/usr/bin/sg`(newgrp). Use `sg` on TS/Rust code.
- **Bash CWD persists between calls** — an early `cd …/openrouter-mcp` drifted CWD; **always `cd /home/justin/projects/CanonClaw || exit` or use absolute paths.**
- **rg on huge JSONL:** a greedy *leading* `.{0,90}` window makes rg dump its help. Use **keyword-anchored
  trailing windows**: `rg -oNI 'term[^"\\]{0,140}'`. Clean session text: `sed 's/\\n/ /g; s/\\"/"/g'`.
- **Gemini sessions are SQLite** (`.db/.db-shm/.db-wal`) — `strings <db> | rg` or `sqlite3`, not plain rg.
- **Windows cruft** in `scripts/lib/` etc. (`- Copy.ts:Zone.Identifier`, `* file.md`) — ignore.

## 5. TRANSITION (do this AFTER operator sign-off)
Perplexity grounding + `sequentialthinking` → hyper-granular **Part B spec** in `docs/superpowers/specs/`.
Use sequentialthinking MAINLY to integrate all ingested architecture (facts system + opencode-mcp ref +
openrouter-mcp `free/`+`collective_intelligence/` + Agent Zero/OpenClaw/Hermes); a LITTLE to plan Perplexity
queries (≤ few, gap-patch only). **Operator directive on task #33:** the Perplexity calls must **include
hash-info (evidenceBundle `bundle_hash` = sha256 over label/id/command/sorted-tags/sorted-test_file_shas/
red+green_evidence_sha; the H-layer tamper hashes) and how it relates to LLM context bundling.** Approve the spec before any code.

## 6. PART B (only after spec approved) — UI tasks #32–#36 (pending)
Land `src/ash-core/inference/freeModelScore.ts`, `scripts/lib/quotaTracker.ts`, consensus hardening of
`validateStage.ts` + layers F/G2 — each **RED-FIRST** (tdd-guard `{"guardEnabled":true}`), one unit=one commit,
`.facts` via the scripts, scoped suite green: `bun test tests/ash/inference tests/ash/executor tests/ash/orchestration tests/ash/factsheet`.
**Dogfood** the Fact Sheet in `FACTS_TEST_WORK_STATUS.md` across two arms — orchestrator + a deliberately
under-briefed **Haiku** subagent — proving **≥1 honest promotion + ≥1 caught hallucination** (name the layer: B or D).
Clean-room decision table is in the plan file (Part B).

## 7. ACTIVE CONTROLS + NON-NEGOTIABLES
- **`/goal` Stop-hook active** (drives the arc; SKIP_STOP_HOOK=1 for autonomy). **`/loop` cron `51082779`** every
  15m, session-only (re-launch if session restarted — both prompts are in the plan/this primer's spirit).
- FREE models only (`assertFreeOnly`, no paid id). Secrets only from `/mnt/c/_DEVELOPMENT/.secret/`, never
  logged/committed (rotate exposed keys). External sources READ-ONLY. NO KAME/Python edits. `.facts` only via
  scripts. **NO `git push` w/o explicit auth.** Never `git add -A`. Never `--no-verify`. One unit=one commit.
  `Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>`.

## 8. VERIFY STATE ON RESUME
```bash
cd /home/justin/projects/CanonClaw && git log --oneline -3 && git status --short | head
cat .claude/tdd-guard/data/config.json   # expect {"guardEnabled":true}
ls docs/agent-docs/FACTS_SYSTEM_CANONICAL_GUIDE.md docs/canonclaw-direction/FACTS-INGEST-TASKLIST.md
grep -cE '^## [0-9]' docs/agent-docs/FACTS_SYSTEM_CANONICAL_GUIDE.md   # expect 8
```
