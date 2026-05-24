# TITLE FACTS STATE BASELINE ASH / CanonClaw

## Summary

The `.facts` file at the project root is 866 lines and carries approximately **240 distinct claims** across two physical shapes (command-backed YAML records and prose records with inline lifecycle suffixes). The exact lifecycle distribution as observed in the current file:

| Lifecycle | Count | Notes |
|---|---|---|
| `@implemented` (command-backed Shape A) | **~103** | Includes bare `[implemented]` + multi-tag variants `[implemented, e2e, …]`, `[implemented, safety, bash-parser]`, `[implemented, safety, bridge]`, `[implemented, vault]`, `[implemented, safety, approval-gate]`, `[implemented, safety, injection]` (line 451 quote validators, promoted 2026-05-24). |
| `@implemented` (prose Shape B) | **~36** | Suffix-style facts in `## domain`, `## phase 8.1 health router` (lines 237–238), and similar Hub Manager / phase-x sections. |
| `@spec` (command-backed Shape A) | **~94** | Includes bare `[spec]` + multi-tag variants `[spec, e2e, gate]` (8), `[spec, e2e, openclaw, deferred, v2]` (12), `[spec, safety, bridge, deferred]` (1). |
| `@spec` (prose Shape B) | **~40+** | Hub Manager `domain` / `environment` / `architecture` / `run lifecycle` / `auth and access` / `payloads and streaming` / `vue frontend` blocks (lines 174–227). |
| `@draft` | **0** observed in the current file. All gaps live as `@spec` or as untagged `gate` findings. |
| Untagged ground-truth (no lifecycle) | **~7** | The 7 `## e2e_harness_gates` entries (lines 672–696) carry only project tags `[gate, …]` and no lifecycle tag — they are best read as adversarial-audit gap claims. Plus a small number of `## existing stack ground truth` prose lines (242–248) with no lifecycle. |
| **TOTAL** | **≈240 claims** | Numbers are within ±5 — counted by parsing `tags:` lines plus inline `@`-suffix occurrences. |

### Prior-claim vs. current-facts reconciliation

- `outputs/project-state-inventory.md` (2026-05-21 snapshot):
  - `PRIOR_CLAIM`: 90 `@implemented`, 82 `@spec`, 7 `@gate`, totals 179 fact specifications.
  - `CURRENT_FACTS`: ~138 implemented (102 command + 36 prose), ~135+ spec (95 command + 40 prose), 7 untagged gate. Totals closer to 240.
  - **Reason for drift**: Phases 4 and 5 added ~25 new implemented facts (bash parser, bridge, ash router, deferred v2 stubs) between 2026-05-21 and 2026-05-23. The inventory snapshot is stale; trust `.facts`.

## Facts by section/module

The table below groups every `.facts` section by its dominant lifecycle distribution. Counts approximate; "mostly implemented" means ≥80% `@implemented` in that section.

| Section (heading or line range) | Approx count | Distribution | Subsystem |
|---|---|---|---|
| File prefix, lines 1–148 (ASH Stages 2.6–2.11 + CMD-001…006 + DWM/Zeroizing/Merkle/KO sub-facts) | ~37 | 8 implemented, 29 spec | ASH core (cross-cutting) |
| `## domain` / `## environment` / `## hub manager architecture` / `## run lifecycle` / `## auth and access` / `## payloads and streaming` / `## error contracts` / `## vue frontend` (lines 149–228) | ~40 | Mostly `@spec` (prose) | Hub Manager design intent |
| `## existing stack ground truth` (lines 240–248) | ~7 | Untagged ground-truth | Infrastructure |
| `## phase 8.1 health router` … `## phase 9 frontend` (lines 229–317) | ~22 | Mostly implemented | Hub Manager backend + frontend |
| `## phase 10 docker` | 3 | All implemented | Build/deploy |
| `## phase 11 backend` / `## phase 11 frontend` (lines 325–360) | ~17 | All implemented | Hub Manager runtime |
| `## ash stage 1.1 — hardware elasticity` | 4 | All implemented | ASH core (VRAM) |
| `## ash stage 2.1 — cryptographic identity anchor` | 6 | All implemented | ASH auth |
| `## ash stage 2.2 — normalized boundary guard` | 6 | All implemented | ASH sandbox |
| `## ash stage 2.3 — 9-stage memory flywheel` | 6 | All implemented | ASH memory |
| `## ash stage 2.4 — sha-256 payload binding` | 5 | All implemented (quote validators line 451 promoted 2026-05-24) | ASH safety |
| `## ash stage 2.5 — oob hitl routing` | 3 | All implemented | ASH orchestration |
| `## ash stage 2.6 — diagnostics watchdog` | 3 | All implemented | ASH diagnostics |
| `## ash stage 2.7 — hierarchical memory isolation` | 4 | All implemented | ASH isolation |
| `## ash stage 2.8 — exclusive resource claims` | 3 | All implemented | ASH claims |
| `## ash stage 2.9 — schema-consistent ko compiler` | 4 | All implemented | ASH KO |
| `## ash stage 2.10 — dwm semantic hashing` | 4 | All spec | ASH memory (future) |
| `## ash stage 2.11 — soft-landing state machine` | 4 | All spec | ASH state (future) |
| `## ash stage 2.12 — functional state integrity` | 3 | All spec | ASH state (future) |
| `## ash stage 3 — repository obscuration` | 6 | All spec | ASH packaging (future) |
| `## ash stage 4 — isolation protocols` | 4 | All spec | ASH sandbox (future) |
| `## ash stage 5 — privacy vaults` | 3 | All spec | ASH vault (future) |
| `## ash stage 6 — audit and state replay` | 5 | All spec | ASH audit (future) |
| `## ash stage 7 — swarm architecture` | 4 | All spec | ASH orchestration (future) |
| `## ash stage 8 — ui ux architecture` | 6 | All spec | ASH UI (future) |
| `## ash stage 9 — modular decomposition` | 5 | All spec | ASH architecture (future) |
| `## e2e_harness_gates` (lines 667–697) | 7 | All untagged `[gate, …]` | Adversarial audit findings |
| `## e2e_advanced_gates` (lines 698–711) | 3 | All implemented | Hub Manager e2e stability |
| `# e2e functionality` (lines 713–734) | 7 | All implemented | Hub Manager e2e REST/WS |
| `# ash stage 2.1` amendment (lines 736–742) | 2 | All implemented | Ed25519 JWS + CVE-44118 mitigation |
| `# ash stage 2.4` amendment (lines 744–747) | 1 | Implemented | HMAC-SHA256 binding |
| `# ash categorical superiority — e2e` (lines 749–809) | 20 | 8 spec gate, 12 spec deferred v2 | **Categorical-superiority gate (AGENTIC_CONTRACT final mandate)** |
| `# ASH Phase 2 — Bash AST Parser` (lines 811–832) | 7 | All implemented | Bash parser |
| `# ASH Phase 3 — AST Lab Ingestion + Mirror Enforcement` (lines 834–849) | 5 | All implemented | Mirror + checkSemantics + bash gate + stress + zeroizing |
| `# ASH Phase 4 — TS↔Python Integration Bridge` (lines 851–866) | 5 | 4 implemented, 1 spec deferred | Sidecar + AshBridgeClient + integration test + ash router + orchestrator-wiring deferred |

**Heavy concentrations** worth flagging:

- The 6 ASH "future" stages (2.10, 2.11, 2.12, 3, 4, 5, 6, 7, 8, 9) carry **44 `@spec` facts** with no current implementation. These are the deep-architecture roadmap.
- The `## ash categorical superiority — e2e` section carries **20 facts** that are the final categorical-superiority bar per `AGENTIC_CONTRACT.md`: 8 e2e-gate specs + 12 v2-deferred OpenClaw attack class stubs. Only the 4 Phase 4 bridge facts contribute toward "the harness can answer the gate at all" today, and the section itself has 1 implemented out of 22 if you count the related orchestrator wiring deferred entry.
- The 7 adversarial-audit `[gate, …]` findings in `## e2e_harness_gates` (lines 672–696) name specific test files (`tests/ash/memory/ko_metadata_normalization.test.ts`, `tests/ash/sandbox/egress_dns_guard.test.ts`, etc.) that do not exist. They are silent gaps and should be promoted to `[spec, gate, …]` at minimum.

## Gates and safety-critical facts

The following classes of facts anchor the security envelope and warrant special attention:

### Implemented gates (proven by tests)

- **Bash parser pipeline + ApprovalGate wire-up** — Phase 2 + Phase 3 (12 implemented facts, lines 811–846). Backed by `bun test tests/ash/safety/bash-parser/*.test.ts`, `bun test tests/ash/safety/bash_gate.test.ts`, `tests/ash/safety/bash-parser/check-semantics.test.ts`. Catches eval, jq system(), heredoc, /proc/self/environ, zsh dangerous builtins, etc.
- **Bun sidecar + Python AshBridgeClient + FastAPI ash router** — Phase 4 (4 implemented facts, lines 852–863). POST /v1/approve over loopback HTTP with bash gate enabled; cross-process integration test proves end-to-end.
- **CVE-2026-44118 categorical mitigation** — line 740, implemented in `tests/ash/auth/cve_44118_header.test.ts`. IdentityAnchor derives authority solely from the verified Ed25519 signature.
- **HMAC-SHA256 domain-separated payload binding** — line 745, implemented in `tests/ash/safety/domain_separated_binding.test.ts`.
- **TOCTOU symlink swap defense** — line 412, implemented in `tests/ash/sandbox/toctou_race.test.ts`. Atomic VFS-snapshot lock catches mid-operation symlink swaps.
- **9-stage memory flywheel** — lines 417–434, all 6 facts implemented. Ordered stages, top-K cap, semantic divergence pruning, evidence levels, decay formula, tier separation.

### Specified but not yet implemented gates (the categorical-superiority bar)

- **8 `[spec, e2e, gate]` facts** (lines 752–773) — the AGENTIC_CONTRACT.md final-mandate gates: token lifecycle, forged authority rejection, TOCTOU abort, flywheel e2e run, OOB HITL roundtrip, audit tamper replay, sandbox egress kill, runaway soft-landing. Each names a test file under `tests/ash/e2e/` that does not exist. **Currently 1/22 of the categorical-superiority cluster has any backing (the bridge work touched part of it); ~4.5% completion of the final-mandate bar.**
- **12 `[spec, e2e, openclaw, deferred, v2]` facts** (lines 776–809) — adversarial attack classes intentionally deferred to v2 (reverse shells via /dev/tcp, nc -e, curl|sh, audit-log truncate/redirect/symlink, header spoofing, /proc/*/mem, zsh setopt, infinite-loop DoS). Each carries a gap-class annotation in the label (B = bug in extractor, P = path-classifier gap, R = redirect-rule gap, X = mitigated elsewhere).

### Adversarial audit findings (no lifecycle, gap-flag only)

- 7 `## e2e_harness_gates` facts (lines 672–696): KO metadata normalization, L7 hostname whitelist, causal spec provenance, JWE challenges for beta resolution, ABOM integrity for beta targets, scoped-package URI handling, heredoc sanitization in plugin metadata. These name test files that do not exist. They are open audit gaps and should be triaged.

## TDD and verification signals

### Areas with strong command-backed verification

- **ASH bash parser / bash gate / approval gate** — every Phase 2/3 fact has a `bun test` command, covering corpus integrity, fuzz robustness, parse-result fail-closed, security extraction, check-semantics post-argv layer, performance ceiling, mirror enforcement, and stress paths. Empirically `bun test tests/ash tests/ui` reports 403 pass / 0 fail at the last verified baseline (per `AGENTIC_LOOP_5-23.md` GATE 0).
- **Hub Manager backend phases 8.1–11** — every router fact has a `cd stack/ai-hub-manager && .venv/bin/python -m pytest tests/backend/test_*.py -q` command. Backend pytest is at 67 / 0 after Phase 5 SUB-E added the ash router tests.
- **Hub Manager frontend phases 9 and 11** — vitest commands cover router, api-client, hitl-modal, tokens, run-log-console, run-detail, system-health. Frontend vitest is at 44 / 0.
- **End-to-end Hub Manager flows** — 7 implemented `# e2e functionality` facts (lines 713–734) plus 3 `## e2e_advanced_gates` facts cover the full Hub Manager run lifecycle, HITL reject, error contract, engine + sequence, memory gateway, telemetry, run-log, ghost replay, log overflow, sequence halt. Backend e2e pytest is at 27 collected: 15 pass + 12 skip (intentional Section C deferred stubs) + 0 fail.
- **Cross-process bridge** — `cd stack/ai-hub-manager && uv run pytest ../../tests/integration -q` (4 / 0) and the dedicated Playwright golden-path at `cd stack/ai-hub-manager/frontend && npx playwright test` (1 / 0).

### Areas with manual verification (prose-only, no command)

- **Hub Manager design intent** — lines 149–228, the entire `## domain` / `## environment` / `## hub manager architecture` / `## run lifecycle` / `## auth and access` / `## payloads and streaming` / `## error contracts` / `## vue frontend` block. These are definitional facts (data model, environment constraints, UI structure). They are verified by reading code, not by running a test. Many are implemented but lack a Shape A command; promoting them would require either a meta-test that introspects the running system or an explicit prose-acknowledgement rule in `facts check`.

### Areas with deep-architecture spec backlog

- **ASH Stages 2.10, 2.11, 2.12, 3, 4, 5, 6, 7, 8, 9** — ~44 spec facts; every one names a `bun test` command at a test file that does not exist yet. This is the long-tail roadmap (DWM, soft-landing, functional state integrity, repo obscuration, isolation protocols, privacy vaults, audit replay, swarm, brutalist UI, modular decomposition).
- **Categorical-superiority cluster** — 20 facts named above; only ~1 has a path to implementation today.
- **Adversarial audit findings** — 7 facts named above; zero are implemented.

### Verification anti-patterns to avoid

- Never run a blanket `facts check` over the whole 866-line file — it would exec ~200 shell commands sequentially. Always scope by `--tags`, `--section`, or `<id>` per `docs/agent-docs/HOW-TO-USE-FACTS.md`.
- Never silently mutate `.facts` to make a failing command pass. Fix the code or update the claim with a human in the loop.
