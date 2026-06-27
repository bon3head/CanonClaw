# CanonClaw Code Provenance — Bill of Materials & Audit Ledger

**Date:** 2026-06-27 · **Mode:** forensic provenance audit, RESEARCH/DOCS-ONLY in the WSL repo (no src edits, no push) ·
laptop: read/run/scratch permitted, **never purge/delete/flush**. · **Theatre hypothesis held as FALSIFIABLE.**

> **Purpose.** Establish per-module CLAIM↔CODE↔SPEC↔TEST↔PROVENANCE for code that never went through the `.facts`/
> factsheet/CI pipeline (much built on the laptop). Classify each unit, falsify overstated/"theatre" claims with
> reproductions or cited SOTA critique, and surgically identify the genuinely-novel, well-architected parts.

## §0 — Method (phases, councils, validation, diffs)
Phases 0–9: **0** connect+archaeology · **1** stage+DIFF (3 diffs) · **2** static risk-rank + context packages ·
**3** PILOT (2 modules) · **4** METHOD council APPROVE/DENY · **5** full wave · **6** synthesis → this BOM ·
**7** FINDINGS council APPROVE/DENY · **8** ledgers fresh · **9** skill extraction (only after full success).
- **3 diffs as first-class evidence:** (1) laptop `stage3-hub-manager` ↔ WSL `feature/tier5-agent-integration`;
  (2) "ported" files ↔ upstream Claude Code source (repo ships CC source) — verify "verbatim" claims;
  (3) laptop `.facts` ↔ WSL `.facts`.
- **Two perplexity model councils** (Seat A steelman / Seat B prosecutor / Seat C scholar-grounding; dissent preserved;
  every seat must cite; orchestrator adjudicates, never rubber-stamps) — one on the METHOD (post-pilot), one on FINDINGS.
- **Validation gate** (verification-before-completion + dogfooded `adversarial-architecture-validation`): no verdict is
  finalized without (a) code read at cited line, (b) a RUN reproduction for any THEATRE verdict, or (c) a real citation.
- **5-way provenance taxonomy per unit:** `NOVEL` / `PORTED-VERBATIM`(upstream) / `PORTED-MODIFIED` / `WRAPPER-GLUE` /
  `THEATRE`(overstated or non-functional vs claim).

## §1 — Machine / branch / repo map
| Where | Path / branch | Notes |
|---|---|---|
| WSL (primary) | `~/projects/CanonClaw` · `feature/tier5-agent-integration` | clean remote (no token); has branches `a0/exec-gptoss`, `a0/impl`, `feature/ash-bridge-v1`, `stage3-hub-manager`, `test/broken-fact-demo`, `test/facts-ci-demo` |
| Laptop (justinlaptop, Tailscale 100.86.249.61, Fedora 44 Bluefin) | `/var/home/justin/PROJECTS/Misc/LinkedInAntonio(GoldenClaw-ASH)` · `stage3-hub-manager` | **7.3 GB**; HEAD `513cd18` 2026-05-21; 0 stashes/tags; 6 dangling commits; **leaked PAT in `.git/config`** |
| GitHub origin | `bon3head/CanonClaw` | same origin both machines |

### 🚨 §1.1 — SECURITY FINDING (P0): leaked GitHub PAT
Laptop `.git/config` `origin` URL embeds a plaintext PAT `ghp_…CYcK4Lm1U7` (user:`bon3head`). **Action: revoke/rotate
now** (github.com/settings/tokens). Offer pending: scrub from `.git/config` (→ credential-helper / tokenless URL) on
user OK — no history deletion. WSL remote is clean.

## §2 — Module delta (laptop `stage3-hub-manager` vs WSL `feature/tier5`)
- **Laptop-only** (`src/ash-core/`): `architecture, plugins, repo, state, supply_chain, swarm` → never-pipelined suspects.
- **WSL-only:** `executor, factsheet, inference` (newer SP work).
- **Shared:** `audit, auth, claims, contract, dwm, elasticity, isolation, ko, memory, orchestration, safety, sandbox,
  security, vault, watchdog`.
- WSL ts (non-test): 107 · laptop ts: 74. Diff #1/#2/#3 pending.

### §2.1 — Recovered dangling commits (laptop, May 17 — orphaned security features)
| Commit | Subject | Files |
|---|---|---|
| `beed7540` | air-gapped inline evaluation guard | `template-eval.ts` (+test) |
| `9538da18`/`cb5ad243` | strict schema property allowlisting | `skill-schema.ts` (+test) |
| `a15b11fb` | FD-relative TOCTOU fencing | `action-normalize.ts`, `path-resolution.ts` (+tests) |
| `357f93d1` | unicode smuggling sanitization | `prompt-sanitization.ts` (+test) |
→ Verify whether these files exist in any current branch; if dropped, they are lost mitigations to recover (never delete).

## §3 — memory-stack inventory (laptop Python; the user-flagged redis/qdrant system)
`pyproject`: "Antonio-stack multi-tiered memory system (Qdrant + BGE-M3 + Redis)". Real deps: qdrant-client, FlagEmbedding
(BGE-M3), redis, torch, transformers, openai, **pulp** (LP — for SLO optimizer), feedparser (academic), sentence-
transformers, defusedxml. dev: pytest, pytest-asyncio, respx, fakeredis. **2,364 LOC first-party**, ~35 test files.
Staged locally (caches excluded): `$CLAUDE_JOB_DIR/tmp/laptop-ingest/memory-stack`.
- **Live containers:** `memory-qdrant` (UP, :6333/:6334), `memory-redis` valkey (UP, :6379, `--maxmemory 2gb allkeys-lru`).
- Grand-claim suspects: `consolidation/{flywheel, gai_evaluator, scoring_11dim}`, `router/{slm_classifier, slo_optimizer}`,
  `retrieval/{academic, reranker, vextra_adapter}`, `tiered/{episodic, semantic, procedural, decay, dwm_index}`,
  `telemetry/{epd_analyzer, metrics_plane}`, embedders `{embedder, lmstudio_embedder, openrouter_embedder}`.

### §3.1 — Empirical baseline (ran existing suite on laptop via `.venv`, 2026-06-27)
**5 failed · 204 passed · 3 skipped (9.94s).** Tests hit LIVE qdrant+redis (conftest, not all mocked).
- **F1 broken ingest:** `test_pipeline.py` ×4 → qdrant `Vector dimension error: expected 1024, got 2048`. Ingest emits
  2048-dim into a 1024-dim (BGE-M3) collection → end-to-end ingest broken vs live store. Embedder-dim provenance lead.
- **F2 claim↔deploy drift:** `test_cache.py::test_redis_respects_512mb_maxmemory` asserts 512 MB; live redis = 2 GB.
- **DISCLOSURE:** conftest `redis_client` teardown `flushdb()` flushed redis db0 on session end (triggered by this run).
  Qdrant durable data untouched (test_* collections only). Finding: **tests not isolated from prod data.**
- 204 passing ⇒ NOT all theatre; pilot must separate real tests from tautological/mocked.

## §4 — Pilot (Phase 3, in flight) — 2 falsifier subagents on memory-stack
- **Seat A — retrieval/embedding path:** embedders, cross_search, manager, cache, retrieval/{vextra_adapter, reranker,
  academic}, ingest/{chunker, pipeline}. Lead: F1 dim-mismatch → is the embedder real BGE-M3 or a fallback?
- **Seat B — consolidation/router/tiered:** consolidation/{flywheel, gai_evaluator, scoring_11dim, run}, router/
  {slm_classifier, slo_optimizer}, telemetry/{epd_analyzer, metrics_plane}, tiered/{episodic, semantic, procedural,
  decay, dwm_index}. Lead: are "flywheel/11-dim GAI/SLO-LP/DWM" real or stubs?

## §5 — Provenance verdict matrix (FILLED as audit proceeds)
| Module/file | Claim | Verdict (VALIDATE/OVERSTATED/THEATRE) | Provenance class | Evidence (file:line / test / citation) |
|---|---|---|---|---|
| _pending pilot_ | | | | |

## §6 — Surgical extraction list (genuinely novel & worth keeping) — pending
## §7 — Theatre list (overstated/non-functional) — pending
## §8 — Status
Phase 0 ✅ · staging ✅ · empirical baseline ✅ · BOM scaffolded ✅ · **pilot dispatched** ⏳ · method council ⏳ ·
full wave ⏳ · findings council ⏳ · skill extraction ⛔(gated on full success).
