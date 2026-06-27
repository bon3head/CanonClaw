# RESUME — CanonClaw Code Provenance Audit (2026-06-27) — PICK UP EXACTLY HERE

> **Single source of truth to resume the laptop-code provenance audit with zero re-derivation.** Companion docs:
> `docs/canonclaw-direction/2026-06-27-CANONCLAW-CODE-PROVENANCE-BOM.md` (the Bill-of-Materials / verdict matrix) and
> `docs/canonclaw-direction/2026-06-27-IDEA-B-VALIDATION-LEDGER.md` (progress log). Paused at **91% context limit**,
> mid-pilot, right before dispatching the 2 falsifier+extractor subagents.

---

## §A — WHERE WE ARE / EXACT NEXT ACTION
Phase 0 (connect+archaeology) ✅ · staging ✅ · empirical baseline ✅ · BOM scaffolded ✅. **NEXT: dispatch the two
pilot subagents in §H** (Seat A retrieval/embedding, Seat B consolidation/router/tiered) — both were composed and ready;
the dispatch was interrupted by the context-limit save. After they return → run any flagged E2E probes (isolated, redis
**db15**, never flush) → **METHOD perplexity council (APPROVE/DENY)** → if APPROVE, full wave over remaining modules →
**FINDINGS council** → finalize BOM (verdict matrix + EXTRACT list + THEATRE list) → only then skill extraction.

**Boundary (unchanged):** WSL repo = RESEARCH/DOCS-ONLY (no src edits, no push). Laptop = read/run/scratch permitted,
**NEVER purge/delete/flush**. Commit footer needs a blank line before `Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>`.

---

## §B — THE TASK + REPEATED USER STEERINGS (anchor every move to these)
**Core intent:** Ingest code the user did NOT build (built on the laptop, lacks `.facts`/factsheet/CI provenance) via
Tailscale SSH. Compose tests that obviously reveal false claims where possible; otherwise compose **perplexity** SOTA
critiques with citations for specific claim↔code relations. **Hypothesize MOST code is "theatre"** (overstates novel
functionality). Use **subagents + sequentialthinking + perplexity review councils** → render the plan a binary
**APPROVE/DENY with specific reasoning**. SSH into the laptop, surface ALL branches/stashes/dangling via git ops,
ingest the **redis+qdrant memory stack** + configs. Keywords: `canonclaw, ash claw, claw, openclaw, claw-research,
memory stack`. **Surgically extract genuinely-novel, well-architected parts.** Update **ledgers + Bill-of-Materials**
docs always. Only after FULL SUCCESS, append the refined method to the dogfooded skill md.

**Steerings added mid-run (all binding):**
1. "use an initial perplexity call with extreme detail … ensure perplex understands you are an agent" → DONE (SOTA
   methodology grounding).
2. "narrow pilot first to ensure high quality verdict" → pilot = 2 memory-stack subsystems before scaling.
3. "access all dirs and read/write access — script as needed but **never purge or delete anything outright**."
4. "use sequentialthinking and perplexity model council + /validation skill before finalizing claims, always recall
   initial prompt intention. use /receiving-code-review and diffs as well." → /validation interpreted as
   verification-before-completion + dogfooded `adversarial-architecture-validation`; receiving-code-review loaded;
   **diffs are first-class evidence**.
5. "surgically extract anything from the memory stack that IS validated by subagents AND code-review standards AND
   functions E2E (USE PERPLEX)." → **EXTRACT bar** (all four must hold): code does what it claims; a REAL non-tautological
   test backs it; it functions **E2E** (consistent with live-service evidence); perplexity confirms the approach is
   sound/non-trivial.
6. (this message) save ALL findings + repeated steerings + precise resume state to a high-signal MD — THIS DOC.

---

## §C — SESSION ARC (how we got here)
Earlier this session (all committed, docs-only): SP2 rotation-gateway research arc COMPLETE (ADR-0004 "own the brain,
rent the transport"); moat extended 6→9 pillars (P7/P8/P9), commit `8b456d5`; adversarial architecture-validation +
DX synthesis doc (`043eb42`) which found the in-repo `ZeroizingString` and `MerkleChain` are **THEATRE** and confirmed a
**LiteLLM Mar-2026 supply-chain incident**. THAT result motivated THIS deeper audit of the un-pipelined laptop code.

---

## §D — CONNECTION (Tailscale SSH — already working)
- Laptop: **justinlaptop**, Tailscale IPv4 **100.86.249.61**, Fedora 44 Bluefin, user **justin**, HOME **/var/home/justin**.
- Auth = **Tailscale SSH** (NOT key/password). It uses auth method `none`; do NOT force `PreferredAuthentications=publickey`.
  Default ACL is **check mode** → required a one-time browser SSO (user approved 2026-06-27; **~12h window**). If SSH hangs
  printing `https://login.tailscale.com/a/...`, the window expired → ask user to re-approve.
- Working invocation: `ssh -o ConnectTimeout=12 justin@100.86.249.61 'bash -s' <<'EOF' … EOF` with
  `dangerouslyDisableSandbox: true` (network). The repo path has parens — quote it:
  `REPO='/var/home/justin/PROJECTS/Misc/LinkedInAntonio(GoldenClaw-ASH)'`.
- The `kGQAhiRpX811CNTRL` string the user called an "auth key" is actually a Tailscale **node ID** (ends `CNTRL`); not
  needed for SSH (node already on tailnet). Real auth keys start `tskey-`.

---

## §E — PHASE 0 FINDINGS
### 🚨 P0 SECURITY: leaked GitHub PAT (laptop only)
Laptop `.git/config` `origin` embeds a plaintext PAT: `https://bon3head:ghp_…CYcK4Lm1U7@github.com/bon3head/CanonClaw.git`.
**User must revoke/rotate** (github.com/settings/tokens). Offer pending: scrub from `.git/config` → credential-helper /
tokenless URL on user OK (no history deletion). WSL remote is CLEAN.

### Repo / branch map
- Laptop repo: `/var/home/justin/PROJECTS/Misc/LinkedInAntonio(GoldenClaw-ASH)`, **7.3 GB**, branch
  **`stage3-hub-manager`**, HEAD `513cd18` (2026-05-21 "docs: add claude-code source files for reference"), 0 stashes,
  0 tags, origin = `bon3head/CanonClaw`.
- WSL repo branches: `feature/tier5-agent-integration` (current), `a0/exec-gptoss`, `a0/impl`, `feature/ash-bridge-v1`,
  **`stage3-hub-manager`** (so the laptop branch is fetchable in WSL for native diffing), `test/broken-fact-demo`,
  `test/facts-ci-demo`. `origin/stage3-hub-manager` exists.
- **Provenance signal:** many laptop commits say *"port CC <file> verbatim"* (CC = Claude Code) → safety/bash-parser
  layer is a **verbatim Claude Code port, NOT novel**. Repo ships upstream CC source (`Claude-Code_OLD/claude-code`,
  `docs/claw-research`) → **diff against it** to verify "verbatim" claims.

### 6 recovered DANGLING commits (laptop, May 17 — orphaned security features; verify if lost from current tree)
`beed7540` air-gapped inline eval guard (`template-eval.ts`) · `9538da18`/`cb5ad243` skill-schema property allowlisting
(`skill-schema.ts`) · `a15b11fb` FD-relative TOCTOU fencing (`action-normalize.ts`,`path-resolution.ts`) · `357f93d1`
unicode-smuggling sanitization (`prompt-sanitization.ts`). (`git -C "$REPO" show <hash>` to recover.)

### Module delta (laptop `stage3-hub-manager` vs WSL `feature/tier5`)
Laptop-only modules: `architecture, plugins, repo, state, supply_chain, swarm` (never-pipelined suspects). WSL-only:
`executor, factsheet, inference`. Shared: `audit, auth, claims, contract, dwm, elasticity, isolation, ko, memory,
orchestration, safety, sandbox, security, vault, watchdog`. Laptop also has `.facts` (49 KB, May 18) to diff vs WSL's.

### Other claw-research caches on laptop (not yet ingested): `~/.gemini/tmp/claw-research`, `~/.gemini/history/claw-research`,
`~/.notebooklm-mcp-cli/profiles/claw-research`.

---

## §F — memory-stack (the user-flagged redis/qdrant system) + EMPIRICAL BASELINE
`pyproject`: "Antonio-stack multi-tiered memory system (Qdrant + BGE-M3 + Redis)". **2,364 LOC first-party, ~35 test
files.** Real deps: qdrant-client, FlagEmbedding(BGE-M3), redis, torch, transformers, openai, **pulp**(LP, for SLO
optimizer), feedparser(academic), sentence-transformers, defusedxml. dev: pytest, pytest-asyncio, respx, fakeredis.
**Staged locally (caches excluded): `/home/justin/.claude/jobs/0274fa0a/tmp/laptop-ingest/memory-stack`** (71 files).
Live containers: `memory-qdrant` UP (:6333/:6334), `memory-redis` valkey UP (:6379, `--maxmemory 2gb allkeys-lru`).

**Module map (grand-claim suspects):** `consolidation/{flywheel,gai_evaluator,scoring_11dim,run}`,
`router/{slm_classifier,slo_optimizer,demo}`, `retrieval/{academic,reranker,vextra_adapter}`,
`tiered/{episodic,semantic,procedural,decay,dwm_index}`, `telemetry/{epd_analyzer,metrics_plane}`,
`memory/{manager,cache,cross_search,embedder,lmstudio_embedder,openrouter_embedder}`, `ingest/{chunker,pipeline}`.

### Empirical baseline (ran existing suite on laptop via `.venv`, Python 3.14): **5 failed / 204 passed / 3 skipped (9.94s)**
Tests hit LIVE qdrant+redis (conftest, not all mocked). Concrete claim↔reality mismatches:
- **F1 (ingest BROKEN E2E):** `test_pipeline.py` ×4 → qdrant `Vector dimension error: expected dim: 1024, got 2048`.
  Ingest emits 2048-dim into a 1024-dim (BGE-M3) collection. ⇒ embedder-provenance lead: is embedder real BGE-M3 (1024)
  or a fallback/placeholder producing 2048? **Pipeline does NOT qualify for EXTRACT as-is.**
- **F2 (claim↔deploy drift):** `test_cache.py::test_redis_respects_512mb_maxmemory` asserts 512 MB; live redis = 2 GB.
- **204 passing ⇒ NOT all theatre.** Pilot must separate real tests from tautological/mocked.
- **DISCLOSURE:** conftest `redis_client` teardown calls `flushdb()` on redis db0 — triggered by this run; any
  un-persisted redis db0 cache was cleared (qdrant durable data untouched, test_* collections only). Finding: tests not
  isolated from prod data. **Going forward: pin a dedicated test DB (redis db15); inspect conftest before any run.**

---

## §G — METHOD (locked)
Phases: 0 connect+archaeology · 1 stage+DIFF · 2 static risk-rank+context-packages · 3 PILOT(2) · 4 METHOD council ·
5 full wave · 6 synthesis→BOM · 7 FINDINGS council · 8 ledgers fresh · 9 skill extraction (only after full success).
- **3 diffs (first-class evidence):** laptop↔WSL branch; ported↔upstream-CC; laptop↔WSL `.facts`.
- **5-way provenance taxonomy per unit:** NOVEL / PORTED-VERBATIM / PORTED-MODIFIED / WRAPPER-GLUE / THEATRE.
- **Per-unit fields:** provenance class; claim verdict {VALIDATE/OVERSTATED/THEATRE}; test-quality {REAL/TAUTOLOGICAL/
  MOCKED-INTO-TRIVIALITY/MISSING}; **EXTRACT? {YES/NO}** (YES requires all four §B-5 conditions).
- **Two perplexity model councils** (Seat A steelman / B prosecutor / C scholar-grounding; every seat cites; dissent
  preserved verbatim; split = DENY-with-conditions; orchestrator adjudicates, never rubber-stamps). Guard LLM-as-judge
  failure modes (groupthink, sycophancy, hallucinated anchors — cross-verify extraordinary claims independently, as was
  done for the LiteLLM incident).
- **Validation gate before finalizing any verdict:** must have (a) code read at cited line, (b) a RUN reproduction for
  any THEATRE verdict, or (c) a real citation. No "should/probably/seems."

---

## §H — THE TWO PILOT SUBAGENTS (ready to dispatch verbatim; general-purpose; parallel)
Both: read-only on the LOCAL staged copy `/home/justin/.claude/jobs/0274fa0a/tmp/laptop-ingest/memory-stack`; **do NOT
ssh/run on the laptop** (avoid re-flush — empirical baseline in §F is provided to them); use perplexity (web+scholar,
~4-6 calls) to ground BOTH theatre AND extract verdicts with citations; emit per-file verdict table (provenance class +
claim verdict + test-quality + EXTRACT?) + EXTRACT LIST (with E2E+SOTA justification) + THEATRE LIST + any unit needing
an orchestrator-run E2E probe (with the exact command/assertion). Write report to job tmp; return ~300-word exec summary.

**SEAT A — retrieval/embedding path** → report `/home/justin/.claude/jobs/0274fa0a/tmp/pilot-A-retrieval.md`.
Files: `src/memory/{embedder,lmstudio_embedder,openrouter_embedder,cross_search,manager,cache}.py`,
`src/retrieval/{vextra_adapter,reranker,academic}.py`, `src/ingest/{chunker,pipeline}.py` + matching tests.
Leads: trace F1 2048-vs-1024 dim (real BGE-M3 or fallback?); is cross_search real hybrid fusion (RRF) or single-path;
reranker real cross-encoder or passthrough; cache real LRU/TTL or dict; academic real fetch (respx-mocked?) or canned.

**SEAT B — consolidation/router/tiered** → report `/home/justin/.claude/jobs/0274fa0a/tmp/pilot-B-consolidation.md`.
Files: `src/consolidation/{flywheel,gai_evaluator,scoring_11dim,run}.py`, `src/router/{slm_classifier,slo_optimizer,
demo}.py`, `src/telemetry/{epd_analyzer,metrics_plane}.py`, `src/memory/tiered/{episodic,semantic,procedural,decay,
dwm_index}.py` + matching tests.
Leads: is "flywheel consolidation" a real dedup/summarize/forget loop or a stub; does scoring_11dim compute 11 meaningful
dims or padding; is gai_evaluator real; does slo_optimizer use **pulp** LP for real optimization or hardcoded; is
slm_classifier a real SLM call or keyword match; is **dwm_index** a real bitset/POPCOUNT structure or a plain dict; is
decay real time-based eviction.

(Full Seat-A prompt text was composed in-session; reconstruct from the leads above + §B/§F/§G — the rubric is identical
for both seats, only the file scope + leads differ.)

---

## §I — STAGED ARTIFACTS / FILE LOCATIONS
- Staged memory-stack source: `/home/justin/.claude/jobs/0274fa0a/tmp/laptop-ingest/memory-stack` (71 files).
- Recon outputs: `/home/justin/.claude/jobs/0274fa0a/tmp/{laptop-recon-0,laptop-gitarch-1,laptop-dangling-tree,
  laptop-test-probe,laptop-pytest,ts-ssh-connect}.txt`. (Job tmp is EPHEMERAL — re-pull/re-run if the job is recycled.)
- BOM doc: `docs/canonclaw-direction/2026-06-27-CANONCLAW-CODE-PROVENANCE-BOM.md` (verdict matrix to fill).
- Prior synthesis (theatre precedent): `docs/canonclaw-direction/2026-06-27-ARCHITECTURE-VALIDATION-AND-DX-SYNTHESIS.md`
  (§10 = the dogfooded `adversarial-architecture-validation` skill to extend after full success).

---

## §J — TASKS + INVARIANTS
Tasks: #18 Phase-0 archaeology ✅ · #19 static decomposition (pilot scope done) ⏳ · #20 pilot audit (dispatch pending) ⏳
· #21 review council ⏳ · #22 ledgers+audit doc ⏳.
Invariants: WSL docs-only, no push, no `git add -A`, no `--no-verify`, never touch `.facts`/`.facts.staging`; free-only;
laptop never purge/delete/flush; blank line before Co-Authored-By (Claude Opus 4.8); avoid `cd` in Bash (absolute paths);
perplexity + (gentleman-book) → sequentialthinking before keystone writes; keep ledgers + BOM fresh at every checkpoint.

---

## §K — RESUME IN ONE LINE
Re-dispatch the two §H pilot subagents → collect verdicts → run isolated E2E probes (redis db15) for EXTRACT candidates →
METHOD council APPROVE/DENY → (if APPROVE) full wave → FINDINGS council → finalize BOM EXTRACT/THEATRE lists → skill
extraction. Revoke the leaked PAT. Diff laptop↔WSL, ported↔CC, `.facts`↔`.facts`.
